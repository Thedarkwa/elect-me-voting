ALTER POLICY "public read candidate photos" ON storage.objects
USING (
  bucket_id = 'candidate-photos'
  AND (
    (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    OR EXISTS (
      SELECT 1
      FROM public.candidates c
      JOIN public.positions p ON p.id = c.position_id
      JOIN public.elections e ON e.id = p.election_id
      WHERE c.photograph_url = storage.objects.name
        AND c.status = 'eligible'
        AND e.status <> 'draft'::public.election_status
    )
  )
);
COMMENT ON POLICY "public read candidate photos" ON storage.objects IS 'Visitors may read only published candidate artwork; officers may read all candidate uploads. Unassigned and draft photos are private.';