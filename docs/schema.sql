-- NOTA: propuesta inicial. La base real del proyecto en Supabase usa las tablas
-- "movimientos" y "categorias" y las vistas "saldo_usuario" y "gasto_mensual_por_categoria"
-- (ver docs/CONECTAR_BASE_DE_DATOS.md).

-- Esquema PostgreSQL (Supabase u otro) equivalente a la base local de la app.
-- Las columnas coinciden con data/local/LocalDatabase.java.

create table if not exists profiles (
    id          uuid primary key references auth.users(id) on delete cascade,
    email       text not null unique,
    consent     boolean not null default false,
    created_at  timestamptz not null default now()
);

create table if not exists movements (
    id               bigserial primary key,
    user_id          uuid not null references profiles(id) on delete cascade,
    type             text not null check (type in ('GASTO', 'INGRESO')),
    merchant         text not null,
    category         text not null,
    amount           bigint not null check (amount > 0),
    date             date not null,
    source           text not null check (source in ('FOTO_IA', 'CORREGIDO', 'MANUAL')),
    ai_fields        int not null default 0,
    corrected_fields int not null default 0,
    duration_ms      bigint not null default -1,
    created_at       timestamptz not null default now()
);
create index if not exists idx_movements_user on movements(user_id, date desc);

create table if not exists metrics_baseline (
    user_id            uuid primary key references profiles(id) on delete cascade,
    manual_median_ms   bigint not null
);

-- Saldo con aritmética convencional: ingresos menos gastos.
create or replace function balance(uid uuid) returns bigint language sql stable as $$
    select coalesce(sum(case when type = 'INGRESO' then amount else -amount end), 0)
    from movements where user_id = uid;
$$;

-- Cada usuario ve y elimina solo sus registros.
alter table profiles enable row level security;
alter table movements enable row level security;
alter table metrics_baseline enable row level security;
create policy "perfil propio" on profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "movimientos propios" on movements for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "linea base propia" on metrics_baseline for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
