-- ARAMO · «El proveedor contesta en su enlace»                                   2026-12-13
-- Pegalo UNA vez en Supabase → SQL Editor → Run. Se puede correr las veces que haga falta: no borra nada.
--
-- Qué hace: el proveedor abre su enlace (ver-pedido.html?t=<código>) y puede decir, por cada producto,
-- «No tengo», «Tengo menos» o el «Precio de hoy», más una nota corta. ARAMO lo muestra en Inventario
-- ANTES de salir a comprar. La respuesta SOLO se muestra: nunca cambia sola cantidades ni precios.
--
-- Qué necesita: que ya esté pegado lo del «Leído» (la tabla public.pedido_enlaces y sus tres funciones
-- pedido_enlace_crear / pedido_enlace_ver / pedido_enlace_estado). Esas tres NO se tocan.
-- Si pedido_enlaces no existe, este archivo se detiene con un error claro y no cambia nada.
--
-- Seguridad (igual que el «Leído»):
--   · La tabla sigue con RLS y SIN políticas: nadie la lee ni la escribe directo.
--   · Se entra solo por las tres funciones de abajo (security definer, con search_path fijo).
--   · El proveedor solo puede contestar SU pedido: hace falta el código del enlace (un UUID al azar).
--     No puede crear pedidos nuevos, ni leer otros, ni tocar lo que ARAMO le mandó (columna «datos»).
--   · Tope de tamaño: 20 000 letras por respuesta, 300 renglones, 30 envíos por enlace.

-- 1) Tres columnas nuevas en la tabla del «Leído»
alter table public.pedido_enlaces add column if not exists respuesta     jsonb;
alter table public.pedido_enlaces add column if not exists respondido_at timestamptz;
alter table public.pedido_enlaces add column if not exists respuestas    integer not null default 0;

-- 2) El proveedor manda (o corrige) su respuesta. Cada envío reemplaza al anterior; la hora la pone la nube.
create or replace function public.pedido_enlace_responder(p_codigo text, p_respuesta jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_codigo uuid;
  v_t      timestamptz;
  v_n      integer;
begin
  begin
    v_codigo := p_codigo::uuid;
  exception when others then
    return jsonb_build_object('ok', false, 'motivo', 'codigo');
  end;
  if p_respuesta is null or jsonb_typeof(p_respuesta) <> 'object'
     or char_length(p_respuesta::text) > 20000 then
    return jsonb_build_object('ok', false, 'motivo', 'respuesta');
  end if;
  if p_respuesta ? 'lineas' then
    if jsonb_typeof(p_respuesta -> 'lineas') <> 'array' then
      return jsonb_build_object('ok', false, 'motivo', 'respuesta');
    end if;
    if jsonb_array_length(p_respuesta -> 'lineas') > 300 then
      return jsonb_build_object('ok', false, 'motivo', 'respuesta');
    end if;
  end if;

  update public.pedido_enlaces
     set respuesta     = p_respuesta,
         respondido_at = now(),
         respuestas    = respuestas + 1
   where codigo = v_codigo
     and respuestas < 30
  returning respondido_at, respuestas into v_t, v_n;

  if not found then
    if exists (select 1 from public.pedido_enlaces where codigo = v_codigo) then
      return jsonb_build_object('ok', false, 'motivo', 'tope');
    end if;
    return jsonb_build_object('ok', false, 'motivo', 'codigo');
  end if;
  return jsonb_build_object('ok', true, 't', (extract(epoch from v_t) * 1000)::bigint, 'n', v_n);
end;
$$;

-- 3) La página del proveedor pregunta qué contestó ya (para mostrarle «Respuesta enviada» y dejarle corregir).
--    No cuenta como una apertura nueva. También sirve para saber si este SQL ya está pegado.
create or replace function public.pedido_enlace_respuesta_ver(p_codigo text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_codigo uuid;
  r public.pedido_enlaces%rowtype;
begin
  begin
    v_codigo := p_codigo::uuid;
  exception when others then
    return jsonb_build_object('ok', false);
  end;
  select * into r from public.pedido_enlaces where codigo = v_codigo;
  if not found then
    return jsonb_build_object('ok', false);
  end if;
  return jsonb_build_object(
    'ok', true,
    't', case when r.respondido_at is null then null else (extract(epoch from r.respondido_at) * 1000)::bigint end,
    'n', r.respuestas,
    'r', r.respuesta
  );
end;
$$;

-- 4) ARAMO (la app de la tienda) pregunta qué contestaron los proveedores. Máximo 100 códigos por vez.
--    Solo devuelve los que ya contestaron. Con una lista vacía solo comprueba que esto esté pegado.
create or replace function public.pedido_enlace_respuestas(p_codigos text[])
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_lista uuid[] := '{}';
  c text;
  v_n integer := 0;
  v_out jsonb;
begin
  foreach c in array coalesce(p_codigos, '{}') loop
    v_n := v_n + 1;
    exit when v_n > 100;
    begin
      v_lista := v_lista || c::uuid;
    exception when others then
      null;
    end;
  end loop;
  select coalesce(jsonb_object_agg(
           e.codigo::text,
           jsonb_build_object(
             't', (extract(epoch from e.respondido_at) * 1000)::bigint,
             'n', e.respuestas,
             'r', e.respuesta)
         ), '{}'::jsonb)
    into v_out
    from public.pedido_enlaces e
   where e.codigo = any (v_lista)
     and e.respuesta is not null;
  return v_out;
end;
$$;

revoke all on function public.pedido_enlace_responder(text, jsonb)     from public;
revoke all on function public.pedido_enlace_respuesta_ver(text)        from public;
revoke all on function public.pedido_enlace_respuestas(text[])         from public;
grant execute on function public.pedido_enlace_responder(text, jsonb)  to anon, authenticated;
grant execute on function public.pedido_enlace_respuesta_ver(text)     to anon, authenticated;
grant execute on function public.pedido_enlace_respuestas(text[])      to anon, authenticated;
