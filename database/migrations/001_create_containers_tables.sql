-- Create containers table
CREATE TABLE IF NOT EXISTS public.containers (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  container_code text NOT NULL UNIQUE,
  supplier_id uuid,
  warehouse_id uuid,
  eta date,
  arrival_date date,
  status text NOT NULL DEFAULT 'planned' CHECK (status = ANY (ARRAY['planned'::text, 'in_transit'::text, 'receiving'::text, 'received'::text, 'closed'::text])),
  freight_cost_amount numeric,
  freight_cost_currency text CHECK (freight_cost_currency = ANY (ARRAY['USD'::text, 'KES'::text, 'CNY'::text])),
  duty_cost_amount numeric,
  duty_cost_currency text CHECK (duty_cost_currency = ANY (ARRAY['USD'::text, 'KES'::text, 'CNY'::text])),
  clearing_cost_amount numeric,
  clearing_cost_currency text CHECK (clearing_cost_currency = ANY (ARRAY['USD'::text, 'KES'::text, 'CNY'::text])),
  local_transport_cost_amount numeric,
  local_transport_cost_currency text CHECK (local_transport_cost_currency = ANY (ARRAY['USD'::text, 'KES'::text, 'CNY'::text])),
  fx_rate_id uuid,
  total_landed_cost_reporting numeric,
  is_test boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_by uuid,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT containers_pkey PRIMARY KEY (id),
  CONSTRAINT containers_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES public.companies(id),
  CONSTRAINT containers_warehouse_id_fkey FOREIGN KEY (warehouse_id) REFERENCES public.warehouses(id),
  CONSTRAINT containers_fx_rate_id_fkey FOREIGN KEY (fx_rate_id) REFERENCES public.daily_fx_rates(id),
  CONSTRAINT containers_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id),
  CONSTRAINT containers_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id)
);

-- Create container_sku_lots table
CREATE TABLE IF NOT EXISTS public.container_sku_lots (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  container_id uuid NOT NULL,
  sku_id uuid NOT NULL,
  grade text CHECK (grade = ANY (ARRAY['standard'::text, 'premium'::text, 'extra_premium'::text, 'super_premium'::text, 'grade_one'::text, 'grade_b'::text, 'creme'::text, 'mixed'::text, 'new'::text])),
  planned_bale_count integer NOT NULL DEFAULT 0,
  planned_unit_price_amount numeric,
  planned_unit_price_currency text CHECK (planned_unit_price_currency = ANY (ARRAY['USD'::text, 'KES'::text, 'CNY'::text])),
  actual_bale_count integer NOT NULL DEFAULT 0,
  notes text,
  is_test boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_by uuid,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT container_sku_lots_pkey PRIMARY KEY (id),
  CONSTRAINT container_sku_lots_container_id_fkey FOREIGN KEY (container_id) REFERENCES public.containers(id) ON DELETE CASCADE,
  CONSTRAINT container_sku_lots_sku_id_fkey FOREIGN KEY (sku_id) REFERENCES public.skus(id),
  CONSTRAINT container_sku_lots_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id),
  CONSTRAINT container_sku_lots_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id)
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_containers_container_code ON public.containers(container_code);
CREATE INDEX IF NOT EXISTS idx_containers_status ON public.containers(status);
CREATE INDEX IF NOT EXISTS idx_containers_is_test ON public.containers(is_test);
CREATE INDEX IF NOT EXISTS idx_container_sku_lots_container_id ON public.container_sku_lots(container_id);
CREATE INDEX IF NOT EXISTS idx_container_sku_lots_sku_id ON public.container_sku_lots(sku_id);
CREATE INDEX IF NOT EXISTS idx_container_sku_lots_is_test ON public.container_sku_lots(is_test);

-- Update bales table to reference containers if it doesn't already
-- Check if container_id column exists, if not add it
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'bales' 
    AND column_name = 'container_id'
  ) THEN
    ALTER TABLE public.bales ADD COLUMN container_id uuid REFERENCES public.containers(id);
    CREATE INDEX IF NOT EXISTS idx_bales_container_id ON public.bales(container_id);
  END IF;
END $$;

-- Add lot_id to bales if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'bales' 
    AND column_name = 'lot_id'
  ) THEN
    ALTER TABLE public.bales ADD COLUMN lot_id uuid REFERENCES public.container_sku_lots(id);
    CREATE INDEX IF NOT EXISTS idx_bales_lot_id ON public.bales(lot_id);
  END IF;
END $$;

