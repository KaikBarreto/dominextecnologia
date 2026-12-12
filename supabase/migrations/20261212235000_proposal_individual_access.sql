-- Individual access to the sales simulator. Kept OUTSIDE admin_permissions:
-- in Dominex, any row there can broaden platform RLS. No role or grant backfill.
CREATE TABLE IF NOT EXISTS public.proposal_access_grants (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  granted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.proposal_access_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.proposal_access_grants FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.proposal_access_grants TO service_role;

-- Checking auth.sessions closes the window in which a revoked JWT is still unexpired.
CREATE OR REPLACE FUNCTION public.proposal_access_session_active()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (SELECT 1 FROM auth.users u WHERE u.id = auth.uid()
      AND u.deleted_at IS NULL AND (u.banned_until IS NULL OR u.banned_until <= now()))
    AND EXISTS (SELECT 1 FROM auth.sessions s WHERE s.user_id = auth.uid()
      AND s.id::text = auth.jwt()->>'session_id' AND (s.not_after IS NULL OR s.not_after > now()))
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = auth.uid() AND p.is_active IS TRUE)
    AND (coalesce(auth.jwt()->>'aal', '') = 'aal2'
      OR NOT EXISTS (SELECT 1 FROM auth.mfa_factors f WHERE f.user_id = auth.uid() AND f.status = 'verified'))
    AND NOT EXISTS (SELECT 1 FROM public.user_permissions p WHERE p.user_id = auth.uid() AND p.is_active IS FALSE);
$$;
CREATE OR REPLACE FUNCTION public.proposal_access_is_master()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.proposal_access_session_active() AND (public.is_super_admin(auth.uid()));
$$;
CREATE OR REPLACE FUNCTION public.proposal_access_member_active(p_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.is_admin_user(p_user_id) OR EXISTS (SELECT 1 FROM public.salespeople s WHERE s.user_id = p_user_id AND s.is_active IS TRUE) OR EXISTS (SELECT 1 FROM public.affiliates a WHERE a.user_id = p_user_id AND a.is_active IS TRUE);
$$;
CREATE OR REPLACE FUNCTION public.can_access_proposals()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.proposal_access_session_active() AND (
    public.proposal_access_is_master() OR (
      public.proposal_access_member_active(auth.uid()) AND EXISTS (
        SELECT 1 FROM public.proposal_access_grants g WHERE g.user_id = auth.uid()
      )
    )
  );
$$;
CREATE OR REPLACE FUNCTION public.get_proposal_access_grant(p_user_id uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.proposal_access_is_master() THEN
    RAISE EXCEPTION 'Somente o administrador master pode consultar concessões.' USING ERRCODE = '42501';
  END IF;
  RETURN EXISTS (SELECT 1 FROM public.proposal_access_grants WHERE user_id = p_user_id);
END;
$$;
CREATE OR REPLACE FUNCTION public.set_proposal_access(p_user_id uuid, p_allowed boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.proposal_access_is_master() THEN
    RAISE EXCEPTION 'Somente o administrador master pode alterar esta permissão.' USING ERRCODE = '42501';
  END IF;
  IF p_user_id IS NULL OR p_allowed IS NULL THEN
    RAISE EXCEPTION 'Informe o usuário e a permissão.' USING ERRCODE = '22023';
  END IF;
  IF p_allowed THEN
    IF NOT public.proposal_access_member_active(p_user_id) THEN
      RAISE EXCEPTION 'O usuário precisa ter vínculo administrativo ativo.' USING ERRCODE = '42501';
    END IF;
    INSERT INTO public.proposal_access_grants (user_id, granted_by)
      VALUES (p_user_id, auth.uid()) ON CONFLICT (user_id) DO NOTHING;
  ELSE
    DELETE FROM public.proposal_access_grants WHERE user_id = p_user_id;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.proposal_access_session_active(), public.proposal_access_is_master(), public.proposal_access_member_active(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.can_access_proposals(), public.get_proposal_access_grant(uuid), public.set_proposal_access(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_proposals(), public.get_proposal_access_grant(uuid), public.set_proposal_access(uuid, boolean) TO authenticated;
COMMENT ON TABLE public.proposal_access_grants IS 'Individual proposal access; never grants platform admin privileges. Managed only by session-validated master RPCs.';
NOTIFY pgrst, 'reload schema';
