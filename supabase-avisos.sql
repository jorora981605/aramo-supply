-- ARAMO · Avisos al teléfono (La Feria) · la parte de la base de datos
--
-- Pegá este archivo COMPLETO en Supabase → SQL Editor → Run. Se puede correr más de una vez sin problema.
-- (No cambia ningún pedido ni ningún dato que ya exista. Para apagarlo todo: supabase-avisos-apagar.sql)
--
-- Qué crea:
--   1. aramo_avisos_pedido: los teléfonos que pidieron avisos de UN pedido. Nadie la puede leer desde la app: solo la
--      función de la nube (con su llave de servicio) y las dos funciones de abajo.
--   2. aramo_avisos_prender / aramo_avisos_apagar: lo que usa el teléfono del cliente. Solo funcionan si el cliente
--      conoce el pedido (el código de retiro y el teléfono que puso al pedir), igual que para ver su pedido.
--   3. Un disparador: cuando un pedido pasa a «alistando», «total listo», «listo», «en camino» o «cancelado por la
--      tienda», le avisa a la función de la nube. Si algo falla ahí, el pedido se guarda igual: nunca lo frena.
--   4. aramo_avisos_config: la dirección de la función y la clave secreta entre la base de datos y la función.
--      La clave se inventa sola la primera vez. Al final de este archivo se muestra para que la copies.

create extension if not exists pg_net;

-- ───────────────────────── Los teléfonos de cada pedido ─────────────────────────
create table if not exists public.aramo_avisos_pedido (
  id uuid primary key default gen_random_uuid(),
  pedido_id text not null references public.encargos(id) on delete cascade,
  endpoint text not null,                 -- la «dirección» de ese teléfono en el servicio de avisos (Google, Apple…)
  sub jsonb not null,                     -- la suscripción completa del navegador (endpoint + llaves para cifrar)
  url text not null,                      -- la página de La Feria de ese teléfono (a dónde abre el aviso)
  creado timestamptz not null default now(),
  unique (pedido_id, endpoint)
);
create index if not exists aramo_avisos_pedido_idx on public.aramo_avisos_pedido(pedido_id);
alter table public.aramo_avisos_pedido enable row level security;
revoke all on table public.aramo_avisos_pedido from anon, authenticated;
-- Sin políticas a propósito: desde la app nadie lee ni escribe esta tabla.

