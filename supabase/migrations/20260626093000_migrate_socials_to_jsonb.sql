-- Add JSONB columns to parent tables
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS socials JSONB DEFAULT '{}'::jsonb;
ALTER TABLE emcees ADD COLUMN IF NOT EXISTS socials JSONB DEFAULT '{}'::jsonb;
ALTER TABLE crews ADD COLUMN IF NOT EXISTS socials JSONB DEFAULT '{}'::jsonb;

-- Port data for organizations
UPDATE organizations o
SET socials = (
  SELECT jsonb_object_agg(platform_name, url)
  FROM organization_socials os
  WHERE os.organization_id = o.id
)
WHERE EXISTS (
  SELECT 1 FROM organization_socials os WHERE os.organization_id = o.id
);

-- Port data for emcees
UPDATE emcees e
SET socials = (
  SELECT jsonb_object_agg(platform_name, url)
  FROM emcee_socials es
  WHERE es.emcee_id = e.id
)
WHERE EXISTS (
  SELECT 1 FROM emcee_socials es WHERE es.emcee_id = e.id
);

-- Port data for crews (note the column is 'platform', not 'platform_name')
UPDATE crews c
SET socials = (
  SELECT jsonb_object_agg(platform, url)
  FROM crew_socials cs
  WHERE cs.crew_id = c.id
)
WHERE EXISTS (
  SELECT 1 FROM crew_socials cs WHERE cs.crew_id = c.id
);

-- Drop the old tables
DROP TABLE IF EXISTS organization_socials;
DROP TABLE IF EXISTS emcee_socials;
DROP TABLE IF EXISTS crew_socials;
