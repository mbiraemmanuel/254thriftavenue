# Workflow Validation Document

## Overview
This document validates the current database schema and application workflows against the proposed business process requirements.

---

## 1. PURCHASE WORKFLOW

### Proposed Workflow:
```
Deal (Purchase) → Won → Auto-create Shipment → Physical Receipt (scan) → Create Bale → Inventory
```

### Current Schema Analysis:

#### ✅ **Deals Table** (`deals`)
- **Status**: ✅ Implemented
- **Fields**: `deal_type` (purchase/sale), `stage` (lead, qualified, proposal, negotiation, won, lost)
- **Issues**:
  - ❌ **Missing**: Deal stages don't match proposed stages
    - **Current**: `lead`, `qualified`, `proposal`, `negotiation`, `won`, `lost`
    - **Proposed**: `Planned`, `Negotiation`, `Won`, `Lost` (for Purchase)
  - ❌ **Missing**: Deal editability rules based on shipment status
  - ❌ **Missing**: `deal_id` link in `sales_orders` table (for sales deals)

#### ✅ **Deal Lines Table** (`deal_lines`)
- **Status**: ✅ Implemented
- **Fields**: `deal_id`, `sku_id`, `quantity`, `unit_price_amount`, `unit_price_currency`
- **Issues**:
  - ❌ **Missing**: `planned_bale_weight_kg` field (default from SKU, editable)
  - ❌ **Missing**: Auto-update shipment line when deal line is modified
  - ❌ **Missing**: Prevent deletion if bales received for that line

#### ✅ **Shipments Table** (`shipments`)
- **Status**: ✅ Implemented
- **Fields**: `deal_id`, `direction` (inbound/outbound), `status`, `company_id`, `warehouse_id`
- **Issues**:
  - ❌ **Missing**: Auto-creation when Purchase Deal is "Won"
  - ❌ **Missing**: Status values don't match proposed
    - **Current**: `planned`, `in_transit`, `delivered`, `cancelled`
    - **Proposed**: `planned` → `in_transit` → `receiving` → `received` → `closed`
  - ❌ **Missing**: Cost fields for allocation:
    - `freight_cost_amount` (exists in containers, not shipments)
    - `duty_cost_amount` (exists in containers, not shipments)
    - `clearing_cost_amount` (exists in containers, not shipments)
    - `port_fees_amount` (NEW - needs to be added)
    - `local_transport_cost_amount` (exists in containers, not shipments)
  - ❌ **Missing**: `received_count` tracking per shipment line
  - ❌ **Missing**: Auto-transition `receiving` → `received` when all lines have `received_count = planned_quantity`

#### ✅ **Shipment Lines Table** (`shipment_lines`)
- **Status**: ✅ Implemented
- **Fields**: `shipment_id`, `deal_line_id`, `sku_id`, `bale_id`, `quantity`
- **Issues**:
  - ❌ **Missing**: `planned_quantity` field (should come from deal_line.quantity)
  - ❌ **Missing**: `received_count` field (tracks how many bales received)
  - ❌ **Missing**: Auto-creation when deal line is added
  - ❌ **Missing**: Auto-update when deal line is modified (if no bales received)

#### ✅ **Bales Table** (`bales`)
- **Status**: ✅ Partially Implemented
- **Fields**: `sku_id`, `grade`, `warehouse_id`, `status`, `bale_weight_kg`, `container_id`, `lot_id`
- **Issues**:
  - ❌ **Missing**: `deal_line_id` field (link to purchase deal line)
  - ❌ **Missing**: `shipment_id` field (link to inbound shipment)
  - ❌ **Missing**: `shipment_line_id` field (link to specific shipment line)
  - ❌ **Missing**: Auto-cost allocation when:
    - Bale is received
    - Bale weight is updated
    - Shipment costs are updated
  - ❌ **Missing**: `planned_bale_weight_kg` (from deal_line) vs `bale_weight_kg` (actual)

#### ✅ **Bills Table** (`bills`)
- **Status**: ✅ Implemented
- **Fields**: `shipment_id`, `company_id`, `amount`, `currency_code`, `status`
- **Issues**:
  - ❌ **Missing**: Bill line items structure
    - **Proposed**: 
      - Line 1: "Bale Costs" = Sum of (deal_line.quantity × deal_line.unit_price)
      - Line 2: "Taxes"
      - Line 3: "Freight" = shipment.freight_cost_amount
      - Line 4: "Duty" = shipment.duty_cost_amount
      - Line 5: "Clearing" = shipment.clearing_cost_amount
      - Line 6: "Port Fees" = shipment.port_fees_amount
      - Line 7: "Local Transport" = shipment.local_transport_cost_amount
  - ❌ **Missing**: `bill_lines` table or JSONB structure for line items
  - ❌ **Missing**: Auto-generation from Purchase Deal when Won

