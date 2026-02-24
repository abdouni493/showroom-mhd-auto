-- Neon-compatible full schema for showroom-management
-- Run this in your Neon project's SQL editor or via psql connected to your Neon database.

-- Enable pgcrypto for gen_random_uuid() and crypt()
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Create a role enum for application profiles
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE user_role AS ENUM ('admin', 'worker', 'driver');
  END IF;
END$$;

-- Suppliers
CREATE TABLE IF NOT EXISTS public.suppliers (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  dob date,
  pob text,
  address text,
  art text,
  nif text,
  rc text,
  nis text,
  mobile text,
  phone2 text,
  id_doc_type text,
  id_doc_number text,
  id_doc_images jsonb DEFAULT '[]'::jsonb,
  photo text,
  created_at timestamptz DEFAULT timezone('utc', now()),
  created_by uuid,
  CONSTRAINT suppliers_pkey PRIMARY KEY (id)
);

-- Purchases
CREATE TABLE IF NOT EXISTS public.purchases (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  supplier_id uuid,
  supplier_name text,
  make text,
  model text,
  plate text,
  year text,
  color text,
  vin text,
  fuel text,
  transmission text,
  seats integer,
  doors integer,
  mileage integer,
  insurance_expiry date,
  tech_control_date date,
  insurance_company text,
  photos text[] DEFAULT '{}'::text[],
  total_cost numeric DEFAULT 0,
  selling_price numeric DEFAULT 0,
  date_added date DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  is_sold boolean DEFAULT false,
  purchase_datetime timestamptz DEFAULT timezone('utc', now()),
  created_by text,
  safety_checklist jsonb DEFAULT '{}'::jsonb,
  equipment_checklist jsonb DEFAULT '{}'::jsonb,
  comfort_checklist jsonb DEFAULT '{}'::jsonb,
  CONSTRAINT purchases_pkey PRIMARY KEY (id),
  CONSTRAINT purchases_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES public.suppliers(id)
);

-- Vehicles
CREATE TABLE IF NOT EXISTS public.vehicles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  supplier_id uuid,
  make text NOT NULL,
  model text NOT NULL,
  plate text,
  year integer,
  color text,
  vin text UNIQUE,
  fuel text CHECK (fuel IN ('essence','diesel')),
  transmission text CHECK (transmission IN ('manuelle','auto')),
  seats integer DEFAULT 5,
  doors integer DEFAULT 5,
  mileage integer DEFAULT 0,
  insurance_expiry date,
  tech_control_date date,
  insurance_company text,
  photos jsonb DEFAULT '[]'::jsonb,
  total_cost numeric NOT NULL,
  selling_price numeric,
  status text DEFAULT 'available' CHECK (status IN ('available','sold','maintenance','reserved')),
  created_at timestamptz DEFAULT timezone('utc', now()),
  CONSTRAINT vehicles_pkey PRIMARY KEY (id),
  CONSTRAINT vehicles_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES public.suppliers(id)
);

-- Inspections
CREATE TABLE IF NOT EXISTS public.inspections (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  type text CHECK (type IN ('checkin','checkout')),
  car_id uuid,
  car_name text,
  vin text,
  date date DEFAULT CURRENT_DATE,
  mileage integer,
  safety_check jsonb,
  equipment_check jsonb,
  comfort_check jsonb,
  note text,
  photos_exterior jsonb DEFAULT '[]'::jsonb,
  photos_interior jsonb DEFAULT '[]'::jsonb,
  partner_name text,
  created_at timestamptz DEFAULT timezone('utc', now()),
  photos jsonb DEFAULT '{"exterior": [], "interior": []}'::jsonb,
  created_by text,
  CONSTRAINT inspections_pkey PRIMARY KEY (id),
  CONSTRAINT inspections_car_id_fkey FOREIGN KEY (car_id) REFERENCES public.purchases(id)
);

