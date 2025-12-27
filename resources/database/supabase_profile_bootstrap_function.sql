--Supabase profile bootstrapping
--This script creates a trigger that automatically inserts a row
--into public.profiles whenever a new user is created in auth.users.
--It follows Supabase's recommended pattern of using a trigger on auth.users.

--Assumptions:
--1) The `profiles` table already exists in the `public` schema with:
--   id uuid PRIMARY KEY REFERENCES auth.users(id)
--   role user_role enum, default_warehouse_id, currency preferences, etc.
--   first_name, middle_initial, last_name (migrated from full_name)
--2) You run this as a privileged role in the Supabase SQL editor.

--Function: handle_new_user
--This is called after a new row is inserted into auth.users.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  full_name_text text;
  first_name_text text;
  middle_initial_text text;
  last_name_text text;
BEGIN
  --Extract full_name from metadata (for backward compatibility)
  full_name_text := NEW.raw_user_meta_data->>'full_name';
  
  --If first_name and last_name are provided separately, use those
  first_name_text := NEW.raw_user_meta_data->>'first_name';
  last_name_text := NEW.raw_user_meta_data->>'last_name';
  middle_initial_text := NEW.raw_user_meta_data->>'middle_initial';
  
  --If first_name/last_name not provided, try to parse from full_name
  IF first_name_text IS NULL AND full_name_text IS NOT NULL THEN
    --Simple parsing: split on first space
    first_name_text := CASE 
      WHEN position(' ' in full_name_text) = 0 THEN full_name_text
      ELSE trim(substring(full_name_text from 1 for position(' ' in full_name_text) - 1))
    END;
    
    --Last name is everything after first space
    last_name_text := CASE
      WHEN position(' ' in full_name_text) = 0 THEN NULL
      ELSE trim(substring(full_name_text from position(' ' in full_name_text) + 1))
    END;
  END IF;
  
  --Insert a matching profile row if it does not already exist
  INSERT INTO public.profiles (
    id, 
    full_name, 
    first_name, 
    middle_initial, 
    last_name,
    role, 
    created_at, 
    updated_at
  )
  VALUES (
    NEW.id, 
    full_name_text,
    first_name_text,
    middle_initial_text,
    last_name_text,
    'viewer'::public.user_role, 
    now(), 
    now()
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

--Trigger on auth.users
--This fires AFTER INSERT on auth.users to call handle_new_user.
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();

--Notes:
--1) The function supports both full_name (legacy) and first_name/last_name (new structure).
--   It will parse full_name into first_name/last_name if separate fields are not provided.
--2) The default role is set to 'viewer'. You can change this default
--   to 'admin' for your own initial user, or adjust after creation.
--3) This runs with SECURITY DEFINER so it can write into public.profiles
--   even when called from the auth schema.
--4) This function is safe to run multiple times; it replaces the function
--   and the trigger and uses ON CONFLICT (id) DO NOTHING when inserting.
--5) The profiles table uses user_role enum type (not text), so we cast 'viewer' to the enum.
