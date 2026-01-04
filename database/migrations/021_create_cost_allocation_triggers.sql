-- Migration: Create Cost Allocation Triggers
-- 
-- Requirements:
-- - Trigger on Bale Creation/Update to allocate costs
-- - Trigger on Shipment Cost Update to recalculate allocations

-- ============================================================================
-- STEP 1: Trigger on Bale Creation/Update
-- ============================================================================

CREATE OR REPLACE FUNCTION public.trigger_allocate_costs_on_bale_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  -- If bale has a shipment_id, recalculate cost allocation for that shipment
  IF COALESCE(NEW.shipment_id, OLD.shipment_id) IS NOT NULL THEN
    PERFORM public.allocate_shipment_costs_to_bales(COALESCE(NEW.shipment_id, OLD.shipment_id));
  END IF;
  
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trigger_allocate_costs_on_bale_insert
  AFTER INSERT ON public.bales
  FOR EACH ROW
  WHEN (NEW.shipment_id IS NOT NULL AND NEW.bale_weight_kg IS NOT NULL)
  EXECUTE FUNCTION public.trigger_allocate_costs_on_bale_change();

CREATE TRIGGER trigger_allocate_costs_on_bale_update
  AFTER UPDATE OF bale_weight_kg, shipment_id ON public.bales
  FOR EACH ROW
  WHEN (
    (NEW.shipment_id IS NOT NULL AND NEW.bale_weight_kg IS NOT NULL) OR
    (OLD.shipment_id IS NOT NULL AND OLD.bale_weight_kg IS NOT NULL)
  )
  EXECUTE FUNCTION public.trigger_allocate_costs_on_bale_change();

-- ============================================================================
-- STEP 2: Trigger on Shipment Cost Update
-- ============================================================================

CREATE OR REPLACE FUNCTION public.trigger_allocate_costs_on_shipment_cost_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  -- Recalculate cost allocation for all bales in this shipment
  IF NEW.id IS NOT NULL THEN
    PERFORM public.allocate_shipment_costs_to_bales(NEW.id);
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_allocate_costs_on_shipment_cost_update
  AFTER UPDATE OF 
    freight_cost_amount, 
    freight_cost_currency,
    duty_cost_amount,
    duty_cost_currency,
    clearing_cost_amount,
    clearing_cost_currency,
    port_fees_amount,
    port_fees_currency,
    local_transport_cost_amount,
    local_transport_cost_currency
  ON public.shipments
  FOR EACH ROW
  WHEN (
    OLD.freight_cost_amount IS DISTINCT FROM NEW.freight_cost_amount OR
    OLD.freight_cost_currency IS DISTINCT FROM NEW.freight_cost_currency OR
    OLD.duty_cost_amount IS DISTINCT FROM NEW.duty_cost_amount OR
    OLD.duty_cost_currency IS DISTINCT FROM NEW.duty_cost_currency OR
    OLD.clearing_cost_amount IS DISTINCT FROM NEW.clearing_cost_amount OR
    OLD.clearing_cost_currency IS DISTINCT FROM NEW.clearing_cost_currency OR
    OLD.port_fees_amount IS DISTINCT FROM NEW.port_fees_amount OR
    OLD.port_fees_currency IS DISTINCT FROM NEW.port_fees_currency OR
    OLD.local_transport_cost_amount IS DISTINCT FROM NEW.local_transport_cost_amount OR
    OLD.local_transport_cost_currency IS DISTINCT FROM NEW.local_transport_cost_currency
  )
  EXECUTE FUNCTION public.trigger_allocate_costs_on_shipment_cost_change();

