-- ============================================================
-- MOLLYTRENDING: Migración al Nuevo Esquema de Ventas
-- Ejecutar en el SQL Editor de Supabase (https://supabase.com)
-- ============================================================

-- ============================================================
-- 0. CORREGIR RLS — Permitir operaciones a usuarios autenticados
-- ============================================================

-- Desactivar RLS temporalmente en ventas y venta_detalles
ALTER TABLE IF EXISTS ventas DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS venta_detalles DISABLE ROW LEVEL SECURITY;

-- Crear políticas permisivas para usuarios autenticados
DROP POLICY IF EXISTS "Allow all for authenticated" ON ventas;
CREATE POLICY "Allow all for authenticated" ON ventas
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all for authenticated" ON venta_detalles;
CREATE POLICY "Allow all for authenticated" ON venta_detalles
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Corregir tipo de vendedor_id y user_id: Supabase Auth usa UUID
-- Se usa DROP+ADD porque ALTER TYPE falla con BIGINT->UUID
ALTER TABLE IF EXISTS ventas DROP COLUMN IF EXISTS vendedor_id;
ALTER TABLE IF EXISTS ventas ADD COLUMN vendedor_id UUID;
ALTER TABLE IF EXISTS ventas DROP COLUMN IF EXISTS user_id;
ALTER TABLE IF EXISTS ventas ADD COLUMN user_id UUID;

-- ============================================================
-- 1. RECREAR venta_detalles con tipos correctos
--    venta_id UUID (ventas.id es UUID)
--    product_id BIGINT (productos.id es BIGINT)
-- ============================================================
DROP TABLE IF EXISTS venta_detalles;

CREATE TABLE venta_detalles (
  id BIGSERIAL PRIMARY KEY,
  venta_id UUID NOT NULL,
  product_id BIGINT REFERENCES productos(id) ON DELETE SET NULL,
  cantidad INTEGER NOT NULL DEFAULT 1,
  talla TEXT,
  color TEXT,
  precio_unitario NUMERIC(10,2) NOT NULL,
  precio_costo NUMERIC(10,2) DEFAULT 0,
  subtotal NUMERIC(10,2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_venta_detalles_venta_id ON venta_detalles(venta_id);

-- ============================================================
-- 2. AGREGAR COLUMNAS A ventas (nuevo esquema POS)
-- ============================================================
ALTER TABLE ventas
  ADD COLUMN IF NOT EXISTS tipo_comprobante TEXT DEFAULT 'BOLETA',
  ADD COLUMN IF NOT EXISTS client_doc TEXT,
  ADD COLUMN IF NOT EXISTS client_name TEXT,
  ADD COLUMN IF NOT EXISTS client_phone TEXT,
  ADD COLUMN IF NOT EXISTS client_address TEXT,
  ADD COLUMN IF NOT EXISTS client_referencia TEXT,
  ADD COLUMN IF NOT EXISTS tipo_entrega TEXT DEFAULT 'PERSONAL',
  ADD COLUMN IF NOT EXISTS entrega_direccion TEXT,
  ADD COLUMN IF NOT EXISTS entrega_notas TEXT,
  ADD COLUMN IF NOT EXISTS agencia_nombre TEXT,
  ADD COLUMN IF NOT EXISTS agencia_oficina TEXT,
  ADD COLUMN IF NOT EXISTS agencia_recibe TEXT,
  ADD COLUMN IF NOT EXISTS agencia_fecha TEXT,
  ADD COLUMN IF NOT EXISTS subtotal NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS discount_percent NUMERIC(5,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(10,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS payment_method TEXT DEFAULT 'CONTADO',
  ADD COLUMN IF NOT EXISTS cash_received NUMERIC(10,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS card_amount NUMERIC(10,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS change_amount NUMERIC(10,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS user_id UUID,
  ADD COLUMN IF NOT EXISTS estado TEXT DEFAULT 'COMPLETADA',
  ADD COLUMN IF NOT EXISTS ganancia_neta_soles NUMERIC(10,2) DEFAULT 0;

-- ============================================================
-- 3. CREAR settings (configuración del sistema)
-- ============================================================
CREATE TABLE IF NOT EXISTS settings (
  id SERIAL PRIMARY KEY,
  business_name TEXT DEFAULT 'MOLLYTRENDING',
  business_ruc TEXT,
  default_tipo_comprobante TEXT DEFAULT 'BOLETA',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO settings (business_name, default_tipo_comprobante)
SELECT 'MOLLYTRENDING', 'BOLETA'
WHERE NOT EXISTS (SELECT 1 FROM settings);

-- ============================================================
-- 4. FUNCIÓN update_stock
-- ============================================================
CREATE OR REPLACE FUNCTION update_stock(
  p_product_id BIGINT,
  p_quantity INTEGER
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE productos
  SET stock = stock + p_quantity
  WHERE id = p_product_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Producto no encontrado: %', p_product_id;
  END IF;
END;
$$;

-- ============================================================
-- 5. CREAR cash_register
-- ============================================================
CREATE TABLE IF NOT EXISTS cash_register (
  id BIGSERIAL PRIMARY KEY,
  monto NUMERIC(10,2) NOT NULL,
  tipo TEXT NOT NULL DEFAULT 'venta',
  metodo_pago TEXT,
  descripcion TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION update_cash_register(
  p_monto NUMERIC,
  p_tipo TEXT,
  p_metodo_pago TEXT,
  p_descripcion TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO cash_register (monto, tipo, metodo_pago, descripcion)
  VALUES (p_monto, p_tipo, p_metodo_pago, p_descripcion);
END;
$$;

-- ============================================================
-- 6. CREAR customer_log
-- ============================================================
CREATE TABLE IF NOT EXISTS customer_log (
  id BIGSERIAL PRIMARY KEY,
  venta_id UUID,
  client_doc TEXT,
  client_name TEXT,
  client_address TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- VERIFICACIÓN FINAL
-- ============================================================
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
AND table_name IN ('settings', 'venta_detalles', 'cash_register', 'customer_log')
ORDER BY table_name;

SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'ventas'
AND column_name IN ('tipo_comprobante', 'payment_method', 'total', 'subtotal', 'estado', 'ganancia_neta_soles')
ORDER BY column_name;

SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'venta_detalles'
ORDER BY ordinal_position;