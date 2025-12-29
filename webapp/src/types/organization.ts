export interface Organization {
  id: string;
  name: string;
  code: string;
  is_active: boolean;
  brand_name?: string | null;
  created_by: string | null;
  created_at: string;
  updated_by: string | null;
  updated_at: string;
}

export interface CreateOrganizationRequest {
  name: string;
  code: string;
  is_active?: boolean;
  brand_name?: string;
}

export interface UpdateOrganizationRequest {
  name?: string;
  code?: string;
  is_active?: boolean;
  brand_name?: string;
}

