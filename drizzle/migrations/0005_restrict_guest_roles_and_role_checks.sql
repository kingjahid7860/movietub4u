DROP POLICY IF EXISTS "public sees visible titles" ON public.titles;
CREATE POLICY "public sees visible titles" ON public.titles
  FOR SELECT TO anon USING (hidden = false);
CREATE POLICY "authenticated sees visible and admin titles" ON public.titles
  FOR SELECT TO authenticated
  USING (hidden = false OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE POLICY "exclude anonymous auth sessions" ON public.api_keys
  AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT (auth.jwt() ->> 'is_anonymous')::boolean) IS NOT TRUE)
  WITH CHECK ((SELECT (auth.jwt() ->> 'is_anonymous')::boolean) IS NOT TRUE);
CREATE POLICY "exclude anonymous auth sessions" ON public.requests
  AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT (auth.jwt() ->> 'is_anonymous')::boolean) IS NOT TRUE)
  WITH CHECK ((SELECT (auth.jwt() ->> 'is_anonymous')::boolean) IS NOT TRUE);
CREATE POLICY "exclude anonymous auth sessions" ON public.site_settings
  AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT (auth.jwt() ->> 'is_anonymous')::boolean) IS NOT TRUE)
  WITH CHECK ((SELECT (auth.jwt() ->> 'is_anonymous')::boolean) IS NOT TRUE);
CREATE POLICY "exclude anonymous auth sessions" ON public.staff_emails
  AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT (auth.jwt() ->> 'is_anonymous')::boolean) IS NOT TRUE)
  WITH CHECK ((SELECT (auth.jwt() ->> 'is_anonymous')::boolean) IS NOT TRUE);
CREATE POLICY "exclude anonymous auth sessions" ON public.titles
  AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT (auth.jwt() ->> 'is_anonymous')::boolean) IS NOT TRUE)
  WITH CHECK ((SELECT (auth.jwt() ->> 'is_anonymous')::boolean) IS NOT TRUE);
CREATE POLICY "exclude anonymous auth sessions" ON public.user_roles
  AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT (auth.jwt() ->> 'is_anonymous')::boolean) IS NOT TRUE)
  WITH CHECK ((SELECT (auth.jwt() ->> 'is_anonymous')::boolean) IS NOT TRUE);