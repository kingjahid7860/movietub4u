CREATE POLICY "authenticated insert titles"
ON public.titles
FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "authenticated update titles"
ON public.titles
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);