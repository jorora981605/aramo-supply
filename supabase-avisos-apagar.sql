-- ARAMO · Avisos al teléfono · APAGAR TODO
-- Pegá este archivo en Supabase → SQL Editor → Run.
--   · Deja de mandar avisos (borra el disparador).
--   · Borra los teléfonos guardados.
--   · La Feria deja de ofrecer los avisos (aramo_avisos_listo() pasa a devolver nada; los teléfonos que ya
--     tenían la invitación guardada la dejan de ver en unas horas).
-- No toca ningún pedido ni las llaves. Para volver a prender: correr de nuevo supabase-avisos.sql.
drop trigger if exists aramo_avisos_disparar on public.encargos;
delete from public.aramo_avisos_pedido;
create or replace function public.aramo_avisos_listo() returns text
language sql stable as $$ select null::text $$;
-- Si además querés borrar por completo lo de los avisos (no hace falta para apagar):
-- drop table if exists public.aramo_avisos_pedido;
-- drop table if exists public.aramo_avisos_config;
