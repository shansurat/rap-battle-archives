-- Add policies for tournament_placements

DROP POLICY IF EXISTS "Allow public read access to tournament_placements" ON "public"."tournament_placements";
CREATE POLICY "Allow public read access to tournament_placements" ON "public"."tournament_placements" FOR SELECT USING (true);

DROP POLICY IF EXISTS "Superadmins access to tournament_placements" ON "public"."tournament_placements";
CREATE POLICY "Superadmins access to tournament_placements" ON "public"."tournament_placements" FOR ALL USING (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.role = 'superadmin'
  )
);
