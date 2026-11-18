create extension if not exists pgcrypto with schema extensions;

create type public.app_role as enum ('admin', 'user');
create type public.election_status as enum ('draft','open','paused','closed');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;

create policy "own roles readable" on public.user_roles for select to authenticated using (user_id = auth.uid());

create table public.admin_profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique,
  full_name text,
  created_at timestamptz not null default now()
);
grant select on public.admin_profiles to authenticated;
grant all on public.admin_profiles to service_role;
alter table public.admin_profiles enable row level security;
create policy "admins read profiles" on public.admin_profiles for select to authenticated using (public.has_role(auth.uid(),'admin') or auth_user_id = auth.uid());

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.admin_profiles(auth_user_id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email));
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles(user_id, role) values (new.id, 'admin');
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.elections (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  school_name text,
  start_time timestamptz,
  end_time timestamptz,
  status election_status not null default 'draft',
  results_published boolean not null default false,
  created_at timestamptz not null default now()
);
grant select on public.elections to anon, authenticated;
grant insert, update, delete on public.elections to authenticated;
grant all on public.elections to service_role;
alter table public.elections enable row level security;
create policy "public read elections" on public.elections for select to anon, authenticated using (status <> 'draft' or public.has_role(auth.uid(),'admin'));
create policy "admin write elections" on public.elections for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create table public.positions (
  id uuid primary key default gen_random_uuid(),
  election_id uuid not null references public.elections(id) on delete cascade,
  position_name text not null,
  description text,
  display_order int not null default 0
);
grant select on public.positions to anon, authenticated;
grant insert, update, delete on public.positions to authenticated;
grant all on public.positions to service_role;
alter table public.positions enable row level security;
create policy "public read positions" on public.positions for select to anon, authenticated using (true);
create policy "admin write positions" on public.positions for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create table public.candidates (
  id uuid primary key default gen_random_uuid(),
  position_id uuid not null references public.positions(id) on delete cascade,
  full_name text not null,
  photograph_url text,
  manifesto text,
  candidate_number int,
  status text not null default 'eligible' check (status in ('eligible','withdrawn','disqualified'))
);
grant select on public.candidates to anon, authenticated;
grant insert, update, delete on public.candidates to authenticated;
grant all on public.candidates to service_role;
alter table public.candidates enable row level security;
create policy "public read candidates" on public.candidates for select to anon, authenticated using (true);
create policy "admin write candidates" on public.candidates for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create table public.voter_codes (
  id uuid primary key default gen_random_uuid(),
  election_id uuid not null references public.elections(id) on delete cascade,
  voter_code_hash text not null unique,
  code_hint text,
  label text,
  has_voted boolean not null default false,
  issued_at timestamptz not null default now(),
  used_at timestamptz
);
grant select, delete on public.voter_codes to authenticated;
grant all on public.voter_codes to service_role;
alter table public.voter_codes enable row level security;
create policy "admin read codes" on public.voter_codes for select to authenticated using (public.has_role(auth.uid(),'admin'));
create policy "admin delete unused codes" on public.voter_codes for delete to authenticated using (public.has_role(auth.uid(),'admin') and not has_voted);

create table public.ballots (
  id uuid primary key default gen_random_uuid(),
  election_id uuid not null references public.elections(id) on delete cascade,
  submitted_at timestamptz not null default now()
);
grant select on public.ballots to authenticated;
grant all on public.ballots to service_role;
alter table public.ballots enable row level security;
create policy "admin read ballot counts" on public.ballots for select to authenticated using (public.has_role(auth.uid(),'admin'));

create table public.votes (
  id uuid primary key default gen_random_uuid(),
  ballot_id uuid not null references public.ballots(id) on delete cascade,
  position_id uuid not null references public.positions(id) on delete cascade,
  candidate_id uuid not null references public.candidates(id) on delete cascade,
  unique (ballot_id, position_id)
);
grant all on public.votes to service_role;
alter table public.votes enable row level security;

create or replace function public.guard_structure_changes()
returns trigger language plpgsql set search_path = public as $$
declare eid uuid; st election_status;
begin
  if tg_table_name = 'positions' then
    eid := coalesce(new.election_id, old.election_id);
  else
    select election_id into eid from public.positions where id = coalesce(new.position_id, old.position_id);
  end if;
  select status into st from public.elections where id = eid;
  if st in ('open','paused','closed') or exists (select 1 from public.ballots where election_id = eid) then
    raise exception 'Positions and candidates are locked once voting has started';
  end if;
  return coalesce(new, old);