-- Clients
CREATE TABLE IF NOT EXISTS public.clients (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  first_name text NOT NULL,
  last_name text NOT NULL,
  dob date,
  pob text,
  gender text CHECK (gender IN ('M','F','Other')),
  address text,
  driver_name text,
  rc text,
  art text,
  nis text,
  nif text,
  email text,
  profession text,
  mobile text,
  phone2 text,
  doc_type text,
  doc_number text,
  issue_date date,
  issue_place text,
  expiry_date date,
  photo text,
  scan text,
  created_at timestamptz DEFAULT timezone('utc', now()),
  CONSTRAINT clients_pkey PRIMARY KEY (id)
);

-- Expenses
CREATE TABLE IF NOT EXISTS public.expenses (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  cost numeric NOT NULL,
  date date DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  created_by text,
  CONSTRAINT expenses_pkey PRIMARY KEY (id)
);

-- Inspection templates
CREATE TABLE IF NOT EXISTS public.inspection_templates (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  template_type text NOT NULL CHECK (template_type IN ('safety','equipment','comfort')),
  item_name text NOT NULL,
  checked boolean DEFAULT true,
  created_at timestamptz DEFAULT timezone('utc', now()),
  created_by text,
  is_active boolean DEFAULT true,
  CONSTRAINT inspection_templates_pkey PRIMARY KEY (id)
);

-- Invoice templates
CREATE TABLE IF NOT EXISTS public.invoice_templates (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  type text CHECK (type IN ('sale','purchase','checkin','checkout')),
  design jsonb NOT NULL,
  is_default boolean DEFAULT false,
  created_at timestamptz DEFAULT timezone('utc', now()),
  CONSTRAINT invoice_templates_pkey PRIMARY KEY (id)
);

-- Workers
CREATE TABLE IF NOT EXISTS public.workers (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  fullname text NOT NULL,
  birthday date,
  telephone text NOT NULL,
  email text,
  address text,
  id_card text,
  type text DEFAULT 'Worker',
  payment_type text DEFAULT 'month',
  amount numeric DEFAULT 0,
  photo text,
  username text UNIQUE,
  password text,
  created_at timestamptz DEFAULT timezone('utc', now()),
  role user_role DEFAULT 'worker',
  CONSTRAINT workers_pkey PRIMARY KEY (id)
);

-- Worker payments
CREATE TABLE IF NOT EXISTS public.worker_payments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  worker_id uuid NOT NULL,
  amount numeric NOT NULL CHECK (amount > 0),
  payment_date timestamptz NOT NULL DEFAULT timezone('utc', now()),
  payment_type text NOT NULL CHECK (payment_type IN ('advance','monthly','daily')),
  description text,
  created_at timestamptz DEFAULT timezone('utc', now()),
  created_by text,
  CONSTRAINT worker_payments_pkey PRIMARY KEY (id),
  CONSTRAINT worker_payments_worker_id_fkey FOREIGN KEY (worker_id) REFERENCES public.workers(id)
);

-- Worker transactions
CREATE TABLE IF NOT EXISTS public.worker_transactions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  worker_id uuid,
  type text NOT NULL,
  amount numeric NOT NULL,
  date date DEFAULT CURRENT_DATE,
  note text,
  created_at timestamptz DEFAULT timezone('utc', now()),
  CONSTRAINT worker_transactions_pkey PRIMARY KEY (id),
  CONSTRAINT worker_transactions_worker_id_fkey FOREIGN KEY (worker_id) REFERENCES public.workers(id)
);

-- Maintenance records
CREATE TABLE IF NOT EXISTS public.maintenance_records (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  vehicle_id uuid,
  type text CHECK (type IN ('vidange','assurance','controle','other')),
  name text NOT NULL,
  cost numeric NOT NULL,
  operation_date date DEFAULT CURRENT_DATE,
  expiry_date date,
  note text,
  created_at timestamptz DEFAULT timezone('utc', now()),
  created_by text,
  CONSTRAINT maintenance_records_pkey PRIMARY KEY (id),
  CONSTRAINT maintenance_records_vehicle_id_fkey FOREIGN KEY (vehicle_id) REFERENCES public.vehicles(id)
);

