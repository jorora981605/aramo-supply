-- ARAMO · Avisos al teléfono · APAGAR TODO
-- Pegá este archivo en Supabase → SQL Editor → Run. Deja de mandar avisos y borra los teléfonos guardados.
-- No toca ningún pedido. Para volver a prender: correr de nuevo supabase-avisos.sql.
drop trigger if exists aramo_avisos_disparar on public.encargos;
delete from public.aramo_avisos_pedido;
-- Si además querés borrar por completo lo de los avisos (no hace falta para apagar):
-- drop table if exists public.aramo_avisos_pedido;
-- drop table if exists public.aramo_avisos_config;
