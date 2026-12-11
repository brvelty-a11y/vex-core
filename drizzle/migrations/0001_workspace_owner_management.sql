CREATE OR REPLACE FUNCTION public.master_workspace_owners(p_workspace_ids uuid[])
RETURNS TABLE(workspace_id uuid, user_id uuid, name text, email text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.is_master() THEN
    RAISE EXCEPTION 'Acesso não autorizado' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT m.workspace_id, m.user_id, coalesce(p.name, ''), u.email::text
    FROM public.workspace_members m
    JOIN auth.users u ON u.id = m.user_id
    LEFT JOIN public.profiles p ON p.id = m.user_id
   WHERE m.role = 'owner' AND m.workspace_id = ANY(p_workspace_ids)
   ORDER BY m.created_at;
END $$;

CREATE OR REPLACE FUNCTION public.set_workspace_owner(p_workspace_id uuid, p_email text)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE target uuid;
BEGIN
  IF NOT public.is_master() THEN
    RAISE EXCEPTION 'Acesso não autorizado' USING ERRCODE = '42501';
  END IF;
  PERFORM 1 FROM public.workspaces WHERE id = p_workspace_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'workspace_not_found'; END IF;
  SELECT id INTO target FROM auth.users WHERE lower(email) = lower(trim(p_email));
  IF target IS NULL THEN RAISE EXCEPTION 'user_not_found'; END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = target AND role = 'master') THEN
    RAISE EXCEPTION 'master_cannot_be_member';
  END IF;
  UPDATE public.workspace_members SET role = 'manager'
   WHERE workspace_id = p_workspace_id AND role = 'owner' AND user_id <> target;
  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (p_workspace_id, target, 'owner')
  ON CONFLICT (workspace_id, user_id) DO UPDATE SET role = 'owner';
  RETURN target;
END $$;

REVOKE EXECUTE ON FUNCTION public.master_workspace_owners(uuid[]) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.set_workspace_owner(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.master_workspace_owners(uuid[]) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.set_workspace_owner(uuid, text) TO authenticated, service_role;