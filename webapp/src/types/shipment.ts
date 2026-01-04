import { Bale } from './bale';
import { SKU } from './sku';
import { DealLine } from './deal';

export type ShipmentDirection = 'inbound' | 'outbound';
export type ShipmentStatus = 'planned' | 'in_transit' | 'receiving' | 'received' | 'closed' | 'delivered' | 'cancelled';

export interface Shipment {
  id: string;
  shipment_number: string;
  display_number?: string;
  deal_id?: string | null;
  sales_order_id?: string | null;
  company_id: string;
  warehouse_id?: string | null;
  direction: ShipmentDirection;
  status: ShipmentStatus;
  planned_ship_date?: string | null;
  actual_ship_date?: string | null;
  arrival_date?: string | null;
  reference_code?: string | null;
  notes?: string | null;
  freight_cost_amount?: number | null;
  freight_cost_currency?: string | null;
  duty_cost_amount?: number | null;
  duty_cost_currency?: string | null;
  clearing_cost_amount?: number | null;
  clearing_cost_currency?: string | null;
  port_fees_amount?: number | null;
  port_fees_currency?: string | null;
  local_transport_cost_amount?: number | null;
  local_transport_cost_currency?: string | null;
  shipping_address?: string | null;
  shipping_city?: string | null;
  shipping_country?: string | null;
  shipping_postal_code?: string | null;
  is_test: boolean;
  created_by?: string | null;
  created_at: string;
  updated_by?: string | null;
  updated_at: string;
  //Joined data
  companies?: {
    name: string;
  } | null;
  warehouses?: {
    code: string;
    name: string;
  } | null;
  deals?: {
    deal_number: string;
    title: string;
  } | null;
  shipment_lines?: ShipmentLine[];
}

export interface ShipmentLine {
  id: string;
  shipment_id: string;
  deal_line_id?: string | null;
  sku_id: string;
  bale_id?: string | null;
  quantity: number;
  planned_quantity: number;
  received_count: number;
  is_test: boolean;
  created_by?: string | null;
  created_at: string;
  updated_by?: string | null;
  updated_at: string;
  //Joined data
  skus?: SKU | null;
  bales?: Bale | null;
  deal_lines?: DealLine | null;
}

export interface CreateShipmentRequest {
  deal_id?: string;
  company_id: string;
  warehouse_id?: string;
  direction: ShipmentDirection;
  status?: ShipmentStatus;
  planned_ship_date?: string;
  actual_ship_date?: string;
  arrival_date?: string;
  reference_code?: string;
  notes?: string;
}

export interface UpdateShipmentRequest extends Partial<CreateShipmentRequest> {}

export interface CreateShipmentLineRequest {
  deal_line_id?: string;
  sku_id: string;
  bale_id?: string;
  quantity: number;
}

export interface UpdateShipmentLineRequest extends Partial<CreateShipmentLineRequest> {}

export const SHIPMENT_DIRECTIONS: { value: ShipmentDirection; label: string }[] = [
  { value: 'inbound', label: 'Inbound' },
  { value: 'outbound', label: 'Outbound' },
];

export const SHIPMENT_STATUSES: { value: ShipmentStatus; label: string }[] = [
  { value: 'planned', label: 'Planned' },
  { value: 'in_transit', label: 'In Transit' },
  { value: 'receiving', label: 'Receiving' },
  { value: 'received', label: 'Received' },
  { value: 'closed', label: 'Closed' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];

