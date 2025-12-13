export type SKUCategory = 
  | 'kids_wear' 
  | 'ladies_wear' 
  | 'mens_wear' 
  | 'home_living' 
  | 'bags_accessories' 
  | 'premium_creme';

export type SKUGrade = 
  | 'standard' 
  | 'premium' 
  | 'extra_premium' 
  | 'super_premium' 
  | 'grade_one' 
  | 'grade_b' 
  | 'creme' 
  | 'mixed' 
  | 'new';

export interface SKU {
  id: string;
  sku_code: string;
  name: string;
  category: SKUCategory;
  subcategory?: string | null;
  grade_default?: SKUGrade | null;
  default_bale_weight_kg?: number | null;
  default_pieces_per_bale?: string | null;
  is_active: boolean;
  created_by?: string | null;
  created_at: string;
  updated_by?: string | null;
  updated_at: string;
}

export interface CreateSKURequest {
  sku_code: string;
  name: string;
  category: SKUCategory;
  subcategory?: string;
  grade_default?: SKUGrade;
  default_bale_weight_kg?: number;
  default_pieces_per_bale?: string;
  is_active?: boolean;
}

export interface UpdateSKURequest {
  name?: string;
  category?: SKUCategory;
  subcategory?: string;
  grade_default?: SKUGrade;
  default_bale_weight_kg?: number;
  default_pieces_per_bale?: string;
  is_active?: boolean;
}

