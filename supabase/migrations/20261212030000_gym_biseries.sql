-- Gym · biseries y triseries.
--
-- Un ejercicio con `con_anterior = true` se hace SEGUIDO del de arriba, sin
-- descanso entre medio: dos seguidos forman una biserie, tres una triserie. El
-- descanso viene al terminar la ronda completa.
--
-- Una marca por fila y no un id de grupo: así un grupo siempre es contiguo por
-- construcción (no puede haber una biserie partida por otro ejercicio en el
-- medio), y reordenar no deja ids huérfanos. En el primer ejercicio del día la
-- marca no significa nada y el cliente la guarda en false.

alter table gym_rutina
  add column if not exists con_anterior boolean not null default false;

alter table gym_sesion_ejercicios
  add column if not exists con_anterior boolean not null default false;

-- La sesión copia también las biseries de la rutina.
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

  -- Otra llamada ganó la carrera: esa es la que copió la rutina.
  if v_id is null then
    select id into v_id from gym_sesiones where user_id = v_uid and fecha = p_fecha;
    return v_id;
  end if;

  insert into gym_sesion_ejercicios
    (user_id, sesion_id, ejercicio_id, orden, series, reps_min, reps_max, rutina_item_id, con_anterior)
  select v_uid, v_id, r.ejercicio_id, r.orden, r.series, r.reps_min, r.reps_max, r.id, r.con_anterior
  from gym_rutina r
  where r.user_id = v_uid and r.dia = v_dia
  order by r.orden;

  return v_id;
end;
$$;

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

  insert into gym_rutina (user_id, dia, ejercicio_id, orden, series, reps_min, reps_max, con_anterior)
  select
    v_uid,
    p_dia,
    (e->>'ejercicioId')::uuid,
    (t.ord - 1)::smallint,
    (e->>'series')::smallint,
    (e->>'repsMin')::smallint,
    nullif(e->>'repsMax', '')::smallint,
    -- El primero del día nunca va unido: no tiene anterior.
    t.ord > 1 and coalesce((e->>'conAnterior')::boolean, false)
  from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) with ordinality as t(e, ord);
end;
$$;
