-- Gym · el modelo entero de la mini-app.
--
-- Tres capas, de la más estable a la más volátil:
--
--   1. CATÁLOGO   gym_ejercicios           los ejercicios del usuario. Es la
--                                          identidad que une "el mismo ejercicio"
--                                          entre semanas y entre días distintos.
--   2. RUTINA     gym_dias + gym_rutina    la semana base: qué toca cada día.
--   3. SESIÓN     gym_sesiones             lo que de verdad pasó UNA fecha.
--                 gym_sesion_ejercicios
--                 gym_series
--
-- La regla que sostiene todo: una fecha sin sesión se pinta con la rutina base.
-- En cuanto el usuario toca algo de ese día (registra una serie, cambia o quita
-- un ejercicio), `gym_iniciar_sesion` copia la rutina de ese día de la semana a
-- una sesión de esa fecha, y desde ahí los cambios son solo de esa fecha. La
-- semana siguiente es otra fecha, sin sesión, y vuelve a salir la base.

-- ── Registro en el Hub ───────────────────────────────────────────────────────
-- `projects` es la fuente de verdad del control de acceso: sin esta fila el
-- admin no puede darle acceso a nadie y la tarjeta nunca aparece en el home.
insert into projects (name, slug, description)
values ('Gym', 'gym', 'Rutina semanal, registro de series y progreso')
on conflict (slug) do nothing;

-- ── 1. Catálogo ──────────────────────────────────────────────────────────────
create table if not exists gym_ejercicios (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  nombre     text not null check (char_length(btrim(nombre)) between 1 and 80),
  -- Grupo muscular, libre. Solo sirve para agrupar en el selector.
  grupo      text check (grupo is null or char_length(grupo) <= 40),
  created_at timestamptz not null default now()
);

-- "Press banca" y "press banca" son el mismo ejercicio: si no, el historial se
-- parte en dos y el progreso arranca de cero por una mayúscula.
create unique index if not exists gym_ejercicios_nombre_unico
  on gym_ejercicios (user_id, lower(btrim(nombre)));

-- ── 2. Rutina base ───────────────────────────────────────────────────────────
create table if not exists gym_dias (
  user_id  uuid not null references auth.users(id) on delete cascade,
  -- ISO: 1 = lunes … 7 = domingo. Igual que `extract(isodow …)`.
  dia      smallint not null check (dia between 1 and 7),
  nombre   text not null default '' check (char_length(nombre) <= 60),
  descanso boolean not null default false,
  primary key (user_id, dia)
);

create table if not exists gym_rutina (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  dia          smallint not null check (dia between 1 and 7),
  -- `restrict`: borrar un ejercicio del catálogo no puede vaciar en silencio la
  -- rutina ni el historial.
  ejercicio_id uuid not null references gym_ejercicios(id) on delete restrict,
  orden        smallint not null default 0,
  -- El objetivo. Lo que se levantó de verdad vive en gym_series.
  series       smallint not null check (series between 1 and 20),
  reps_min     smallint not null check (reps_min between 1 and 100),
  -- NULL = un número fijo ("10"); con valor es un rango ("8–12").
  reps_max     smallint check (reps_max is null or reps_max between 1 and 100),
  created_at   timestamptz not null default now(),
  constraint gym_rutina_rango check (reps_max is null or reps_max >= reps_min)
);

create index if not exists gym_rutina_dia_idx on gym_rutina (user_id, dia, orden);

-- ── 3. Sesiones ──────────────────────────────────────────────────────────────
create table if not exists gym_sesiones (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  -- Fecha LOCAL del usuario, la manda el cliente. El servidor no sabe en qué
  -- huso está, y un entrenamiento de las 23:30 no puede caer al día siguiente.
  fecha      date not null,
  -- Copiado de gym_dias al iniciar: si después renombra el día de la rutina,
  -- las sesiones viejas conservan cómo se llamaban.
  nombre     text not null default '' check (char_length(nombre) <= 60),
  nota       text check (nota is null or char_length(nota) <= 500),
  created_at timestamptz not null default now(),
  -- Una sesión por fecha: es lo que hace idempotente `gym_iniciar_sesion`.
  unique (user_id, fecha)
);

