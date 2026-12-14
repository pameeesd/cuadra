-- CUADRA · Estadísticas de gastos (pantalla "Estadísticas", vistas Semana / Mes / Año)
-- Aplicar después de 0001_init.sql, desde el editor SQL de Supabase (o con la CLI).
--
-- Igual que el saldo, todo se calcula con SQL exacto: la IA no interviene.
-- Las funciones usan `security invoker`, así que la seguridad a nivel de fila
-- de `movimientos` sigue aplicando; además se filtra por auth.uid().
-- Solo se consideran movimientos de tipo 'gasto'. Montos en pesos chilenos.
--
-- Cómo las usa la app (ejemplo con noviembre de 2026, vista "Mes"):
--   estadisticas_resumen('2026-11-01', '2026-11-30', '2026-10-01', '2026-10-31')
--   gasto_por_categoria('2026-11-01', '2026-11-30')
--   gasto_por_periodo('2026-06-01', '2026-11-30', 'month')   -- barras "Gasto por mes"
-- Vista "Semana": rango lunes–domingo y agrupar por 'day'.
-- Vista "Año":    rango 1 de enero–hoy y agrupar por 'month'.

-- 1. Resumen: total, comparación con el periodo anterior, promedio y mayor gasto
create or replace function public.estadisticas_resumen(
  p_desde           date,
  p_hasta           date,
  p_desde_anterior  date default null,   -- si se omite: periodo previo de igual largo
  p_hasta_anterior  date default null
) returns table (
  total                 bigint,
  total_anterior        bigint,
  variacion_pct         numeric,   -- nulo si el periodo anterior no tuvo gastos
  promedio_diario       bigint,
  mayor_gasto           integer,
  mayor_gasto_comercio  text
)
language sql
stable
security invoker
as $$
  with actual as (
    select monto, comercio
    from public.movimientos
    where user_id = auth.uid()
      and tipo = 'gasto'
      and fecha between p_desde and p_hasta
  ),
  suma as (
    select coalesce(sum(monto), 0)::bigint as total from actual
  ),
  anterior as (
    select coalesce(sum(monto), 0)::bigint as total
    from public.movimientos
    where user_id = auth.uid()
      and tipo = 'gasto'
      and fecha between coalesce(p_desde_anterior, p_desde - (p_hasta - p_desde + 1))
                    and coalesce(p_hasta_anterior, p_desde - 1)
  )
  select
    s.total,
    a.total,
    case when a.total = 0 then null
         else round((s.total - a.total) * 100.0 / a.total, 0) end,
    round(s.total::numeric / (p_hasta - p_desde + 1))::bigint,
    m.monto,
    m.comercio
  from suma s
  cross join anterior a
  left join lateral (
    select monto, comercio from actual order by monto desc limit 1
  ) m on true;
$$;

-- 2. Gasto por categoría, de mayor a menor, con su porcentaje del total
create or replace function public.gasto_por_categoria(
  p_desde date,
  p_hasta date
) returns table (
  categoria   text,
  total       bigint,
  porcentaje  numeric   -- redondeado; la suma puede diferir de 100 en ±1
)
language sql
stable
security invoker
as $$
  select
    coalesce(c.nombre, 'Sin categoría'),
    sum(m.monto)::bigint,
    round(sum(m.monto) * 100.0 / sum(sum(m.monto)) over (), 0)
  from public.movimientos m
  left join public.categorias c on c.id = m.categoria_id
  where m.user_id = auth.uid()
    and m.tipo = 'gasto'
    and m.fecha between p_desde and p_hasta
  group by coalesce(c.nombre, 'Sin categoría')
  order by 2 desc;
$$;

-- 3. Gasto por día o por mes, incluyendo los periodos sin gastos (total 0)
--    p_agrupar: 'day' (vista Semana) o 'month' (vistas Mes y Año)
create or replace function public.gasto_por_periodo(
  p_desde    date,
  p_hasta    date,
  p_agrupar  text default 'day'
) returns table (
  periodo  date,
  total    bigint
)
language sql
stable
security invoker
as $$
  select
    g::date,
    coalesce(sum(m.monto), 0)::bigint
  from generate_series(
         date_trunc(p_agrupar, p_desde::timestamp),
         date_trunc(p_agrupar, p_hasta::timestamp),
         ('1 ' || p_agrupar)::interval
       ) as g
  left join public.movimientos m
    on m.user_id = auth.uid()
   and m.tipo = 'gasto'
   and m.fecha between p_desde and p_hasta
   and date_trunc(p_agrupar, m.fecha::timestamp) = g
  where p_agrupar in ('day', 'month')
  group by g
  order by g;
$$;

-- Solo personas autenticadas pueden llamarlas
revoke execute on function public.estadisticas_resumen(date, date, date, date) from public, anon;
revoke execute on function public.gasto_por_categoria(date, date)              from public, anon;
revoke execute on function public.gasto_por_periodo(date, date, text)          from public, anon;
grant  execute on function public.estadisticas_resumen(date, date, date, date) to authenticated;
grant  execute on function public.gasto_por_categoria(date, date)              to authenticated;
grant  execute on function public.gasto_por_periodo(date, date, text)          to authenticated;
