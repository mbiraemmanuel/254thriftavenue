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

export const SKU_CATEGORIES: { value: SKUCategory; label: string }[] = [
  { value: 'kids_wear', label: 'Kids Wear' },
  { value: 'ladies_wear', label: 'Ladies Wear' },
  { value: 'mens_wear', label: 'Mens Wear' },
  { value: 'home_living', label: 'Home & Living' },
  { value: 'bags_accessories', label: 'Bags & Accessories' },
  { value: 'premium_creme', label: 'Premium Creme' },
];

export const SKU_GRADES: { value: SKUGrade; label: string }[] = [
  { value: 'standard', label: 'Standard' },
  { value: 'premium', label: 'Premium' },
  { value: 'extra_premium', label: 'Extra Premium' },
  { value: 'super_premium', label: 'Super Premium' },
  { value: 'grade_one', label: 'Grade One' },
  { value: 'grade_b', label: 'Grade B' },
  { value: 'creme', label: 'Creme' },
  { value: 'mixed', label: 'Mixed' },
  { value: 'new', label: 'New' },
];

