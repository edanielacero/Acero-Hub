-- Vidas de la racha (Gym).
-- Las vidas se ganan entrenando (1 cada 7 días entrenados, hasta 3) y se
-- calculan en el cliente desde las sesiones: acá solo se guarda lo que decide
-- el usuario cuando se le corta la racha, día por día:
--   vida     → gastó una vida en ese día: la racha no se corta.
--   reinicio → eligió empezar de cero: no se le vuelve a ofrecer ese hueco.
create table if not exists gym_racha_marcas (
  user_id    uuid not null references auth.users(id) on delete cascade,
  fecha      date not null,
  tipo       text not null check (tipo in ('vida', 'reinicio')),
  created_at timestamptz not null default now(),
  primary key (user_id, fecha)
);

alter table gym_racha_marcas enable row level security;

drop policy if exists "gym: ver propias marcas de racha" on gym_racha_marcas;
drop policy if exists "gym: crear propias marcas de racha" on gym_racha_marcas;
drop policy if exists "gym: actualizar propias marcas de racha" on gym_racha_marcas;
drop policy if exists "gym: borrar propias marcas de racha" on gym_racha_marcas;
create policy "gym: ver propias marcas de racha"        on gym_racha_marcas for select using (auth.uid() = user_id);
create policy "gym: crear propias marcas de racha"      on gym_racha_marcas for insert with check (auth.uid() = user_id);
create policy "gym: actualizar propias marcas de racha" on gym_racha_marcas for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "gym: borrar propias marcas de racha"     on gym_racha_marcas for delete using (auth.uid() = user_id);