---

## 2. SALES WORKFLOW

### Proposed Workflow:
```
Deal (Sale) → Won → Auto-create Sales Order → Scan Bales → Finalize → Auto-create Shipment(s) → Deliver
```

### Current Schema Analysis:

#### ✅ **Deals Table** (`deals`)
- **Status**: ✅ Implemented
- **Issues**:
  - ❌ **Missing**: Deal stages don't match proposed stages
    - **Current**: `lead`, `qualified`, `proposal`, `negotiation`, `won`, `lost`
    - **Proposed**: `Planned`, `Proposal`, `Negotiation`, `Won`, `Lost` (for Sale)
  - ❌ **Missing**: `deal_id` field in `sales_orders` table (1-to-1 relationship)

#### ✅ **Sales Orders Table** (`sales_orders`)
- **Status**: ✅ Implemented
- **Fields**: `company_id`, `warehouse_id`, `status` (draft, finalized, cancelled), financial fields
- **Issues**:
  - ❌ **Missing**: `deal_id` field (required 1-to-1 link to Sale Deal)
  - ❌ **Missing**: Auto-creation when Sale Deal is "Won"
  - ❌ **Missing**: Shipping address fields (for shipment creation):
    - `shipping_address`
    - `shipping_city`
    - `shipping_country`
    - etc.

#### ✅ **Sales Order Lines Table** (`sales_order_lines`)
- **Status**: ✅ Implemented
- **Fields**: `sales_order_id`, `bale_id`, `sku_id`, `grade`, pricing fields
- **Issues**:
  - ❌ **Missing**: `deal_line_id` field (link back to sale deal line)
  - ❌ **Missing**: Shipment allocation fields (which shipment this line goes to)

#### ✅ **Shipments Table** (`shipments`)
- **Status**: ✅ Implemented
- **Issues**:
  - ❌ **Missing**: `sales_order_id` field (link to sales order)
  - ❌ **Missing**: Shipping address fields:
    - `shipping_address`
    - `shipping_city`
    - `shipping_country`
  - ❌ **Missing**: Auto-creation when Sales Order is finalized
  - ❌ **Missing**: Multiple shipments per Sales Order (one per shipping address)
  - ❌ **Missing**: Deal line allocation to shipments during order creation

#### ✅ **Invoices Table** (`invoices`)
- **Status**: ✅ Implemented (NEW - Migration 017)
- **Fields**: `sales_order_id` (1-to-1), `deal_id`, `status`, `payment_status`, financial fields
- **Issues**:
  - ✅ **Correct**: 1-to-1 relationship with Sales Order
  - ✅ **Correct**: Links to deal_id for reference
  - ✅ **Correct**: Can reference multiple shipments via `invoice_shipments` junction table
  - ❌ **Missing**: Auto-generation when Sales Order is finalized
  - ❌ **Missing**: Auto-transition `draft` → `sent` when Sales Order is finalized
  - ✅ **Correct**: Payment tracking via `invoice_payments` table

---

## 3. COSTS & ALLOCATION WORKFLOW

### Proposed Workflow:
```
Container/Shipment Costs → Allocated to Bales (by weight) → Used in Sales Profit Calculation
```

### Current Schema Analysis:

#### ❌ **Cost Allocation**
- **Status**: ❌ Not Implemented
- **Issues**:
  - ❌ **Missing**: Cost allocation formula/function
  - ❌ **Missing**: Automatic recalculation triggers:
    - When bale is received
    - When bale weight is updated
    - When shipment costs are updated
  - ❌ **Missing**: `landed_cost_reporting_currency` calculation in bales table
  - ❌ **Missing**: Cost allocation formula:
    ```
    Bale Cost = (Bale Weight / Total Shipment Weight) × Total Shipment Costs
    ```

#### ✅ **Shipment Costs**
- **Status**: ⚠️ Partially Implemented (in containers table, not shipments)
- **Issues**:
  - ❌ **Missing**: Cost fields in `shipments` table:
    - `freight_cost_amount` (exists in containers)
    - `duty_cost_amount` (exists in containers)
    - `clearing_cost_amount` (exists in containers)
    - `port_fees_amount` (NEW - needs to be added)
    - `local_transport_cost_amount` (exists in containers)
  - ❌ **Missing**: Cost currency fields for each cost type

---

## 4. DEAL STAGES & EDITABILITY

