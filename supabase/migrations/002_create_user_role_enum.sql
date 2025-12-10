--Migration: Convert profiles.role from text with CHECK to PostgreSQL enum
--This provides better type safety and database-level validation

--Create the enum type for user roles
DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('admin', 'manager', 'warehouse_staff', 'accountant', 'viewer');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

--Alter the profiles table to use the enum type
--Step 1: Drop the CHECK constraint (it conflicts with enum type conversion)
--PostgreSQL auto-generates constraint names like 'profiles_role_check'
--Try common constraint name patterns first, then search if needed
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;

--If the above didn't work, find and drop any CHECK constraint on role column
DO $$ 
DECLARE
  constraint_record RECORD;
BEGIN
  --Find and drop all CHECK constraints on the profiles table that involve the role column
  FOR constraint_record IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND contype = 'c'
      AND (
        conname LIKE '%role%check%' 
        OR pg_get_constraintdef(oid) LIKE '%role%IN%'
        OR pg_get_constraintdef(oid) LIKE '%role%in%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS %I', constraint_record.conname);
  END LOOP;
END $$;

--Step 2: Drop the existing default (text type) to avoid casting issues
ALTER TABLE public.profiles 
  ALTER COLUMN role DROP DEFAULT;

--Step 3: Convert existing text values to the enum type
ALTER TABLE public.profiles 
  ALTER COLUMN role TYPE public.user_role 
  USING role::public.user_role;

--Step 4: Set the new default value with the enum type
ALTER TABLE public.profiles 
  ALTER COLUMN role SET DEFAULT 'viewer'::public.user_role;

--Step 5: Ensure NOT NULL constraint is in place
ALTER TABLE public.profiles 
  ALTER COLUMN role SET NOT NULL;

