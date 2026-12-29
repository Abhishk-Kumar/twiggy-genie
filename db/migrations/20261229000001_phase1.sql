-- Phase 1 hardening (2026-12-29)
-- Idempotent: safe to run on local dev and on Neon prod, and more than once.
--
--  1. users.allergens  TEXT -> TEXT[] (local only; prod is already TEXT[])
--  2. confirmations.user_confirmed_at  proof a human clicked Confirm on the preview card
--  3. confirmations.constraints        chat-stated limits re-checked at place_order
--  4. split legacy composite allergen elements ("peanut+tree_nut") into their parts
--
-- Run: psql -1 -f db/migrations/20261229000001_phase1.sql (local)
-- Prod: same statements, one transaction (Neon MCP run_sql_transaction).

-- ============================================================
-- 1. users.allergens: TEXT -> TEXT[]
--    Legacy rows hold five shapes: '', '{}', '{peanut}', '["peanut"]',
--    and bare scalars "peanut" / "peanut,dairy". This function normalises
--    every shape to a TEXT[] of the raw elements.
-- ============================================================
CREATE OR REPLACE FUNCTION public.twiggy_allergen_text_to_array(raw text)
RETURNS text[] LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  parts text[];
  elem text;
  out_arr text[] := '{}'::text[];
BEGIN
  IF raw IS NULL THEN
    RETURN NULL;
  END IF;
  IF btrim(raw) = '' THEN
    RETURN '{}'::text[];
  END IF;

  IF btrim(raw) LIKE '[%' THEN
    BEGIN
      SELECT COALESCE(array_agg(e), '{}'::text[]) INTO parts
      FROM jsonb_array_elements_text(btrim(raw)::jsonb) AS e;
    EXCEPTION WHEN OTHERS THEN
      parts := NULL;
    END;
  ELSIF btrim(raw) LIKE '{%' THEN
    BEGIN
      parts := btrim(raw)::text[];
    EXCEPTION WHEN OTHERS THEN
      parts := NULL;
    END;
  END IF;

  IF parts IS NULL THEN
    parts := string_to_array(raw, ',');
  END IF;

  FOREACH elem IN ARRAY parts LOOP
    elem := btrim(btrim(elem), '"');
    IF elem <> '' AND NOT (elem = ANY(out_arr)) THEN
      out_arr := out_arr || elem;
    END IF;
  END LOOP;

  RETURN out_arr;
END;
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'users'
      AND column_name = 'allergens'
      AND data_type = 'text'
  ) THEN
    EXECUTE $sql$
      ALTER TABLE users
        ALTER COLUMN allergens TYPE text[]
        USING public.twiggy_allergen_text_to_array(allergens)
    $sql$;
  END IF;
END;
$$;

DROP FUNCTION IF EXISTS public.twiggy_allergen_text_to_array(text);

-- ============================================================
-- 2 & 3. confirmations: two new columns
-- ============================================================
ALTER TABLE confirmations ADD COLUMN IF NOT EXISTS user_confirmed_at TIMESTAMP;
ALTER TABLE confirmations ADD COLUMN IF NOT EXISTS constraints JSONB;

-- ============================================================
-- 4. Backfill: split "peanut+tree_nut" elements into their parts,
--    drop empty elements. Order is preserved; elements that do not
--    contain "+" or "" are left untouched.
-- ============================================================
DO $$
DECLARE
  v_count integer;
BEGIN
  UPDATE users u
  SET allergens = s.new_arr
  FROM (
    SELECT u2.id,
           (
             SELECT COALESCE(array_agg(p.part ORDER BY a.ord, p.pord), '{}'::text[])
             FROM unnest(u2.allergens) WITH ORDINALITY AS a(elem, ord)
             CROSS JOIN LATERAL
               unnest(string_to_array(NULLIF(a.elem, ''), '+')) WITH ORDINALITY AS p(part, pord)
             WHERE p.part <> ''
           ) AS new_arr
    FROM users u2
    WHERE u2.allergens IS NOT NULL
      AND (u2.allergens::text LIKE '%+%' OR '' = ANY(u2.allergens))
  ) s
  WHERE u.id = s.id
    AND u.allergens IS DISTINCT FROM s.new_arr;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RAISE NOTICE 'phase1 backfill: composite/blank allergen elements fixed on % row(s)', v_count;
END;
$$;
