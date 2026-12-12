-- Accesos en vivo: la portada del Hub escucha project_access para renovar el
-- token apenas el admin da o quita una mini-app, sin cerrar sesión.
--
-- INSERT llega filtrado por user_id y pasa por RLS ("Leer propio acceso o
-- admin"). DELETE no se puede filtrar ni pasa por RLS: llega a todos, pero con
-- replica identity por defecto trae solo el id de la fila, nada más.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'project_access'
  ) then
    alter publication supabase_realtime add table public.project_access;
  end if;
end $$;
