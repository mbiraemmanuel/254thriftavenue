--Supabase profile bootstrapping
--This script creates a trigger that automatically inserts a row
--into public.profiles whenever a new user is created in auth.users.
--It follows Supabase's recommended pattern of using a trigger on auth.users.

--Assumptions:
--1) The `profiles` table already exists in the `public` schema with:
--   id uuid PRIMARY KEY REFERENCES auth.users(id)
--   role public.user_role (enum), default_warehouse_id, currency preferences, etc.
--2) You run this as a privileged role in the Supabase SQL editor.

--Function: handle_new_user
--This is called after a new row is inserted into auth.users.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  --Insert a matching profile row if it does not already exist
  INSERT INTO public.profiles (id, full_name, role, created_at, updated_at)
  VALUES (NEW.id, NEW.raw_user_meta_data->>'full_name', 'viewer', now(), now())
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
--1) The full_name is pulled from NEW.raw_user_meta_data->>'full_name'.
--   You can adjust this if you store names differently in Supabase Auth.
--2) The default role is set to 'viewer'. You can change this default
--   to 'admin' for your own initial user, or adjust after creation.
--3) This runs with SECURITY DEFINER so it can write into public.profiles
--   even when called from the auth schema.
--4) This function is safe to run multiple times; it replaces the function
--   and the trigger and uses ON CONFLICT (id) DO NOTHING when inserting.