end $$;
create trigger guard_positions before insert or update or delete on public.positions for each row execute function public.guard_structure_changes();
create trigger guard_candidates before insert or update or delete on public.candidates for each row execute function public.guard_structure_changes();

create table public.verify_attempts (
  id bigserial primary key,
  client_key text not null,
  success boolean not null,
  created_at timestamptz not null default now()
);
grant all on public.verify_attempts to service_role;
alter table public.verify_attempts enable row level security;
create index on public.verify_attempts (client_key, created_at);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  details jsonb,
  created_at timestamptz not null default now()
);
grant select, insert on public.audit_logs to authenticated;
grant all on public.audit_logs to service_role;
alter table public.audit_logs enable row level security;
create policy "admin read audit" on public.audit_logs for select to authenticated using (public.has_role(auth.uid(),'admin'));
create policy "admin write audit" on public.audit_logs for insert to authenticated with check (public.has_role(auth.uid(),'admin') and actor_id = auth.uid());

create or replace function public.hash_code(_code text) returns text
language sql immutable set search_path = public, extensions as $$
  select encode(extensions.digest(upper(regexp_replace(_code, '[^A-Za-z0-9]', '', 'g')), 'sha256'), 'hex')
$$;

create or replace function public._client_key() returns text language plpgsql stable set search_path = public as $$
declare h json;
begin
  begin h := current_setting('request.headers', true)::json; exception when others then h := null; end;
  return coalesce(nullif(split_part(h->>'x-forwarded-for', ',', 1), ''), h->>'cf-connecting-ip', 'unknown');
end $$;

create or replace function public._check_code(_code text)
returns table(code_id uuid, election_id uuid, err text)
language plpgsql security definer set search_path = public as $$
declare k text := public._client_key(); fails int; vc public.voter_codes; e public.elections;
begin
  select count(*) into fails from public.verify_attempts va where va.client_key = k and not va.success and va.created_at > now() - interval '10 minutes';
  if fails >= 10 then return query select null::uuid, null::uuid, 'Too many attempts. Please wait 10 minutes and try again.'::text; return; end if;
  select * into vc from public.voter_codes v where v.voter_code_hash = public.hash_code(_code);
  if vc.id is null then
    insert into public.verify_attempts(client_key, success) values (k, false);
    return query select null::uuid, null::uuid, 'That voting code is not valid. Check it and try again.'::text; return;
  end if;
  if vc.has_voted then return query select null::uuid, null::uuid, 'This voting code has already been used.'::text; return; end if;
  select * into e from public.elections el where el.id = vc.election_id;
  if e.status <> 'open' or (e.start_time is not null and now() < e.start_time) or (e.end_time is not null and now() > e.end_time) then
    return query select null::uuid, null::uuid, 'Voting is not open right now.'::text; return;
  end if;
  insert into public.verify_attempts(client_key, success) values (k, true);
  return query select vc.id, vc.election_id, null::text;
end $$;
revoke all on function public._check_code(text) from public, anon, authenticated;

create or replace function public.verify_voter_code(_code text)
returns json language plpgsql security definer set search_path = public as $$
declare r record;
begin
  select * into r from public._check_code(_code);
  if r.err is not null then return json_build_object('ok', false, 'error', r.err); end if;
  return json_build_object('ok', true, 'election_id', r.election_id);
end $$;
grant execute on function public.verify_voter_code(text) to anon, authenticated;

