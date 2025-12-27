export type CurrencyCode = 'USD' | 'KES' | 'CNY';

export interface Company {
  id: string;
  name: string;
  is_supplier: boolean;
  is_buyer: boolean;
  is_vendor: boolean;
  is_logistics: boolean;
  is_internal: boolean;
  phone?: string | null;
  email?: string | null;
  whatsapp?: string | null;
  website?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  default_currency?: CurrencyCode | null;
  is_active: boolean;
  is_test: boolean;
  created_by?: string | null;
  created_at: string;
  updated_by?: string | null;
  updated_at: string;
  contacts?: Contact[];
}

export interface Contact {
  id: string;
  company_id: string;
  full_name: string;
  role_title?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  is_primary: boolean;
  is_active: boolean;
  is_test: boolean;
  created_by?: string | null;
  created_at: string;
  updated_by?: string | null;
  updated_at: string;
}

export interface CreateCompanyRequest {
  name: string;
  is_supplier?: boolean;
  is_buyer?: boolean;
  is_vendor?: boolean;
  is_logistics?: boolean;
  is_internal?: boolean;
  phone?: string;
  email?: string;
  whatsapp?: string;
  website?: string;
  address?: string;
  city?: string;
  country?: string;
  default_currency?: CurrencyCode;
  is_active?: boolean;
}

export interface UpdateCompanyRequest extends Partial<CreateCompanyRequest> {}

export interface CreateContactRequest {
  full_name: string;
  role_title?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  is_primary?: boolean;
  is_active?: boolean;
}

export interface UpdateContactRequest extends Partial<CreateContactRequest> {}

export const CURRENCIES: { value: CurrencyCode; label: string }[] = [
  { value: 'USD', label: 'USD' },
  { value: 'KES', label: 'KES' },
  { value: 'CNY', label: 'CNY' },
];