create table if not exists gym_sesion_ejercicios (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  sesion_id      uuid not null references gym_sesiones(id) on delete cascade,
  ejercicio_id   uuid not null references gym_ejercicios(id) on delete restrict,
  orden          smallint not null default 0,
  series         smallint not null check (series between 1 and 20),
  reps_min       smallint not null check (reps_min between 1 and 100),
  reps_max       smallint check (reps_max is null or reps_max between 1 and 100),
  -- De qué fila de la rutina salió, o NULL si se agregó solo para ese día. Sin
  -- FK a propósito: la rutina se reescribe entera al guardarla y la sesión no
  -- debe enterarse. El cliente lo usa para encontrar, recién creada la sesión,
  -- la fila que el usuario tocó cuando todavía estaba viendo la rutina base.
  rutina_item_id uuid,
  created_at     timestamptz not null default now(),
  constraint gym_sesion_ej_rango check (reps_max is null or reps_max >= reps_min)
);

create index if not exists gym_sesion_ej_sesion_idx    on gym_sesion_ejercicios (sesion_id, orden);
create index if not exists gym_sesion_ej_ejercicio_idx on gym_sesion_ejercicios (ejercicio_id);

create table if not exists gym_series (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users(id) on delete cascade,
  sesion_ejercicio_id uuid not null references gym_sesion_ejercicios(id) on delete cascade,
  -- Número de serie dentro del ejercicio. El cliente confirma la fila N y el
  -- unique de abajo vuelve idempotente el doble toque.
  n                   smallint not null check (n between 1 and 30),
  reps                smallint not null check (reps between 0 and 500),
  -- NULL = peso corporal (dominadas, fondos…). 0 sería ambiguo.
  peso                numeric(6,2) check (peso is null or peso >= 0),
  created_at          timestamptz not null default now(),
  unique (sesion_ejercicio_id, n)
);

-- ── RLS ──────────────────────────────────────────────────────────────────────
-- En las tablas hijas no alcanza con `user_id = auth.uid()`: una FK no pasa por
-- RLS, así que sin el `exists` alguien podría colgar filas suyas de la sesión o
-- del ejercicio de otro usuario solo con conocer el id.
alter table gym_ejercicios        enable row level security;
alter table gym_dias              enable row level security;
alter table gym_rutina            enable row level security;
alter table gym_sesiones          enable row level security;
alter table gym_sesion_ejercicios enable row level security;
alter table gym_series            enable row level security;

-- Catálogo, días y sesiones: tablas raíz.
create policy "gym: ver propios ejercicios"        on gym_ejercicios for select using (auth.uid() = user_id);
create policy "gym: crear propios ejercicios"      on gym_ejercicios for insert with check (auth.uid() = user_id);
create policy "gym: actualizar propios ejercicios" on gym_ejercicios for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "gym: borrar propios ejercicios"     on gym_ejercicios for delete using (auth.uid() = user_id);

create policy "gym: ver propios dias"        on gym_dias for select using (auth.uid() = user_id);
create policy "gym: crear propios dias"      on gym_dias for insert with check (auth.uid() = user_id);
create policy "gym: actualizar propios dias" on gym_dias for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "gym: borrar propios dias"     on gym_dias for delete using (auth.uid() = user_id);

create policy "gym: ver propias sesiones"        on gym_sesiones for select using (auth.uid() = user_id);
create policy "gym: crear propias sesiones"      on gym_sesiones for insert with check (auth.uid() = user_id);
create policy "gym: actualizar propias sesiones" on gym_sesiones for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "gym: borrar propias sesiones"     on gym_sesiones for delete using (auth.uid() = user_id);

-- Rutina: el ejercicio tiene que ser del mismo usuario.
create policy "gym: ver propia rutina" on gym_rutina for select using (auth.uid() = user_id);
create policy "gym: crear propia rutina" on gym_rutina for insert with check (
  auth.uid() = user_id
  and exists (select 1 from gym_ejercicios e where e.id = ejercicio_id and e.user_id = auth.uid())
);
create policy "gym: actualizar propia rutina" on gym_rutina for update using (auth.uid() = user_id) with check (
  auth.uid() = user_id
  and exists (select 1 from gym_ejercicios e where e.id = ejercicio_id and e.user_id = auth.uid())
);
create policy "gym: borrar propia rutina" on gym_rutina for delete using (auth.uid() = user_id);

-- Ejercicios de una sesión: sesión y ejercicio del mismo usuario.
create policy "gym: ver propios items" on gym_sesion_ejercicios for select using (auth.uid() = user_id);
create policy "gym: crear propios items" on gym_sesion_ejercicios for insert with check (
  auth.uid() = user_id
  and exists (select 1 from gym_sesiones s where s.id = sesion_id and s.user_id = auth.uid())
  and exists (select 1 from gym_ejercicios e where e.id = ejercicio_id and e.user_id = auth.uid())
);
create policy "gym: actualizar propios items" on gym_sesion_ejercicios for update using (auth.uid() = user_id) with check (
  auth.uid() = user_id
  and exists (select 1 from gym_sesiones s where s.id = sesion_id and s.user_id = auth.uid())
  and exists (select 1 from gym_ejercicios e where e.id = ejercicio_id and e.user_id = auth.uid())
);
create policy "gym: borrar propios items" on gym_sesion_ejercicios for delete using (auth.uid() = user_id);