create or replace function public.submit_ballot(_code text, _selections jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare r record; vc public.voter_codes; b uuid; pcount int; scount int; valid int;
begin
  select * into r from public._check_code(_code);
  if r.err is not null then return json_build_object('ok', false, 'error', r.err); end if;
  select * into vc from public.voter_codes v where v.id = r.code_id for update;
  if vc.has_voted then return json_build_object('ok', false, 'error', 'This voting code has already been used.'); end if;

  select count(*) into pcount from public.positions p where p.election_id = r.election_id
    and exists (select 1 from public.candidates c where c.position_id = p.id and c.status = 'eligible');
  select count(*) into scount from jsonb_object_keys(_selections);
  select count(*) into valid from jsonb_each_text(_selections) s
    join public.positions p on p.id::text = s.key and p.election_id = r.election_id
    join public.candidates c on c.id::text = s.value and c.position_id = p.id and c.status = 'eligible';
  if scount <> pcount or valid <> pcount then
    return json_build_object('ok', false, 'error', 'Please select one candidate for every position.');
  end if;

  insert into public.ballots(election_id) values (r.election_id) returning id into b;
  insert into public.votes(ballot_id, position_id, candidate_id)
    select b, s.key::uuid, s.value::uuid from jsonb_each_text(_selections) s;
  update public.voter_codes set has_voted = true, used_at = now() where id = vc.id;
  return json_build_object('ok', true);
end $$;
grant execute on function public.submit_ballot(text, jsonb) to anon, authenticated;

create or replace function public.generate_voter_codes(_election_id uuid, _count int, _prefix text default null)
returns table(code text, label text) language plpgsql security definer set search_path = public, extensions as $$
declare i int; c text; lbl text; alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; j int; startn int;
begin
  if not public.has_role(auth.uid(),'admin') then raise exception 'Not allowed'; end if;
  if _count < 1 or _count > 500 then raise exception 'Count must be between 1 and 500'; end if;
  select count(*) into startn from public.voter_codes v where v.election_id = _election_id;
  for i in 1.._count loop
    loop
      c := '';
      for j in 1..8 loop c := c || substr(alphabet, 1 + (get_byte(gen_random_bytes(1),0) % 32), 1); end loop;
      exit when not exists (select 1 from public.voter_codes v where v.voter_code_hash = public.hash_code(c));
    end loop;
    lbl := coalesce(nullif(_prefix,''), 'Voter') || ' ' || lpad((startn + i)::text, 3, '0');
    insert into public.voter_codes(election_id, voter_code_hash, code_hint, label) values (_election_id, public.hash_code(c), right(c, 2), lbl);
    code := substr(c,1,4) || '-' || substr(c,5,4); label := lbl;
    return next;
  end loop;
  insert into public.audit_logs(actor_id, action, details) values (auth.uid(), 'generate_codes', jsonb_build_object('election_id', _election_id, 'count', _count));
end $$;
grant execute on function public.generate_voter_codes(uuid, int, text) to authenticated;

create or replace function public.election_results(_election_id uuid)
returns table(position_id uuid, candidate_id uuid, votes bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.has_role(auth.uid(),'admin') or exists (select 1 from public.elections e where e.id = _election_id and e.status = 'closed' and e.results_published)) then
    raise exception 'Results are not available';
  end if;
  return query
    select c.position_id, c.id, count(v.id)
    from public.candidates c join public.positions p on p.id = c.position_id
    left join public.votes v on v.candidate_id = c.id
    where p.election_id = _election_id
    group by c.position_id, c.id;
end $$;
grant execute on function public.election_results(uuid) to anon, authenticated;

create or replace function public.election_turnout(_election_id uuid)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.has_role(auth.uid(),'admin') or exists (select 1 from public.elections e where e.id = _election_id and e.status = 'closed' and e.results_published)) then
    raise exception 'Not available';
  end if;
  return json_build_object(
    'registered', (select count(*) from public.voter_codes where election_id = _election_id),
    'ballots', (select count(*) from public.ballots where election_id = _election_id));
end $$;
grant execute on function public.election_turnout(uuid) to anon, authenticated;

alter publication supabase_realtime add table public.ballots;
alter publication supabase_realtime add table public.voter_codes;

create policy "public read candidate photos" on storage.objects for select to anon, authenticated using (bucket_id = 'candidate-photos');
create policy "admin upload candidate photos" on storage.objects for insert to authenticated with check (bucket_id = 'candidate-photos' and public.has_role(auth.uid(),'admin'));
create policy "admin update candidate photos" on storage.objects for update to authenticated using (bucket_id = 'candidate-photos' and public.has_role(auth.uid(),'admin'));
create policy "admin delete candidate photos" on storage.objects for delete to authenticated using (bucket_id = 'candidate-photos' and public.has_role(auth.uid(),'admin'));

with e as (insert into public.elections(title, description, school_name, status) values ('Student Council Election 2026','Choose the learners who will lead our student council this year.','Elect Me Academy','draft') returning id),
p as (insert into public.positions(election_id, position_name, description, display_order)
  select e.id, x.n, x.d, x.o from e, (values ('President','Leads the student council',1),('Vice President','Supports the president',2),('General Secretary','Keeps records and minutes',3)) as x(n,d,o) returning id, position_name)
insert into public.candidates(position_id, full_name, manifesto, candidate_number)
select p.id, c.n, c.m, c.num from p join (values
 ('President','Ama Mensah','A louder student voice in every school decision.',1),
 ('President','Kwame Boateng','Better clubs, cleaner classrooms and fair rules.',2),
 ('Vice President','Efua Asante','Supporting every learner, every day.',1),
 ('Vice President','Kofi Owusu','More sports and more fun.',2),
 ('General Secretary','Akosua Darko','Clear updates you can trust.',1),
 ('General Secretary','Yaw Appiah','Open records and quick feedback.',2)
) as c(pos,n,m,num) on c.pos = p.position_name;