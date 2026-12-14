-- Gym · notas por ejercicio y feriados.
--
-- 1. Nota del día en cada ejercicio de la sesión ("me dolió el hombro",
--    "la próxima subir a 85"). Es de esa fecha: la próxima vez que toque el
--    ejercicio, el cliente muestra la última nota en gris.
alter table gym_sesion_ejercicios
  add column if not exists nota text
  check (nota is null or char_length(nota) between 1 and 500);

-- 2. Feriados. Los nacionales de Bolivia se calculan en el cliente (fijos,
--    Carnaval, Viernes Santo y Corpus Christi, con el traslado de domingo a
--    lunes). Acá se guarda solo lo que el usuario cambia sobre ese cálculo:
--    · activo = false → ese feriado calculado NO cuenta como descanso.
--    · activo = true  → un feriado propio (departamental, decretado ese año).
create table if not exists gym_feriados (
  user_id uuid not null references auth.users(id) on delete cascade,
  fecha   date not null,
  nombre  text not null check (char_length(btrim(nombre)) between 1 and 60),
  activo  boolean not null default true,
  primary key (user_id, fecha)
);

alter table gym_feriados enable row level security;

drop policy if exists "gym: ver propios feriados" on gym_feriados;
drop policy if exists "gym: crear propios feriados" on gym_feriados;
drop policy if exists "gym: actualizar propios feriados" on gym_feriados;
drop policy if exists "gym: borrar propios feriados" on gym_feriados;
create policy "gym: ver propios feriados"        on gym_feriados for select using (auth.uid() = user_id);
create policy "gym: crear propios feriados"      on gym_feriados for insert with check (auth.uid() = user_id);
create policy "gym: actualizar propios feriados" on gym_feriados for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "gym: borrar propios feriados"     on gym_feriados for delete using (auth.uid() = user_id);
