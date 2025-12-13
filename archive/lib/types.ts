//Type definitions for v2 architecture
//Derived from database schema

export type UserRole = "admin" | "manager" | "warehouse_staff" | "accountant" | "viewer";

export type CurrencyCode = "USD" | "KES" | "CNY";

export type CompanyType = "supplier" | "buyer" | "both" | "logistics" | "internal" | "other";

export type DealType = "purchase" | "sale";

export type DealStage = "lead" | "qualified" | "proposal" | "negotiation" | "won" | "lost";

export type DealLineStatus = "open" | "partial" | "fulfilled" | "cancelled";

export type ShipmentDirection = "inbound" | "outbound";

export type ShipmentStatus = "planned" | "in_transit" | "delivered" | "cancelled";

export type BaleStatus = "in_transit" | "in_stock" | "reserved" | "sold" | "damaged" | "lost";

export type MovementType = "in" | "out" | "adjustment";

export type BillStatus = "draft" | "open" | "partial" | "paid" | "cancelled";

export type SKUCategory =
  | "kids_wear"
  | "ladies_wear"
  | "mens_wear"
  | "home_living"
  | "bags_accessories"
  | "premium_creme";

export type Grade =
  | "standard"
  | "premium"
  | "extra_premium"
  | "super_premium"
  | "grade_one"
  | "grade_b"
  | "creme"
  | "mixed"
  | "new";

//API Response types
export type ApiSuccess<T> = {
  ok: true;
  data: T;
};

export type ApiError = {
  ok: false;
  error: string;
  code?: string;
};

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export type PagedResult<T> = {
  ok: true;
  data: T[];
  page: number;
  pageSize: number;
  total: number;
};

