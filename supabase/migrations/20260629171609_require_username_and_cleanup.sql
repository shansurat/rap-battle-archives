-- 1. Backfill any existing profiles that have a NULL username
UPDATE public.profiles
SET username = 'user_' || substr(id::text, 1, 8)
WHERE username IS NULL;

-- 2. Enforce NOT NULL on the username column
ALTER TABLE public.profiles
ALTER COLUMN username SET NOT NULL;

-- 3. Drop the include_in_members column if it exists
ALTER TABLE public.profiles
DROP COLUMN IF EXISTS include_in_members;

-- 4. Update the trigger function so new signups don't fail if username is omitted
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, username, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'username', 'user_' || substr(NEW.id::text, 1, 8)),
    NEW.raw_user_meta_data ->> 'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  
  RETURN NEW;
END;
$$;
