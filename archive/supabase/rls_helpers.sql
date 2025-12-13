-- RLS Helper Functions for 254 Thrift Avenue
-- Derived from resources/rls_policies_254_thrift_avenue.txt (Section 1)

CREATE OR REPLACE FUNCTION public.current_user_id()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.current_profile()
RETURNS public.profiles
LANGUAGE sql
STABLE
AS $$
  SELECT p
  FROM public.profiles p
  WHERE p.id = auth.uid();
$$;

-- NOTE: use current_user_role() instead of current_role to avoid clashing
-- with PostgreSQL's built-in CURRENT_ROLE keyword.
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
AS $$
  SELECT role
  FROM public.profiles
  WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.current_is_test_mode()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(test_mode_enabled, false)
  FROM public.profiles
  WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT current_user_role() = 'admin';
$$;

CREATE OR REPLACE FUNCTION public.is_manager()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT current_user_role() = 'manager';
$$;

CREATE OR REPLACE FUNCTION public.is_warehouse_staff()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT current_user_role() = 'warehouse_staff';
$$;

CREATE OR REPLACE FUNCTION public.is_accountant()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT current_user_role() = 'accountant';
$$;

CREATE OR REPLACE FUNCTION public.is_viewer()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT current_user_role() = 'viewer';
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_manager()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT current_user_role() IN ('admin','manager');
$$;