create table if not exists public.aramo_avisos_config (
  clave text primary key,
  valor text not null
);
alter table public.aramo_avisos_config enable row level security;
revoke all on table public.aramo_avisos_config from anon, authenticated;
-- «on conflict do nothing»: al correr de nuevo este archivo NO se cambia la clave secreta.
insert into public.aramo_avisos_config(clave, valor) values
  ('url', 'https://gtzkrdefkcbrjzwoehth.supabase.co/functions/v1/avisos-enviar'),
  ('anon', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd0emtyZGVma2Nicmp6d29laHRoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk5OTUxMzMsImV4cCI6MjA5NTU3MTEzM30.S32-f2m32VR-oAQaeOLi0XjZZqlBlotJFMQxsOuQh48'),
  ('secreto', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (clave) do nothing;

-- ───────────────────────── Lo que usa el teléfono del cliente ─────────────────────────
-- ¿Está instalada esta parte? La app lo pregunta antes de ofrecer los avisos.
create or replace function public.aramo_avisos_listo() returns boolean
language sql stable as $$ select true $$;

-- Quién puede tocar los avisos de un pedido: la cuenta dueña, o quien sabe el código de retiro Y el teléfono del pedido.
create or replace function public.aramo_avisos_permiso(p_id text, p_pin text, p_phone text)
returns public.encargos language plpgsql stable security definer set search_path = public as $$
declare e public.encargos; tel text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
begin
  select * into e from public.encargos where id = p_id and id <> '__tienda__' and coalesce(kind, 'order') = 'order';
  if not found then raise exception 'No autorizado'; end if;
  if (auth.uid() is not null and e.owner_id = auth.uid())
     or (coalesce(p_pin, '') <> '' and e.data->>'pin' = p_pin and tel <> '' and e.data#>>'{cliente,tel}' = tel) then
    return e;
  end if;
  raise exception 'No autorizado';
end $$;
revoke all on function public.aramo_avisos_permiso(text, text, text) from public, anon, authenticated;

create or replace function public.aramo_avisos_prender(p_id text, p_pin text, p_phone text, p_sub jsonb, p_url text)
returns boolean language plpgsql security definer set search_path = public as $$
declare e public.encargos; ep text := p_sub->>'endpoint';
begin
  e := public.aramo_avisos_permiso(p_id, p_pin, p_phone);
  if ep is null or ep !~ '^https://' or length(ep) > 1000
     or coalesce(p_sub#>>'{keys,p256dh}', '') = '' or length(p_sub#>>'{keys,p256dh}') > 200
     or coalesce(p_sub#>>'{keys,auth}', '') = '' or length(p_sub#>>'{keys,auth}') > 100 then
    raise exception 'Suscripción inválida';
  end if;
  if p_url is null or length(p_url) > 300 or p_url !~ '^(https://|http://(localhost|127\.0\.0\.1)(:|/))' then
    raise exception 'Dirección inválida';
  end if;
  -- Un pedido que ya terminó no necesita avisos
  if e.estado in ('entregado', 'cancelado', 'borrado') then return false; end if;
  -- Como mucho 5 teléfonos por pedido: si hay más, se van los más viejos
  delete from public.aramo_avisos_pedido where pedido_id = p_id and endpoint <> ep and id not in (
    select id from public.aramo_avisos_pedido where pedido_id = p_id and endpoint <> ep order by creado desc limit 4);
  insert into public.aramo_avisos_pedido(pedido_id, endpoint, sub, url)
  values (p_id, ep, jsonb_build_object('endpoint', ep, 'keys', jsonb_build_object('p256dh', p_sub#>>'{keys,p256dh}', 'auth', p_sub#>>'{keys,auth}')), p_url)
  on conflict (pedido_id, endpoint) do update set sub = excluded.sub, url = excluded.url, creado = now();
  return true;
end $$;

create or replace function public.aramo_avisos_apagar(p_id text, p_pin text, p_phone text, p_endpoint text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform public.aramo_avisos_permiso(p_id, p_pin, p_phone);
  delete from public.aramo_avisos_pedido where pedido_id = p_id and endpoint = p_endpoint;
  return true;
end $$;

grant execute on function public.aramo_avisos_listo() to anon, authenticated;
grant execute on function public.aramo_avisos_prender(text, text, text, jsonb, text) to anon, authenticated;
grant execute on function public.aramo_avisos_apagar(text, text, text, text) to anon, authenticated;

-- ───────────────────────── Qué cambio merece un aviso ─────────────────────────
-- Devuelve: alistando · total · listo · camino · cancelado, o null si no hay nada que avisar.
-- (Mismo orden y mismas reglas que los avisos que La Feria ya muestra con la app abierta: canasta.js, vigilar().)
create or replace function public.aramo_aviso_evento(v public.encargos, n public.encargos)
returns text language sql immutable as $$
  select case
    when n.estado = 'cancelado' and v.estado is distinct from 'cancelado' and n.data#>>'{rechazo,por}' = 'tienda' then 'cancelado'
    when n.data->>'fase' = 'confirmacion' and coalesce(v.data->>'fase', '') <> 'confirmacion' and n.estado not in ('cancelado', 'entregado') then 'total'
    when n.estado = 'listo' and v.estado is distinct from 'listo' then
      case when jsonb_typeof(n.data#>'{retiro,envio}') = 'object' then 'camino' else 'listo' end
    when v.estado = 'nuevo' and n.estado = 'alistando' then 'alistando'
    else null
  end
$$;

-- ───────────────────────── El disparador ─────────────────────────
create or replace function public.aramo_avisos_disparar() returns trigger
language plpgsql security definer set search_path = public as $$
declare ev text; c_url text; c_secreto text; c_anon text; total text; cab jsonb;
begin
  -- Pase lo que pase aquí, el cambio del pedido NUNCA se frena.
  begin
    if new.id = '__tienda__' or coalesce(new.kind, 'order') <> 'order' then return null; end if;
    ev := public.aramo_aviso_evento(old, new);
    if ev is null then
      -- Pedido terminado sin nada que avisar: ya no hay a quién escribirle
      if new.estado in ('entregado', 'cancelado', 'borrado') then delete from public.aramo_avisos_pedido where pedido_id = new.id; end if;
      return null;
    end if;
    if not exists (select 1 from public.aramo_avisos_pedido where pedido_id = new.id) then return null; end if;
    select valor into c_url from public.aramo_avisos_config where clave = 'url';
    select valor into c_secreto from public.aramo_avisos_config where clave = 'secreto';
    select valor into c_anon from public.aramo_avisos_config where clave = 'anon';
    if coalesce(c_url, '') = '' or coalesce(c_secreto, '') = '' then return null; end if;
    total := new.data#>>'{cotizacion,total}';
    cab := jsonb_build_object('Content-Type', 'application/json', 'x-aramo-secreto', c_secreto);
    if coalesce(c_anon, '') <> '' then cab := cab || jsonb_build_object('apikey', c_anon, 'Authorization', 'Bearer ' || c_anon); end if;
    perform net.http_post(
      url := c_url,
      body := jsonb_build_object('evento', ev, 'pedido', new.id, 'ref', new.data->>'ref', 'sucursal', new.sucursal,
        'total', case when total ~ '^[0-9]+(\.[0-9]+)?$' then total::numeric else null end),
      headers := cab,
      timeout_milliseconds := 10000);
  exception when others then
    raise warning 'avisos: no se pudo avisar del pedido %: %', new.id, sqlerrm;
  end;
  return null;
end $$;
revoke all on function public.aramo_avisos_disparar() from public, anon, authenticated;

drop trigger if exists aramo_avisos_disparar on public.encargos;
create trigger aramo_avisos_disparar after update on public.encargos
  for each row
  when (old.estado is distinct from new.estado or old.data->>'fase' is distinct from new.data->>'fase')
  execute function public.aramo_avisos_disparar();

notify pgrst, 'reload schema';

-- ───────────────────────── Al final: la clave secreta ─────────────────────────
-- Copiá el valor de la columna «secreto» (es largo) y pegalo en Supabase → Edge Functions → Secrets con el nombre AVISOS_SECRETO.
select valor as secreto from public.aramo_avisos_config where clave = 'secreto';
