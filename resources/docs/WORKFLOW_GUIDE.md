# 254 Thrift Avenue - Complete Workflow Guide

## Overview
This document explains the complete workflow from supplier identification through to final delivery to buyers, showing how different users interact with the system at each stage.

## User Roles
- **Admin/Manager**: Full access, creates companies, deals, containers, manages shipments
- **Warehouse Staff**: Receives goods, scans bales, manages inventory
- **Accountant**: Manages deals, bills, financial tracking
- **Viewer**: Read-only access for reporting

---

## Complete Workflow: Supplier to Buyer Delivery

### PHASE 1: Supplier Setup & Purchase Deal

#### Step 1: Create Supplier Company
**User**: Admin/Manager  
**Menu**: Companies (Master Data section)

1. Navigate to **Companies** page
2. Click **"Add Company"** button
3. Fill in company details:
   - Company Name: "Guangzhou Textile Export Co."
   - **Company Roles**: Enable **Supplier** toggle (and optionally **Vendor**)
   - Contact information (phone, email, WhatsApp)
   - Address, City, Country
   - Default Currency (e.g., USD)
   - Set **Active** toggle to ON
4. Click **"Create"**
5. Optionally add **Contacts** tab to add contact persons for this supplier

**Result**: Supplier company is now in the system and can be selected in deals.

---

#### Step 2: Create Purchase Deal
**User**: Admin/Manager or Accountant  
**Menu**: Deals (Operations section)

