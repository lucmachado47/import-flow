-- Import Flow: Initial Schema, RLS Policies, Triggers, and Atomic RPCs
-- Supabase project: import-ledger (sa-east-1)

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Settings (single row per authenticated admin user)
create table public.settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users(id) on delete cascade,
  jpy_to_brl numeric(12,6) not null default 0.036000 check (jpy_to_brl > 0),
  cny_to_brl numeric(12,6) not null default 0.780000 check (cny_to_brl > 0),
  usd_to_brl numeric(12,6) not null default 5.500000 check (usd_to_brl > 0),
  default_commission_brl numeric(12,2) not null default 0.00 check (default_commission_brl >= 0),
  default_delivery_fee_brl numeric(12,2) not null default 30.00 check (default_delivery_fee_brl >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger settings_set_updated_at
  before update on public.settings
  for each row execute function public.set_updated_at();

-- 2. Products / Purchase Batches
create table public.products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  category text,
  origin text not null check (origin in ('BR', 'JP', 'CN')),
  quantity_purchased integer not null check (quantity_purchased > 0),
  quantity_available integer not null check (quantity_available >= 0 and quantity_available <= quantity_purchased),
  purchase_currency text not null check (purchase_currency in ('BRL', 'JPY', 'CNY', 'USD')),
  total_product_value numeric(14,2) not null check (total_product_value >= 0),
  exchange_rate_used numeric(12,6) not null default 1.000000 check (exchange_rate_used > 0),
  intl_shipping_brl numeric(12,2) not null default 0.00 check (intl_shipping_brl >= 0),
  import_tax_brl numeric(12,2) not null default 0.00 check (import_tax_brl >= 0),
  commission_brl numeric(12,2) not null default 0.00 check (commission_brl >= 0),
  unit_base_cost_brl numeric(14,4) generated always as (
    ((total_product_value * exchange_rate_used) + intl_shipping_brl + import_tax_brl + commission_brl) / quantity_purchased
  ) stored,
  suggested_price_brl numeric(12,2) check (suggested_price_brl is null or suggested_price_brl >= 0),
  purchased_at date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_origin_currency_check check (
    (origin = 'BR' and purchase_currency = 'BRL') or
    (origin = 'JP' and purchase_currency in ('JPY', 'BRL')) or
    (origin = 'CN' and purchase_currency in ('USD', 'CNY', 'BRL'))
  ),
  constraint products_br_extra_costs_zero_check check (
    origin <> 'BR' or (intl_shipping_brl = 0 and import_tax_brl = 0 and commission_brl = 0)
  ),
  constraint products_brl_rate_unity_check check (
    purchase_currency <> 'BRL' or exchange_rate_used = 1
  )
);

create index products_user_id_created_at_idx on public.products (user_id, created_at desc);
create index products_user_id_origin_idx on public.products (user_id, origin);