### Proposed Rules:
1. **Purchase Deal Stages**: `Planned` (default, editable) → `Negotiation` (editable) → `Won` → `Lost`
2. **Sale Deal Stages**: `Planned` (default, editable) → `Proposal` (editable) → `Negotiation` (editable) → `Won` → `Lost`
3. **Deal Editability**: Can edit until shipment status is `in_transit` or later
4. **Deal Line Editability**:
   - Adding deal line → Auto-adds to shipment
   - Modifying deal line → Updates shipment line (if no bales received)
   - Deleting deal line → Only if no bales received for that line

### Current Implementation:
- ❌ **Missing**: Deal stages don't match proposed stages
- ❌ **Missing**: Editability rules based on shipment status
- ❌ **Missing**: Auto-add/modify shipment lines when deal lines change
- ❌ **Missing**: Prevent deletion if bales received

---

## 5. SHIPMENT STATUS TRANSITIONS

### Proposed Transitions:
- `planned` → `in_transit`: Manual (when shipped by supplier)
- `in_transit` → `receiving`: Manual (when container arrives)
- `receiving` → `received`: Auto (when all shipment lines have `received_count = planned_quantity`)
- `received` → `closed`: Manual (after final checks)

### Current Implementation:
- ❌ **Missing**: Status values don't match (`receiving`, `received`, `closed` missing)
- ❌ **Missing**: Auto-transition logic
- ❌ **Missing**: `received_count` tracking

---

## 6. SALES ORDER & SHIPMENT RELATIONSHIP

### Proposed Rules:
1. **One Sales Order per Deal** (1-to-1)
2. **Multiple Shipments per Sales Order** (one per shipping address)
3. **Deal lines allocated to shipments** during order creation
4. **Single deal line can be split** across multiple shipments/addresses

### Current Implementation:
- ❌ **Missing**: `deal_id` in `sales_orders` table
- ❌ **Missing**: `sales_order_id` in `shipments` table
- ❌ **Missing**: Shipping address fields in shipments
- ❌ **Missing**: Deal line allocation logic

---

## 7. SUMMARY OF GAPS

### Critical Missing Fields:
1. **Deals**: Deal stages need update
2. **Deal Lines**: `planned_bale_weight_kg` field
3. **Bales**: `deal_line_id`, `shipment_id`, `shipment_line_id` fields
4. **Sales Orders**: `deal_id` field (1-to-1)
5. **Shipments**: 
   - Cost fields (freight, duty, clearing, port fees, local transport)
   - `sales_order_id` field
   - Shipping address fields
   - Status values (`receiving`, `received`, `closed`)
6. **Shipment Lines**: `planned_quantity`, `received_count` fields
7. **Bills**: Bill line items structure

### Critical Missing Logic:
1. Auto-create Shipment when Purchase Deal is Won
2. Auto-create Sales Order when Sale Deal is Won
3. Auto-create Shipment(s) when Sales Order is finalized
4. Auto-create Invoice when Sales Order is finalized
5. Auto-create Bill from Purchase Deal
6. Cost allocation to bales (by weight)
7. Deal editability rules based on shipment status
8. Shipment status auto-transitions
9. Deal line → Shipment line synchronization

### Missing Tables/Structures:
1. `bill_lines` table (or JSONB structure in bills)
2. Cost allocation tracking/audit table (optional)

---

## 8. RECOMMENDATIONS

### Priority 1 (Critical for Workflow):
1. Add missing foreign key relationships:
   - `sales_orders.deal_id`
   - `shipments.sales_order_id`
   - `bales.deal_line_id`, `bales.shipment_id`, `bales.shipment_line_id`
2. Add missing fields:
   - `deal_lines.planned_bale_weight_kg`
   - `shipment_lines.planned_quantity`, `shipment_lines.received_count`
   - Shipment cost fields
   - Shipping address fields in shipments
3. Update deal stages to match proposed workflow
4. Update shipment status values

### Priority 2 (Business Logic):
1. Implement auto-creation triggers/functions:
   - Shipment from Purchase Deal
   - Sales Order from Sale Deal
   - Shipment(s) from Sales Order
   - Invoice from Sales Order
   - Bill from Purchase Deal
2. Implement cost allocation formula
3. Implement deal editability rules
4. Implement shipment status auto-transitions

### Priority 3 (Enhancements):
1. Add bill line items structure
2. Add cost allocation audit trail
3. Add shipment progress tracking UI

---

## 9. NEXT STEPS

1. **Review this validation document** and confirm gaps
2. **Prioritize fixes** based on business needs
3. **Create migration plan** for schema changes
4. **Implement backend logic** for auto-creation and transitions
5. **Update frontend** to support new workflow