1. Navigate to **Deals** page
2. Click **"Add Deal"** button
3. Fill in deal details:
   - **Deal Type**: Select **"Purchase"** (blue badge)
   - **Title**: "Q1 2025 Textile Purchase"
   - **Company**: Select the supplier company created in Step 1
   - **Stage**: Start with "Lead" or "Qualified"
   - **Currency Code**: USD (or supplier's default currency)
   - **Expected Close Date**: Target date for deal completion
   - **Owner**: Assign to yourself or team member
4. Click **"Create"**

**Result**: Purchase deal is created in "Lead" or "Qualified" stage.

---

#### Step 3: Add Deal Lines (Purchase Items)
**User**: Admin/Manager or Accountant  
**Menu**: Deals (continue from Step 2)

1. In the deal detail view, go to **"Deal Lines"** tab
2. Click **"Add Deal Line"**
3. For each item to purchase:
   - **SKU**: Select from existing SKUs (or create new in SKUs page first)
   - **Warehouse**: Select destination warehouse in Kenya
   - **Quantity**: Number of units
   - **Unit Price**: Price per unit
   - **Unit Price Currency**: USD, CNY, or KES
   - **Status**: "Open"
4. Click **"Add"** for each line item
5. System automatically calculates:
   - Line totals in transaction currency
   - Line totals in reporting currency (KES) using FX rates
   - Deal total amount

**Result**: Purchase deal now has line items with quantities and prices.

---

#### Step 4: Progress Deal Through Stages
**User**: Admin/Manager or Accountant  
**Menu**: Deals

1. Update deal **Stage** as negotiations progress:
   - **Lead** → **Qualified** → **Proposal** → **Negotiation** → **Won**
2. When deal is finalized, set stage to **"Won"**
3. Optionally set **Close Date** when deal is confirmed

**Result**: Purchase deal is confirmed and ready for container assembly.

---

### PHASE 2: Container Assembly & Bale Generation

#### Step 5: Create Container
**User**: Admin/Manager or Warehouse Staff  
**Menu**: Containers (Operations section)

1. Navigate to **Containers** page
2. Click **"Add Container"** button
3. Fill in container details:
   - **Container Code**: Unique identifier (e.g., "CNT-2025-001")
   - **Supplier**: Select the supplier company
   - **Warehouse**: Select destination warehouse in Kenya
   - **ETA**: Estimated arrival date
   - **Status**: "Planned"
4. Click **"Create"**

**Result**: Container record is created.

---

#### Step 6: Add Container Lines
**User**: Admin/Manager or Warehouse Staff  
**Menu**: Containers (continue from Step 5)

1. In container detail view, go to **"Container Lines"** tab
2. Click **"Add Container Line"**
3. For each SKU to include:
   - **SKU**: Select SKU (should match deal lines)
   - **Grade**: Select grade (A, B, C, etc.)
   - **Planned Bale Count**: Number of bales for this SKU/grade
   - **Planned Weight**: Total weight in kg
4. Click **"Add"** for each line
5. System automatically generates bales when container is finalized

**Result**: Container has planned lines with bale counts.

---

#### Step 7: Generate Bales & Print Labels
**User**: Admin/Manager or Warehouse Staff  
**Menu**: Containers → Generate Bales, then Bale Labels

1. In container detail view, click **"Generate Bales"** button
2. System creates individual bale records:
   - Each bale gets unique barcode (CODE128 format)
   - Bales linked to container line, SKU, grade
   - Bale status: "Planned"
3. Navigate to **Bale Labels** page
4. Select container or individual bales
5. Click **"Print Labels"** or **"Batch Print"**
6. Labels print with:
   - Barcode (scannable)
   - Container code
   - SKU code and name
   - Grade
   - Bale number

**Result**: Physical bale labels are printed and can be attached to bales before shipping.

---

### PHASE 3: Shipping to Kenya

#### Step 8: Create Logistics Company (if using external logistics)
**User**: Admin/Manager  
**Menu**: Companies

1. Navigate to **Companies** page
2. Click **"Add Company"**
3. Fill in logistics company details:
   - Company Name: "Kenya Shipping Logistics Ltd"
   - **Company Roles**: Enable **Logistics** toggle
   - Contact information
   - Set **Active** toggle to ON
4. Click **"Create"**

**Result**: Logistics company is available for shipment assignments.

---

#### Step 9: Create Inbound Shipment
**User**: Admin/Manager  
**Menu**: Shipments (Operations section)

1. Navigate to **Shipments** page
2. Click **"Add Shipment"** button
3. Fill in shipment details:
   - **Direction**: Select **"Inbound"** (goods coming into warehouse)
   - **Company**: Select supplier company
   - **Deal**: Link to the purchase deal (optional but recommended)
   - **Warehouse**: Select destination warehouse
   - **Logistics Company**: Select logistics company (if using external)
   - **Planned Ship Date**: When goods leave supplier
   - **Status**: "Planned"
   - **Reference Code**: Shipping reference/tracking number
4. Click **"Create"**

**Result**: Inbound shipment record is created.

---

#### Step 10: Add Shipment Lines
**User**: Admin/Manager  
**Menu**: Shipments (continue from Step 9)

1. In shipment detail view, go to **"Shipment Lines"** tab
2. Click **"Add Shipment Line"**
3. For each item being shipped:
   - **Deal Line**: Link to purchase deal line (optional)
   - **SKU**: Select SKU
   - **Bale**: Select specific bale(s) being shipped (if known)
   - **Quantity**: Number of units
4. Click **"Add"** for each line
5. Update shipment status to **"In Transit"** when goods are shipped

**Result**: Shipment has line items tracking what's being shipped.

---

#### Step 11: Track Shipment Progress
**User**: Admin/Manager  
**Menu**: Shipments

1. Update shipment status as goods move:
   - **Planned** → **In Transit** (when shipped)
   - **In Transit** → **Delivered** (when arrived at warehouse)
2. Update dates:
   - **Actual Ship Date**: When goods left supplier
   - **Arrival Date**: When goods arrived at warehouse
3. Add notes for customs clearance, delays, etc.

**Result**: Shipment tracking is up to date.

---

#### Step 12: Create Bills for Customs/Duties (if needed)
**User**: Admin/Manager or Accountant  
**Menu**: Bills (Operations section)

1. Navigate to **Bills** page
2. Click **"Add Bill"** button
3. Fill in bill details:
   - **Company**: Select customs authority or logistics company
   - **Shipment**: Link to the inbound shipment
   - **Issue Date**: Date of bill
   - **Due Date**: Payment due date
   - **Amount**: Customs/duty amount
   - **Currency**: KES or USD
   - **Status**: "Open" or "Draft"
4. Click **"Create"**
5. Update status to **"Paid"** when payment is made

**Result**: Customs/duty bills are tracked in the system.

---

### PHASE 4: Warehouse Receiving

#### Step 13: Receive Goods at Warehouse
**User**: Warehouse Staff  
**Menu**: Receiving (Operations section)

1. Navigate to **Receiving** page
2. System shows containers with pending receiving
3. Select the container to receive
4. System displays:
   - Container details
   - Planned bale counts by SKU/grade
   - Progress bars showing received vs. planned
5. Use barcode scanner or manual entry:
   - Scan bale label barcode
   - System matches bale to container line
   - Updates bale status to "Received"
   - Records receiving date and warehouse location
6. Continue scanning until all bales are received
7. System automatically:
   - Updates bale statuses
   - Updates container receiving status
   - Updates inventory counts

**Result**: All bales are received and inventory is updated.

---

#### Step 14: Verify Inventory
**User**: Warehouse Staff, Admin/Manager, or Accountant  
**Menu**: Inventory (Views section)

1. Navigate to **Inventory** page
2. View received bales:
   - Filter by warehouse, SKU, grade, status
   - See bale details: container, receiving date, location
   - Search by barcode or container code
3. Verify all received bales appear correctly
4. Check inventory levels by SKU

**Result**: Inventory is verified and accurate.

---

### PHASE 5: Buyer Setup & Sale

#### Step 15: Create Buyer Company
**User**: Admin/Manager  
**Menu**: Companies

1. Navigate to **Companies** page
2. Click **"Add Company"** button
3. Fill in buyer company details:
   - Company Name: "Nairobi Retail Distributors"
   - **Company Roles**: Enable **Buyer** toggle
   - Contact information
   - Address, City, Country
   - Default Currency (e.g., KES)
   - Set **Active** toggle to ON
4. Click **"Create"**
5. Add contacts in **Contacts** tab

**Result**: Buyer company is now in the system.

---

#### Step 16: Create Sale Deal
**User**: Admin/Manager or Accountant  
**Menu**: Deals

1. Navigate to **Deals** page
2. Click **"Add Deal"** button
3. Fill in deal details:
   - **Deal Type**: Select **"Sale"** (green badge)
   - **Title**: "Q1 2025 Retail Distribution"
   - **Company**: Select the buyer company
   - **Stage**: Start with "Lead"
   - **Currency Code**: KES (or buyer's default)
   - **Expected Close Date**: Target date
   - **Owner**: Assign sales person
4. Click **"Create"**

**Result**: Sale deal is created.

---

#### Step 17: Add Sale Deal Lines
**User**: Admin/Manager or Accountant  
**Menu**: Deals (continue from Step 16)

1. In deal detail view, go to **"Deal Lines"** tab
2. Click **"Add Deal Line"**
3. For each item to sell:
   - **SKU**: Select SKU from available inventory
   - **Warehouse**: Select warehouse where goods are located
   - **Quantity**: Number of units to sell
   - **Unit Price**: Selling price per unit
   - **Unit Price Currency**: KES
   - **Status**: "Open"
4. System shows available inventory for selected SKU/warehouse
5. Click **"Add"** for each line
6. System calculates totals with FX conversion

**Result**: Sale deal has line items with quantities and prices.

---

#### Step 18: Progress Sale Deal
**User**: Admin/Manager or Accountant  
**Menu**: Deals

1. Update deal **Stage**:
   - **Lead** → **Qualified** → **Proposal** → **Negotiation** → **Won**
2. When deal is confirmed, set stage to **"Won"**
3. Set **Close Date**

**Result**: Sale deal is confirmed and ready for order processing.

---

### PHASE 6: Sales Order & Fulfillment

#### Step 19: Create Sales Order
**User**: Admin/Manager, Warehouse Staff, or Accountant  
**Menu**: Sales (Operations section)

1. Navigate to **Sales** page
2. Click **"Add Sales Order"** button
3. Fill in order details:
   - **Deal**: Link to the sale deal (won deal)
   - **Buyer Company**: Select buyer company
   - **Status**: "Draft"
4. System automatically pulls in deal lines
5. Review and adjust quantities if needed
6. Click **"Finalize Order"** when ready

**Result**: Sales order is created and finalized.

---

#### Step 20: Scan Bales for Fulfillment
**User**: Warehouse Staff  
**Menu**: Sales (continue from Step 19)

1. In sales order detail view, go to fulfillment section
2. For each order line:
   - Use barcode scanner to scan bales
   - System matches bale to order line
   - Validates bale is available and matches SKU/grade
   - Updates bale status to "Reserved" or "Allocated"
3. Continue until all order lines are fulfilled
4. Click **"Complete Fulfillment"**

**Result**: Specific bales are allocated to the sales order.

---

#### Step 21: Generate Invoice/Bill
**User**: Admin/Manager or Accountant  
**Menu**: Bills

1. Navigate to **Bills** page
2. Click **"Add Bill"** button
3. Fill in bill details:
   - **Company**: Select buyer company
   - **Shipment**: Will link after shipment is created (optional)
   - **Issue Date**: Invoice date
   - **Due Date**: Payment due date
   - **Amount**: Total sale amount
   - **Currency**: KES (or deal currency)
   - **Status**: "Draft" or "Open"
4. System can auto-calculate from sales order
5. Click **"Create"**
6. Update status to **"Open"** when invoice is sent
7. Update to **"Paid"** when payment is received

**Result**: Invoice is created and tracked.

---

### PHASE 7: Outbound Shipping & Delivery

#### Step 22: Create Outbound Shipment
**User**: Admin/Manager  
**Menu**: Shipments

1. Navigate to **Shipments** page
2. Click **"Add Shipment"** button
3. Fill in shipment details:
   - **Direction**: Select **"Outbound"** (goods leaving warehouse)
   - **Company**: Select buyer company
   - **Deal**: Link to the sale deal
   - **Warehouse**: Select source warehouse
   - **Logistics Company**: Select logistics company (if using external)
   - **Planned Ship Date**: When goods will leave warehouse
   - **Status**: "Planned"
   - **Reference Code**: Shipping reference
4. Click **"Create"**

**Result**: Outbound shipment record is created.

---

#### Step 23: Add Outbound Shipment Lines
**User**: Admin/Manager  
**Menu**: Shipments (continue from Step 22)

1. In shipment detail view, go to **"Shipment Lines"** tab
2. Click **"Add Shipment Line"**
3. For each item being shipped:
   - **Deal Line**: Link to sale deal line
   - **SKU**: Select SKU
   - **Bale**: Select specific bale(s) being shipped (from sales order fulfillment)
   - **Quantity**: Number of units
4. Click **"Add"** for each line
5. Update shipment status to **"In Transit"** when goods are shipped

**Result**: Shipment has line items tracking what's being delivered.

---

#### Step 24: Track Outbound Shipment
**User**: Admin/Manager  
**Menu**: Shipments

1. Update shipment status:
   - **Planned** → **In Transit** (when shipped)
   - **In Transit** → **Delivered** (when buyer receives)
2. Update dates:
   - **Actual Ship Date**: When goods left warehouse
   - **Arrival Date**: When buyer received goods
3. Add delivery notes

**Result**: Outbound shipment is tracked to completion.

---

#### Step 25: Update Bale Status
**User**: System automatically or Admin/Manager  
**Menu**: Inventory

1. When bales are shipped, system updates:
   - Bale status to "Shipped" or "Delivered"
   - Inventory counts decrease
2. View in **Inventory** page to verify

**Result**: Inventory reflects shipped goods.

---

#### Step 26: Update Bill Status
**User**: Accountant  
**Menu**: Bills

1. Navigate to **Bills** page
2. Find the invoice for the sale
3. Update status:
   - **Open** → **Partial** (if partial payment)
   - **Partial** → **Paid** (when fully paid)
   - Or **Open** → **Paid** (if paid in full)
4. Record payment date in notes

**Result**: Payment tracking is complete.

---

## Key Points & Best Practices

### Company Roles Usage
- **Supplier**: Companies that sell goods to you (used in purchase deals, inbound shipments)
- **Buyer**: Companies that buy goods from you (used in sale deals, outbound shipments)
- **Logistics**: Companies that handle shipping (used in shipments for both directions)
- **Vendor**: Alternative term for supplier (can be used interchangeably)
- **Internal**: For internal company divisions or departments

### Deal Types
- **Purchase**: Goods you're buying from suppliers (blue badge)
- **Sale**: Goods you're selling to buyers (green badge)

### Shipment Directions
- **Inbound**: Goods coming into your warehouse (from suppliers)
- **Outbound**: Goods leaving your warehouse (to buyers)

### Workflow Tips
1. **Always create companies first** before creating deals
2. **Link deals to shipments** for better tracking
3. **Use barcode scanning** for accurate receiving and fulfillment
4. **Update FX rates regularly** for accurate currency conversions
5. **Track bills** for both purchases (payables) and sales (receivables)
6. **Use test mode** for training and testing workflows

### Data Flow Summary
```
Supplier Company → Purchase Deal → Container → Bales → Inbound Shipment
  → Receiving → Inventory → Sale Deal → Sales Order → Outbound Shipment
  → Delivery → Bill (Invoice) → Payment
```

---

## Role-Specific Workflows

### Admin/Manager Daily Tasks
1. Create/update companies (suppliers, buyers, logistics)
2. Create and manage deals (purchases and sales)
3. Create containers and generate bales
4. Create and track shipments
5. Review inventory levels
6. Generate reports
7. Manage bills and payments

### Warehouse Staff Daily Tasks
1. Receive inbound shipments (scan bales)
2. View inventory levels
3. Fulfill sales orders (scan bales for allocation)
4. Update shipment statuses
5. Print bale labels as needed

### Accountant Daily Tasks
1. Review deals and update stages
2. Create and manage bills (invoices and payables)
3. Track payments
4. Generate financial reports
5. Monitor FX rates

### Viewer Tasks
1. View dashboard for overview
2. View inventory levels
3. View deals and shipments (read-only)
4. Generate reports

---

## Common Scenarios

### Scenario 1: Quick Sale from Existing Inventory
1. Buyer company already exists
2. Create Sale Deal → Add Deal Lines → Set Stage to "Won"
3. Create Sales Order → Finalize
4. Scan bales for fulfillment
5. Create Outbound Shipment → Add Lines → Ship
6. Create Bill (Invoice) → Track Payment

### Scenario 2: Purchase with Multiple Suppliers
1. Create multiple supplier companies
2. Create separate Purchase Deals for each supplier
3. Create separate Containers for each supplier
4. Create separate Inbound Shipments for each
5. Receive all at same warehouse
6. Inventory consolidates by SKU/grade

### Scenario 3: Company is Both Supplier and Buyer
1. Create company with both **Supplier** and **Buyer** toggles enabled
2. Use in Purchase Deals (as supplier)
3. Use in Sale Deals (as buyer)
4. Same company appears in both contexts

---

## System Features Supporting Workflow

### Barcode Scanning
- Used in Receiving page to scan bale labels
- Used in Sales page to scan bales for fulfillment
- CODE128 format for compatibility with standard scanners

### FX Rate Management
- Automatic daily fetching from ExchangeRate API
- Manual fetch available in FX Rates settings page
- Applied automatically to deals with currency conversion

### Test Mode Isolation
- Users with `test_mode_enabled: true` only see test data
- Test data marked with `is_test: true` flag
- Allows safe training and testing without affecting live data

### Audit Trail
- All records track `created_by`, `created_at`, `updated_by`, `updated_at`
- Full history of who created/modified records and when

---

This workflow guide covers the complete process from supplier identification through to final delivery. Each step builds on the previous one, creating a comprehensive tracking system for the entire supply chain.