create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- 3. Courier Deliveries
create table public.deliveries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  delivery_date date not null default current_date,
  fee_brl numeric(12,2) not null default 30.00 check (fee_brl >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index deliveries_user_id_date_idx on public.deliveries (user_id, delivery_date desc);

create trigger deliveries_set_updated_at
  before update on public.deliveries
  for each row execute function public.set_updated_at();

-- 4. Sales
create table public.sales (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sale_date date not null default current_date,
  customer_name text,
  total_received_brl numeric(12,2) not null check (total_received_brl >= 0),
  tracking_code text,
  delivery_id uuid references public.deliveries(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index sales_user_id_date_idx on public.sales (user_id, sale_date desc);
create index sales_delivery_id_idx on public.sales (delivery_id);

create trigger sales_set_updated_at
  before update on public.sales
  for each row execute function public.set_updated_at();

-- 5. Sale Items
create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sale_id uuid not null references public.sales(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  unit_base_cost_brl numeric(14,4) not null check (unit_base_cost_brl >= 0),
  created_at timestamptz not null default now(),
  constraint sale_items_sale_product_unique unique (sale_id, product_id)
);

create index sale_items_user_id_idx on public.sale_items (user_id);
create index sale_items_sale_id_idx on public.sale_items (sale_id);
create index sale_items_product_id_idx on public.sale_items (product_id);

-- 6. Row Level Security (strict authenticated owner isolation, zero anon access)
alter table public.settings enable row level security;
alter table public.products enable row level security;
alter table public.deliveries enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;

grant select, insert, update, delete on public.settings to authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select, insert, update, delete on public.deliveries to authenticated;
grant select, insert, update, delete on public.sales to authenticated;
grant select, insert, update, delete on public.sale_items to authenticated;

create policy "settings_select_own" on public.settings
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "settings_insert_own" on public.settings
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "settings_update_own" on public.settings
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "settings_delete_own" on public.settings
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "products_select_own" on public.products
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "products_insert_own" on public.products
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "products_update_own" on public.products
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "products_delete_own" on public.products
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "deliveries_select_own" on public.deliveries
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "deliveries_insert_own" on public.deliveries
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "deliveries_update_own" on public.deliveries
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "deliveries_delete_own" on public.deliveries
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "sales_select_own" on public.sales
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "sales_insert_own" on public.sales
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "sales_update_own" on public.sales
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "sales_delete_own" on public.sales
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "sale_items_select_own" on public.sale_items
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "sale_items_insert_own" on public.sale_items
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "sale_items_update_own" on public.sale_items
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "sale_items_delete_own" on public.sale_items
  for delete to authenticated using ((select auth.uid()) = user_id);

-- 7. Atomic Stock Restoration Trigger & SECURITY INVOKER RPCs
create or replace function public.restore_stock_on_sale_item_delete()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  update public.products
  set quantity_available = least(quantity_purchased, quantity_available + old.quantity)
  where id = old.product_id;

  return old;
end;
$$;

create trigger sale_items_restore_stock_after_delete
  after delete on public.sale_items
  for each row execute function public.restore_stock_on_sale_item_delete();

create or replace function public.create_sale_with_items(
  p_sale_date date,
  p_customer_name text,
  p_total_received_brl numeric,
  p_tracking_code text,
  p_delivery_id uuid,
  p_items jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_sale_id uuid;
  v_item record;
  v_product record;
  v_item_count integer;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'A sale must include at least one item.';
  end if;

  if p_total_received_brl is null or p_total_received_brl < 0 then
    raise exception 'Total received amount must be zero or greater.';
  end if;

  if p_delivery_id is not null then
    perform 1 from public.deliveries where id = p_delivery_id;
    if not found then
      raise exception 'Selected courier delivery was not found.';
    end if;
  end if;

  insert into public.sales (
    sale_date,
    customer_name,
    total_received_brl,
    tracking_code,
    delivery_id
  )
  values (
    coalesce(p_sale_date, current_date),
    nullif(trim(coalesce(p_customer_name, '')), ''),
    p_total_received_brl,
    nullif(trim(coalesce(p_tracking_code, '')), ''),
    p_delivery_id
  )
  returning id into v_sale_id;

  v_item_count := 0;

  for v_item in
    select
      (elem->>'product_id')::uuid as product_id,
      sum((elem->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) as elem
    group by (elem->>'product_id')::uuid
    order by (elem->>'product_id')::uuid
  loop
    if v_item.product_id is null or v_item.quantity is null or v_item.quantity <= 0 then
      raise exception 'Each sale item must have a valid product and positive quantity.';
    end if;

    select id, name, quantity_available, unit_base_cost_brl
      into v_product
    from public.products
    where id = v_item.product_id
    for update;

    if not found then
      raise exception 'Product not found: %', v_item.product_id;
    end if;

    if v_product.quantity_available < v_item.quantity then
      raise exception 'Insufficient stock for "%" (available: %, requested: %).',
        v_product.name, v_product.quantity_available, v_item.quantity;
    end if;

    insert into public.sale_items (
      sale_id,
      product_id,
      quantity,
      unit_base_cost_brl
    )
    values (
      v_sale_id,
      v_product.id,
      v_item.quantity,
      v_product.unit_base_cost_brl
    );

    update public.products
    set quantity_available = quantity_available - v_item.quantity
    where id = v_product.id;

    v_item_count := v_item_count + 1;
  end loop;

  if v_item_count = 0 then
    raise exception 'A sale must include at least one item.';
  end if;

  return v_sale_id;
end;
$$;

create or replace function public.save_delivery_with_sales(
  p_delivery_id uuid,
  p_delivery_date date,
  p_fee_brl numeric,
  p_notes text,
  p_sale_ids uuid[]
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_delivery_id uuid;
  v_sale_ids uuid[];
begin
  if p_fee_brl is null or p_fee_brl < 0 then
    raise exception 'Delivery fee must be zero or greater.';
  end if;

  v_sale_ids := coalesce(p_sale_ids, array[]::uuid[]);

  if p_delivery_id is null then
    insert into public.deliveries (delivery_date, fee_brl, notes)
    values (
      coalesce(p_delivery_date, current_date),
      p_fee_brl,
      nullif(trim(coalesce(p_notes, '')), '')
    )
    returning id into v_delivery_id;
  else
    update public.deliveries
    set
      delivery_date = coalesce(p_delivery_date, delivery_date),
      fee_brl = p_fee_brl,
      notes = nullif(trim(coalesce(p_notes, '')), '')
    where id = p_delivery_id
    returning id into v_delivery_id;

    if v_delivery_id is null then
      raise exception 'Courier delivery not found.';
    end if;

    update public.sales
    set delivery_id = null
    where delivery_id = v_delivery_id
      and not (id = any(v_sale_ids));
  end if;

  if array_length(v_sale_ids, 1) is not null then
    update public.sales
    set delivery_id = v_delivery_id
    where id = any(v_sale_ids);
  end if;

  return v_delivery_id;
end;
$$;

grant execute on function public.create_sale_with_items(date, text, numeric, text, uuid, jsonb) to authenticated;
grant execute on function public.save_delivery_with_sales(uuid, date, numeric, text, uuid[]) to authenticated;