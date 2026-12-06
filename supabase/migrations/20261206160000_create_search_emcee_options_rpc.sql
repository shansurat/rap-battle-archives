-- Search and rank emcee dropdown options directly in PostgreSQL so exact,
-- normalized-exact, alias, word-boundary, and prefix matches are never
-- truncated behind alphabetical substring matches.

CREATE INDEX IF NOT EXISTS idx_emcees_lower_stage_name
  ON public.emcees (lower(btrim(stage_name)));

CREATE INDEX IF NOT EXISTS idx_emcees_lower_stage_name_pattern
  ON public.emcees (lower(btrim(stage_name)) text_pattern_ops);

CREATE INDEX IF NOT EXISTS idx_emcee_crews_emcee_id
  ON public.emcee_crews (emcee_id);

CREATE OR REPLACE FUNCTION public.search_emcee_options(
  p_query TEXT DEFAULT '',
  p_limit INT DEFAULT 30,
  p_offset INT DEFAULT 0,
  p_published_only BOOLEAN DEFAULT FALSE
)
RETURNS TABLE (
  id TEXT,
  stage_name TEXT,
  real_name TEXT,
  slug TEXT,
  aliases TEXT[],
  status TEXT,
  avatar_url TEXT,
  avatar_alt_text TEXT,
  battle_count BIGINT,
  crew_count BIGINT,
  match_rank INT,
  total_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH params AS (
    SELECT
      v_q,
      regexp_replace(v_q, '[^[:alnum:]]', '', 'g') AS v_q_norm,
      regexp_replace(v_q, '([%_\\])', '\\\1', 'g') AS v_q_like,
      regexp_replace(v_q, '([][\\^$.|*+?(){}-])', '\\\1', 'g') AS v_q_regex,
      LEAST(GREATEST(COALESCE(p_limit, 30), 1), 200) AS v_limit,
      GREATEST(COALESCE(p_offset, 0), 0) AS v_offset
    FROM (
      SELECT lower(regexp_replace(btrim(COALESCE(p_query, '')), '\s+', ' ', 'g')) AS v_q
    ) q
  ),
  normalized_emcees AS (
    SELECT
      e.id,
      e.stage_name,
      e.real_name,
      e.slug,
      e.status,
      img.public_url AS avatar_url,
      img.alt_text AS avatar_alt_text,
      lower(regexp_replace(btrim(COALESCE(e.stage_name, '')), '\s+', ' ', 'g')) AS v_stage,
      regexp_replace(lower(COALESCE(e.stage_name, '')), '[^[:alnum:]]', '', 'g') AS v_stage_norm,
      lower(regexp_replace(btrim(COALESCE(e.real_name, '')), '\s+', ' ', 'g')) AS v_real,
      lower(btrim(COALESCE(e.slug, ''))) AS v_slug,
      CASE
        WHEN e.aliases IS NULL THEN ARRAY[]::text[]
        WHEN jsonb_typeof(to_jsonb(e.aliases)) = 'array' THEN
          ARRAY(
            SELECT btrim(val)
            FROM jsonb_array_elements_text(to_jsonb(e.aliases)) AS val
            WHERE btrim(val) <> ''
          )
        WHEN jsonb_typeof(to_jsonb(e.aliases)) = 'string' THEN
          ARRAY(
            SELECT btrim(val)
            FROM unnest(regexp_split_to_array(btrim(to_jsonb(e.aliases) #>> '{}'), '\s*,\s*')) AS val
            WHERE btrim(val) <> ''
          )
        ELSE ARRAY[]::text[]
      END AS v_aliases
    FROM public.emcees e
    LEFT JOIN public.images img ON img.id = e.avatar_id
    WHERE (e.status IS NULL OR e.status <> 'merged')
      AND (NOT COALESCE(p_published_only, FALSE) OR e.status = 'published')
  ),
  scored AS (
    SELECT
      ne.*,
      CASE
        WHEN p.v_q = '' THEN 0
        -- Tier 0: Exact stage_name match (e.g. "RA")
        WHEN ne.v_stage = p.v_q THEN 0
        -- Tier 1: Punctuation-normalized exact stage_name match (e.g. "R.A.", "R-A", "R A")
        WHEN char_length(p.v_q_norm) >= 2 AND ne.v_stage_norm = p.v_q_norm THEN 1
        -- Tier 2: Exact or normalized-exact alias match
        WHEN EXISTS (
          SELECT 1
          FROM unnest(ne.v_aliases) AS a
          WHERE lower(regexp_replace(a, '\s+', ' ', 'g')) = p.v_q
             OR (
               char_length(p.v_q_norm) >= 2
               AND regexp_replace(lower(a), '[^[:alnum:]]', '', 'g') = p.v_q_norm
             )
        ) THEN 2
        -- Tier 3: stage_name starts with query as a standalone word (e.g. "RA One", "RA-1")
        WHEN ne.v_stage <> ''
         AND p.v_q_regex <> ''
         AND ne.v_stage ~ ('^' || p.v_q_regex || '($|[^[:alnum:]])') THEN 3
        -- Tier 4: stage_name starts with query (prefix, e.g. "Rapido", "Range", "Rambo")
        WHEN ne.v_stage <> ''
         AND ne.v_stage LIKE p.v_q_like || '%' ESCAPE '\' THEN 4
        -- Tier 5: stage_name contains query as a standalone word inside (e.g. "MC RA", "Lil-RA")
        WHEN ne.v_stage <> ''
         AND p.v_q_regex <> ''
         AND ne.v_stage ~ ('(^|[^[:alnum:]])' || p.v_q_regex || '($|[^[:alnum:]])') THEN 5
        -- Tier 6: stage_name has a non-initial word starting with query (e.g. "K-Ram", "Lil Rapido")
        WHEN ne.v_stage <> ''
         AND p.v_q_regex <> ''
         AND ne.v_stage ~ ('(^|[^[:alnum:]])' || p.v_q_regex) THEN 6
        -- Tier 7: Normalized prefix on stage_name (>=3 chars, e.g. "BLKD" -> "B.L.K.D.") or alias prefix/word-start
        WHEN (
          char_length(p.v_q_norm) >= 3
          AND ne.v_stage_norm LIKE p.v_q_norm || '%' ESCAPE '\'
        )
          OR EXISTS (
            SELECT 1
            FROM unnest(ne.v_aliases) AS a
            WHERE lower(regexp_replace(a, '\s+', ' ', 'g')) LIKE p.v_q_like || '%' ESCAPE '\'
               OR (
                 p.v_q_regex <> ''
                 AND lower(regexp_replace(a, '\s+', ' ', 'g')) ~ ('(^|[^[:alnum:]])' || p.v_q_regex)
               )
          ) THEN 7
        -- Tier 8: Substring anywhere inside stage_name (>=2 chars, e.g. "Abra", "Crazymix")
        WHEN char_length(p.v_q) >= 2
         AND ne.v_stage LIKE '%' || p.v_q_like || '%' ESCAPE '\' THEN 8
        -- Tier 9: Exact, prefix, or word-start match on real_name (e.g. "Raymond", "Rafael")
        WHEN ne.v_real <> '' AND (
          ne.v_real = p.v_q
          OR ne.v_real LIKE p.v_q_like || '%' ESCAPE '\'
          OR (p.v_q_regex <> '' AND ne.v_real ~ ('(^|[^[:alnum:]])' || p.v_q_regex))
        ) THEN 9
        -- Tier 10: Alias substring (>=2 chars), exact/word-token slug, or slug substring (>=3 chars)
        WHEN (
          char_length(p.v_q) >= 2
          AND EXISTS (
            SELECT 1
            FROM unnest(ne.v_aliases) AS a
            WHERE lower(regexp_replace(a, '\s+', ' ', 'g')) LIKE '%' || p.v_q_like || '%' ESCAPE '\'
          )
        )
          OR (ne.v_slug <> '' AND p.v_q_regex <> '' AND ne.v_slug ~ ('(^|-)' || p.v_q_regex || '($|-)'))
          OR (char_length(p.v_q) >= 3 AND ne.v_slug LIKE '%' || p.v_q_like || '%' ESCAPE '\')
          THEN 10
        -- Tier 11: Mid-word substring in real_name (>=3 chars only)
        WHEN char_length(p.v_q) >= 3
         AND ne.v_real LIKE '%' || p.v_q_like || '%' ESCAPE '\' THEN 11
        ELSE 99
      END AS match_rank
    FROM normalized_emcees ne
    CROSS JOIN params p
  ),
  matched AS (
    SELECT *
    FROM scored
    WHERE match_rank < 99
  ),
  counted AS (
    SELECT
      m.id,
      m.stage_name,
      m.real_name,
      m.slug,
      m.v_aliases AS aliases,
      m.status,
      m.avatar_url,
      m.avatar_alt_text,
      COALESCE(bp.cnt, 0)::bigint AS battle_count,
      COALESCE(ec.cnt, 0)::bigint AS crew_count,
      m.match_rank,
      COUNT(*) OVER()::bigint AS total_count,
      CASE COALESCE(m.status, '')
        WHEN 'published' THEN 0
        WHEN 'unlisted' THEN 1
        ELSE 2
      END AS status_rank
    FROM matched m
    LEFT JOIN LATERAL (
      SELECT COUNT(*)::bigint AS cnt
      FROM public.battle_participants bp
      WHERE bp.emcee_id = m.id
    ) bp ON TRUE
    LEFT JOIN LATERAL (
      SELECT COUNT(*)::bigint AS cnt
      FROM public.emcee_crews ec
      WHERE ec.emcee_id = m.id
    ) ec ON TRUE
  )
  SELECT
    c.id,
    c.stage_name,
    c.real_name,
    c.slug,
    c.aliases,
    c.status,
    c.avatar_url,
    c.avatar_alt_text,
    c.battle_count,
    c.crew_count,
    c.match_rank,
    c.total_count
  FROM counted c
  CROSS JOIN params p
  ORDER BY
    c.match_rank ASC,
    c.status_rank ASC,
    c.battle_count DESC,
    CASE WHEN p.v_q = '' THEN 0 ELSE char_length(COALESCE(c.stage_name, c.real_name, '')) END ASC,
    lower(COALESCE(c.stage_name, c.real_name, '')) ASC,
    c.id ASC
  LIMIT (SELECT v_limit FROM params)
  OFFSET (SELECT v_offset FROM params);
$$;

GRANT EXECUTE ON FUNCTION public.search_emcee_options(TEXT, INT, INT, BOOLEAN)
  TO anon, authenticated, service_role;