-- Series: el ejercicio-de-sesión del mismo usuario.
create policy "gym: ver propias series" on gym_series for select using (auth.uid() = user_id);
create policy "gym: crear propias series" on gym_series for insert with check (
  auth.uid() = user_id
  and exists (select 1 from gym_sesion_ejercicios i where i.id = sesion_ejercicio_id and i.user_id = auth.uid())
);
create policy "gym: actualizar propias series" on gym_series for update using (auth.uid() = user_id) with check (
  auth.uid() = user_id
  and exists (select 1 from gym_sesion_ejercicios i where i.id = sesion_ejercicio_id and i.user_id = auth.uid())
);
create policy "gym: borrar propias series" on gym_series for delete using (auth.uid() = user_id);

-- ── Funciones ────────────────────────────────────────────────────────────────
-- Las dos son `security invoker`: corren con los permisos de quien llama, así
-- que RLS sigue filtrando adentro. Existen por atomicidad, no para saltar nada.

-- Crea (o devuelve) la sesión de una fecha, copiando la rutina base de ese día
-- de la semana. Idempotente: dos pestañas, o dos toques seguidos antes de que
-- vuelva la primera respuesta, terminan en la misma sesión.
create or replace function gym_iniciar_sesion(p_fecha date)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_dia smallint := extract(isodow from p_fecha)::smallint;
  v_id  uuid;
begin
  if v_uid is null then
    raise exception 'no autorizado' using errcode = '42501';
  end if;

  select id into v_id from gym_sesiones where user_id = v_uid and fecha = p_fecha;
  if v_id is not null then
    return v_id;
  end if;

  insert into gym_sesiones (user_id, fecha, nombre)
  values (
    v_uid,
    p_fecha,
    coalesce((select d.nombre from gym_dias d where d.user_id = v_uid and d.dia = v_dia), '')
  )
  on conflict (user_id, fecha) do nothing
  returning id into v_id;

  -- Otra llamada ganó la carrera entre el SELECT y el INSERT: el `on conflict`
  -- esperó a que confirme, así que esta lectura ya la ve. Esa llamada es la que
  -- copió la rutina; acá no se copia de nuevo.
  if v_id is null then
    select id into v_id from gym_sesiones where user_id = v_uid and fecha = p_fecha;
    return v_id;
  end if;

  insert into gym_sesion_ejercicios
    (user_id, sesion_id, ejercicio_id, orden, series, reps_min, reps_max, rutina_item_id)
  select v_uid, v_id, r.ejercicio_id, r.orden, r.series, r.reps_min, r.reps_max, r.id
  from gym_rutina r
  where r.user_id = v_uid and r.dia = v_dia
  order by r.orden;

  return v_id;
end;
$$;

-- Reescribe un día entero de la rutina base. Entero y en una transacción: un
-- borrado seguido de un insert desde la API, si el segundo falla, dejaba el día
-- vacío.
create or replace function gym_guardar_dia(
  p_dia      smallint,
  p_nombre   text,
  p_descanso boolean,
  p_items    jsonb
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'no autorizado' using errcode = '42501';
  end if;

  insert into gym_dias (user_id, dia, nombre, descanso)
  values (v_uid, p_dia, coalesce(p_nombre, ''), coalesce(p_descanso, false))
  on conflict (user_id, dia) do update
    set nombre = excluded.nombre, descanso = excluded.descanso;

  delete from gym_rutina where user_id = v_uid and dia = p_dia;

  insert into gym_rutina (user_id, dia, ejercicio_id, orden, series, reps_min, reps_max)
  select
    v_uid,
    p_dia,
    (e->>'ejercicioId')::uuid,
    (t.ord - 1)::smallint,
    (e->>'series')::smallint,
    (e->>'repsMin')::smallint,
    nullif(e->>'repsMax', '')::smallint
  from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) with ordinality as t(e, ord);
end;
$$;

revoke all on function gym_iniciar_sesion(date) from public, anon;
revoke all on function gym_guardar_dia(smallint, text, boolean, jsonb) from public, anon;
grant execute on function gym_iniciar_sesion(date) to authenticated;
grant execute on function gym_guardar_dia(smallint, text, boolean, jsonb) to authenticated;