-- Vehicle expenses
CREATE TABLE IF NOT EXISTS public.vehicle_expenses (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL,
  vehicle_name text NOT NULL,
  vehicle_make text NOT NULL,
  vehicle_model text NOT NULL,
  name text NOT NULL,
  cost numeric NOT NULL,
  date date NOT NULL,
  note text,
  created_at timestamptz DEFAULT timezone('utc', now()),
  created_by text,
  CONSTRAINT vehicle_expenses_pkey PRIMARY KEY (id),
  CONSTRAINT fk_vehicle_expenses_vehicle FOREIGN KEY (vehicle_id) REFERENCES public.purchases(id)
);

-- Profiles (includes email to allow email lookups)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid NOT NULL,
  username text UNIQUE,
  email text UNIQUE,
  full_name text,
  role user_role DEFAULT 'worker',
  avatar_url text,
  updated_at timestamptz DEFAULT timezone('utc', now()),
  CONSTRAINT profiles_pkey PRIMARY KEY (id)
);

-- Receipts
CREATE TABLE IF NOT EXISTS public.receipts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name varchar NOT NULL,
  receipt_date date NOT NULL,
  note text,
  created_by uuid,
  created_at timestamptz DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamptz DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT receipts_pkey PRIMARY KEY (id)
);

-- Sales
CREATE TABLE IF NOT EXISTS public.sales (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  car_id uuid,
  first_name text NOT NULL,
  last_name text NOT NULL,
  dob date,
  gender text DEFAULT 'M',
  pob text,
  address text,
  profession text,
  mobile1 text NOT NULL,
  mobile2 text,
  nif text,
  rc text,
  nis text,
  art text,
  doc_type text,
  doc_number text NOT NULL,
  issue_date date,
  expiry_date date,
  photo text,
  scan text,
  signature text,
  total_price numeric NOT NULL DEFAULT 0,
  amount_paid numeric NOT NULL DEFAULT 0,
  balance numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'completed',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  created_by text,
  CONSTRAINT sales_pkey PRIMARY KEY (id),
  CONSTRAINT sales_car_id_fkey FOREIGN KEY (car_id) REFERENCES public.purchases(id)
);

-- Showroom config
CREATE TABLE IF NOT EXISTS public.showroom_config (
  id bigint NOT NULL DEFAULT 1,
  name text DEFAULT 'AutoLux',
  slogan text DEFAULT 'Excellence Automobile',
  address text DEFAULT '',
  facebook text DEFAULT 'facebook.com/autolux',
  instagram text DEFAULT '@autolux_dz',
  whatsapp text DEFAULT '',
  logo_data text,
  updated_at timestamptz DEFAULT timezone('utc', now()),
  CONSTRAINT showroom_config_pkey PRIMARY KEY (id)
);

-- Store expenses
CREATE TABLE IF NOT EXISTS public.store_expenses (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  cost numeric NOT NULL,
  expense_date date DEFAULT CURRENT_DATE,
  created_at timestamptz DEFAULT timezone('utc', now()),
  CONSTRAINT store_expenses_pkey PRIMARY KEY (id)
);

-- Local application users table (if not using external Auth provider)
CREATE TABLE IF NOT EXISTS public.app_users (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz DEFAULT timezone('utc', now()),
  CONSTRAINT app_users_pkey PRIMARY KEY (id)
);

-- Insert a local admin user and matching profile
WITH ins_user AS (
  INSERT INTO public.app_users (email, password_hash)
  VALUES ('admin@admin.com', crypt('admin123', gen_salt('bf')))
  ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
  RETURNING id, email
)
INSERT INTO public.profiles (id, username, email, full_name, role, updated_at)
SELECT id, 'admin', email, 'Administrator', 'admin', timezone('utc', now())
FROM ins_user
ON CONFLICT (id) DO UPDATE
  SET username = EXCLUDED.username,
      email = EXCLUDED.email,
      full_name = EXCLUDED.full_name,
      role = EXCLUDED.role,
      updated_at = EXCLUDED.updated_at;

-- End of Neon-compatible schema
