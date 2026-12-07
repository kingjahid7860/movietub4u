ALTER POLICY "exclude anonymous auth sessions" ON public.api_keys
  USING ((((SELECT auth.jwt()) ->> 'is_anonymous')::boolean) IS NOT TRUE)
  WITH CHECK ((((SELECT auth.jwt()) ->> 'is_anonymous')::boolean) IS NOT TRUE);
ALTER POLICY "exclude anonymous auth sessions" ON public.requests
  USING ((((SELECT auth.jwt()) ->> 'is_anonymous')::boolean) IS NOT TRUE)
  WITH CHECK ((((SELECT auth.jwt()) ->> 'is_anonymous')::boolean) IS NOT TRUE);
ALTER POLICY "exclude anonymous auth sessions" ON public.site_settings
  USING ((((SELECT auth.jwt()) ->> 'is_anonymous')::boolean) IS NOT TRUE)
  WITH CHECK ((((SELECT auth.jwt()) ->> 'is_anonymous')::boolean) IS NOT TRUE);
ALTER POLICY "exclude anonymous auth sessions" ON public.staff_emails
  USING ((((SELECT auth.jwt()) ->> 'is_anonymous')::boolean) IS NOT TRUE)
  WITH CHECK ((((SELECT auth.jwt()) ->> 'is_anonymous')::boolean) IS NOT TRUE);
ALTER POLICY "exclude anonymous auth sessions" ON public.titles
  USING ((((SELECT auth.jwt()) ->> 'is_anonymous')::boolean) IS NOT TRUE)
  WITH CHECK ((((SELECT auth.jwt()) ->> 'is_anonymous')::boolean) IS NOT TRUE);
ALTER POLICY "exclude anonymous auth sessions" ON public.user_roles
  USING ((((SELECT auth.jwt()) ->> 'is_anonymous')::boolean) IS NOT TRUE)
  WITH CHECK ((((SELECT auth.jwt()) ->> 'is_anonymous')::boolean) IS NOT TRUE);