CREATE OR REPLACE FUNCTION public.enforce_election_admin_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role <> 'admin' THEN
    RETURN NEW;
  END IF;

  LOCK TABLE public.user_roles IN SHARE ROW EXCLUSIVE MODE;
  IF (SELECT count(DISTINCT user_id) FROM public.user_roles WHERE role = 'admin') >= 3 THEN
    RAISE EXCEPTION 'All three election admin places are filled';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER enforce_three_election_admins
BEFORE INSERT ON public.user_roles
FOR EACH ROW
EXECUTE FUNCTION public.enforce_election_admin_limit();

LOCK TABLE public.user_roles IN SHARE ROW EXCLUSIVE MODE;
WITH waiting_officers AS (
  SELECT p.auth_user_id
  FROM public.admin_profiles p
  WHERE NOT EXISTS (
    SELECT 1 FROM public.user_roles r
    WHERE r.user_id = p.auth_user_id AND r.role = 'admin'
  )
  ORDER BY p.created_at, p.auth_user_id
  LIMIT (SELECT GREATEST(0, 3 - (SELECT count(DISTINCT user_id) FROM public.user_roles WHERE role = 'admin')))
)
INSERT INTO public.user_roles(user_id, role)
SELECT auth_user_id, 'admin' FROM waiting_officers
ON CONFLICT (user_id, role) DO NOTHING;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.admin_profiles(auth_user_id, full_name)
  VALUES (NEW.id, coalesce(NEW.raw_user_meta_data->>'full_name', NEW.email));

  INSERT INTO public.user_roles(user_id, role)
  VALUES (NEW.id, 'admin');
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.election_admin_signup_open()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (SELECT count(DISTINCT user_id) FROM public.user_roles WHERE role = 'admin') < 3;
$$;
REVOKE ALL ON FUNCTION public.election_admin_signup_open() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.election_admin_signup_open() TO anon, authenticated;

REVOKE ALL ON FUNCTION public.approve_election_admin(uuid) FROM PUBLIC, anon, authenticated;
COMMENT ON FUNCTION public.approve_election_admin(uuid) IS 'DEPRECATED: election admins now receive access automatically on signup until all three places are filled.';