-- Migration: Split full_name into first_name, middle_initial, and last_name
-- This migration adds first_name, middle_initial, and last_name columns to profiles table
-- and migrates existing full_name data

-- Add first_name, middle_initial, and last_name columns
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS first_name text,
  ADD COLUMN IF NOT EXISTS middle_initial text,
  ADD COLUMN IF NOT EXISTS last_name text;

-- Migrate existing full_name data
-- Simple migration: splits on spaces
-- For names like "John M. Doe" or "John M Doe", we'll extract:
--   first_name = "John"
--   middle_initial = "M" (if single character or single character + period)
--   last_name = "Doe"
-- For names with only two parts, middle_initial will be NULL
UPDATE public.profiles
SET 
  first_name = CASE 
    WHEN full_name IS NULL OR full_name = '' THEN NULL
    WHEN position(' ' in full_name) = 0 THEN full_name
    ELSE trim(substring(full_name from 1 for position(' ' in full_name) - 1))
  END,
  middle_initial = CASE
    WHEN full_name IS NULL OR full_name = '' THEN NULL
    WHEN position(' ' in full_name) = 0 THEN NULL
    -- Check if there are at least 2 spaces (indicating 3+ parts)
    WHEN (length(full_name) - length(replace(full_name, ' ', ''))) >= 2 THEN
      -- Get the middle part (between first and last space)
      upper(substring(
        trim(substring(full_name from position(' ' in full_name) + 1 
          for position(' ' in substring(full_name from position(' ' in full_name) + 1)) - 1))
        from 1 for 1
      ))
    ELSE NULL
  END,
  last_name = CASE
    WHEN full_name IS NULL OR full_name = '' THEN NULL
    WHEN position(' ' in full_name) = 0 THEN NULL
    -- If there are 2+ spaces, get text after last space, otherwise after first space
    WHEN (length(full_name) - length(replace(full_name, ' ', ''))) >= 2 THEN
      trim(substring(full_name from length(full_name) - position(' ' in reverse(full_name)) + 2))
    ELSE trim(substring(full_name from position(' ' in full_name) + 1))
  END
WHERE first_name IS NULL OR last_name IS NULL;

-- Make full_name nullable (we'll keep it for backward compatibility but it's deprecated)
-- Note: We could drop it later after ensuring all code uses first_name/middle_initial/last_name
-- ALTER TABLE public.profiles ALTER COLUMN full_name DROP NOT NULL;

