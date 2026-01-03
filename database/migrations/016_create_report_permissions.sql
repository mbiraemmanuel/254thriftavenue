-- Migration: Create report_permissions table for RBAC on reports
-- This table controls which roles can access which reports per organization

CREATE TABLE IF NOT EXISTS public.report_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  report_code text NOT NULL, -- e.g., 'stock', 'sales', 'container_profit'
  role public.user_role NOT NULL, -- One of the 6 roles
  can_access boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(organization_id, report_code, role) -- One permission per org/report/role combination
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_report_permissions_org_report ON public.report_permissions(organization_id, report_code);
CREATE INDEX IF NOT EXISTS idx_report_permissions_role ON public.report_permissions(role);

-- Enable RLS
ALTER TABLE public.report_permissions ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Drop existing policies if they exist (for idempotency)
DROP POLICY IF EXISTS "Users can view report permissions for their organization" ON public.report_permissions;
DROP POLICY IF EXISTS "Admins can manage report permissions" ON public.report_permissions;

-- Users can view report permissions for their organization
CREATE POLICY "Users can view report permissions for their organization"
  ON public.report_permissions
  FOR SELECT
  USING (
    organization_id IN (
      SELECT organization_id FROM public.profiles WHERE id = auth.uid()
    )
  );

-- Only administrators and super administrators can manage report permissions
CREATE POLICY "Admins can manage report permissions"
  ON public.report_permissions
  FOR ALL
  USING (
    public.has_role(ARRAY['Administrator', 'Super Administrator']) AND
    organization_id IN (
      SELECT organization_id FROM public.profiles WHERE id = auth.uid()
    )
  )
  WITH CHECK (
    public.has_role(ARRAY['Administrator', 'Super Administrator']) AND
    organization_id IN (
      SELECT organization_id FROM public.profiles WHERE id = auth.uid()
    )
  );

-- Helper function to check if a user can access a specific report
CREATE OR REPLACE FUNCTION public.can_access_report(report_code_param text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  user_org_id uuid;
  user_role_val public.user_role;
  has_permission boolean;
BEGIN
  -- Get user's organization and role
  SELECT organization_id, role INTO user_org_id, user_role_val
  FROM public.profiles
  WHERE id = auth.uid();

  IF user_org_id IS NULL OR user_role_val IS NULL THEN
    RETURN FALSE;
  END IF;

  -- Super Administrators and Administrators always have access
  IF user_role_val = 'Super Administrator' OR user_role_val = 'Administrator' THEN
    RETURN TRUE;
  END IF;

  -- Check if there's a specific permission for this role
  SELECT can_access INTO has_permission
  FROM public.report_permissions
  WHERE organization_id = user_org_id
    AND report_code = report_code_param
    AND role = user_role_val
  LIMIT 1;

  -- If no permission record exists, default to false
  RETURN COALESCE(has_permission, FALSE);
END;
$$;

-- Insert default permissions for existing organizations
-- Note: Super Administrators and Administrators always have access (handled in function logic)
-- By default, Managers also have access to all reports (stored in DB)
DO $$
DECLARE
  org_record record;
  report_code_val text;
  role_val public.user_role;
BEGIN
  FOR org_record IN SELECT id FROM public.organizations LOOP
    FOR report_code_val IN SELECT unnest(ARRAY['stock', 'sales', 'container_profit']) LOOP
      -- Only insert for Managers (Administrators always have access via function logic)
      FOR role_val IN SELECT unnest(ARRAY['Manager'::public.user_role]) LOOP
        INSERT INTO public.report_permissions (organization_id, report_code, role, can_access)
        VALUES (org_record.id, report_code_val, role_val, true)
        ON CONFLICT (organization_id, report_code, role) DO NOTHING;
      END LOOP;
    END LOOP;
  END LOOP;
END $$;

COMMENT ON TABLE public.report_permissions IS 'Controls which roles can access which reports per organization';
COMMENT ON COLUMN public.report_permissions.report_code IS 'Code identifying the report (e.g., stock, sales, container_profit)';
COMMENT ON COLUMN public.report_permissions.role IS 'User role to which this permission applies';
COMMENT ON COLUMN public.report_permissions.can_access IS 'Whether this role can access this report';

