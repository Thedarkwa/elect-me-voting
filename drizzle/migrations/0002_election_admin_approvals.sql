CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.admin_profiles(auth_user_id, full_name)
  VALUES (NEW.id, coalesce(NEW.raw_user_meta_data->>'full_name', NEW.email));
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.list_election_accounts()
RETURNS TABLE(user_id uuid, full_name text, email text, is_admin boolean, registered_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Only election admins can view officer accounts' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT p.auth_user_id, p.full_name, u.email::text,
    EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.auth_user_id AND r.role = 'admin'),
    p.created_at
    FROM public.admin_profiles p JOIN auth.users u ON u.id = p.auth_user_id
    ORDER BY p.created_at;
END;
$$;
REVOKE ALL ON FUNCTION public.list_election_accounts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_election_accounts() TO authenticated;

CREATE OR REPLACE FUNCTION public.approve_election_admin(_user_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  LOCK TABLE public.user_roles IN SHARE ROW EXCLUSIVE MODE;
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Only election admins can approve accounts' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.admin_profiles p JOIN auth.users u ON u.id = p.auth_user_id WHERE p.auth_user_id = _user_id) THEN
    RAISE EXCEPTION 'Officer account not found';
  END IF;
  IF public.has_role(_user_id, 'admin') THEN RETURN; END IF;
  IF (SELECT count(DISTINCT user_id) FROM public.user_roles WHERE role = 'admin') >= 3 THEN
    RAISE EXCEPTION 'All three election admin places are filled';
  END IF;
  INSERT INTO public.user_roles(user_id, role) VALUES (_user_id, 'admin');
  INSERT INTO public.audit_logs(actor_id, action, details)
    VALUES (auth.uid(), 'approve_election_admin', jsonb_build_object('user_id', _user_id));
END;
$$;
REVOKE ALL ON FUNCTION public.approve_election_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_election_admin(uuid) TO authenticated;