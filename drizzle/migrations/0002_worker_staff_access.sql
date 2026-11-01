CREATE TABLE public.staff_emails (
  email text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.staff_emails TO authenticated;
GRANT ALL ON public.staff_emails TO service_role;
ALTER TABLE public.staff_emails ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin manages staff" ON public.staff_emails FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_user_id, 'admin') OR EXISTS (
    SELECT 1 FROM auth.users u JOIN public.staff_emails s ON lower(s.email) = lower(u.email)
    WHERE u.id = _user_id AND u.email_confirmed_at IS NOT NULL
  )
$$;

CREATE POLICY "staff reads titles" ON public.titles FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "staff inserts titles" ON public.titles FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "staff updates titles" ON public.titles FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "staff reads api keys" ON public.api_keys FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "staff reads requests" ON public.requests FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

CREATE POLICY "staff uploads media" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'media' AND public.is_staff(auth.uid()));
CREATE POLICY "staff reads media" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'media' AND public.is_staff(auth.uid()));