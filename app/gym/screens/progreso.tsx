'use client'

import { useMemo, useState, type ReactNode } from 'react'
import {
  METRICAS, METRICAS_GENERALES, metricaNatural, nivelRacha, normalizar, porGrupo, progreso, progresoGeneral,
  racha, resumenSemana, semanaDeRacha,
  type DiaDeLaSemana, type Metrica, type MetricaGeneral, type Punto, type PuntoGeneral,
} from '@/lib/gym/calc'
import { DIAS, aFecha, corta, hoy } from '@/lib/gym/fechas'
import { num } from '@/lib/gym/numero'
import type { Sesion } from '@/lib/gym/types'
import { useGym } from '../components/data'
import { Chispa, Grafico } from '../components/grafico'
import { Llama, Mascota } from '../components/racha'
import { Cuerpo, Flecha, Hero, Pagina, SeparadorGrupo, Tarjeta, TituloTarjeta } from '../components/ui'
import { GymLink } from '../router'

/**
 * Arriba, la racha y Chispa en el azul. Después la semana día por día, con
 * una llama por cada día que tocaba entrenar. Luego el progreso general, y
 * debajo cada ejercicio con su propio gráfico, buscable y separado por grupo
 * muscular. Entrenar en sí vive en la primera pestaña.
 */
export function ProgresoScreen() {
  const { sesiones, rutina, dias } = useGym()
  const hoyF = hoy()
  const sinRutina = rutina.length === 0

  const fuego = useMemo(() => racha(hoyF, sesiones, rutina, dias), [hoyF, sesiones, rutina, dias])
  const semanaDias = useMemo(() => semanaDeRacha(hoyF, sesiones, rutina, dias), [hoyF, sesiones, rutina, dias])
  const semana = useMemo(() => resumenSemana(hoyF, sesiones), [hoyF, sesiones])
  const tocan = semanaDias.filter(d => d.estado !== 'descanso').length
  const hechos = semanaDias.filter(d => d.estado === 'hecho').length

  const mensaje = sinRutina
    ? 'Arma tu semana base y el primer entreno la enciende.'
    : fuego.hoy === 'hecho'
      ? 'Hoy ya sumaste. Chispa está feliz.'
      : fuego.hoy === 'pendiente'
        ? fuego.dias > 0 ? 'Hoy toca: entrena para que no se apague.' : 'Hoy toca: tu próximo entreno la enciende.'
        : fuego.dias > 0 ? 'Hoy es descanso: la racha se mantiene.'
          : fuego.mejor > 0 ? 'Se apagó. El próximo entreno la vuelve a encender.' : 'Tu primer entreno enciende a Chispa.'

  return (
    <Pagina>
      <Hero>
        <p className="text-[14px] font-medium text-white/70">Tu racha</p>
        <div className="mt-1 flex items-end gap-4">
          <Mascota nivel={nivelRacha(fuego.dias)} className="-mb-1 -ml-2 h-[128px] w-[110px] shrink-0" />
          <div className="pb-2">
            <p className="gym-num text-[72px]">{fuego.dias}</p>
            <p className="mt-1 text-[16px] font-semibold">{fuego.dias === 1 ? 'día seguido' : 'días seguidos'}</p>
            {fuego.mejor > fuego.dias && (
              <p className="mt-0.5 text-[13px] text-white/70">Tu mejor: {fuego.mejor}</p>
            )}
          </div>
        </div>
        <p className="mt-3 text-[15px] text-white/85">{mensaje}</p>

        {sinRutina ? (
          <GymLink href="/gym/ajustes" className="gym-btn gym-btn-rojo mt-5">Armar mi rutina <Flecha /></GymLink>
        ) : fuego.hoy === 'pendiente' ? (
          <GymLink href="/gym" className="gym-btn gym-btn-rojo mt-5">Entrenar ahora <Flecha /></GymLink>
        ) : null}
      </Hero>

      <Cuerpo>
        {/* ── La semana, en llamas ── */}
        <Tarjeta>
          <TituloTarjeta derecha={
            <span className="text-[14px] text-[var(--gym-tinta-2)]">
              <b className="text-[var(--gym-tinta)]">{hechos}</b>{tocan ? ` de ${tocan}` : ''} días
            </span>
          }>Esta semana</TituloTarjeta>

          <div className="mt-4 grid grid-cols-7 gap-1">
            {semanaDias.map(d => <DiaLlama key={d.fecha} d={d} hoyF={hoyF} />)}
          </div>

          {semana.series > 0 && (
            <p className="mt-4 text-[14px] text-[var(--gym-tinta-2)]">
              <b className="gym-cifra text-[var(--gym-tinta)]">{semana.series}</b> series ·{' '}
              <b className="gym-cifra text-[var(--gym-tinta)]">{num(semana.volumen, 0)}</b> kg levantados
            </p>
          )}
        </Tarjeta>

        {/* ── Progreso ── */}
        <ProgresoGeneral sesiones={sesiones} />
        <PorEjercicio />
      </Cuerpo>
    </Pagina>
  )
}

const semanaDe = (f: string) => `sem. del ${corta(f)}`

const conSigno = (v: number, decimales = 1) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${num(Math.abs(v), decimales)}`

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

/**
 * Una línea por semana para todo el entrenamiento junto. Fuerza va indexada
 * (cada ejercicio contra sí mismo) para que ejercicios de escalas distintas
 * entren en el mismo número; volumen y series son la suma de la semana.
 */
function ProgresoGeneral({ sesiones }: { sesiones: Sesion[] }) {
  const puntos = useMemo(() => progresoGeneral(sesiones), [sesiones])
  const hayFuerza = puntos.some(p => p.ejercicios > 0)
  const [elegida, setElegida] = useState<MetricaGeneral | null>(null)
  const metrica = elegida ?? (hayFuerza ? 'fuerza' : 'volumen')
  const meta = METRICAS_GENERALES.find(m => m.id === metrica)!

  if (!puntos.length) {
    return (
      <Tarjeta>
        <TituloTarjeta>Progreso</TituloTarjeta>
        <p className="mt-2 text-[15px] text-[var(--gym-tinta-2)]">
          Registra tu primera serie y aquí vas a ver cómo subes, en general y en cada ejercicio.
        </p>
      </Tarjeta>
    )
  }

  const ult = puntos[puntos.length - 1]
  const ant = puntos.length > 1 ? puntos[puntos.length - 2] : null
  const detalle = (p: PuntoGeneral) =>
    metrica === 'fuerza' ? plural(p.ejercicios, 'ejercicio', 'ejercicios')
      : metrica === 'volumen' ? `${p.series} series · ${plural(p.dias, 'día', 'días')}`
        : plural(p.dias, 'día', 'días')

  return (
    <Tarjeta className="!px-0 pb-4">
      <div className="px-5">
        <TituloTarjeta derecha={<span className="text-[13px] text-[var(--gym-tinta-3)]">por semana</span>}>Progreso general</TituloTarjeta>
      </div>

      <div className="mx-5 mt-4 grid grid-cols-3 gap-1 rounded-xl bg-[var(--gym-gris)] p-1" role="tablist" aria-label="Métrica general">
        {METRICAS_GENERALES.map(m => (
          <BotonMetrica key={m.id} activo={m.id === metrica} onClick={() => setElegida(m.id)}>{m.nombre}</BotonMetrica>
        ))}
      </div>

      <div className="mt-5 flex items-end justify-between gap-4 px-5">
        <p className="gym-num text-[56px] text-[var(--gym-tinta)]">
          {metrica === 'fuerza' ? conSigno(ult.fuerza) : num(ult[metrica], 0)}
          <span className="ml-1.5 text-[18px] font-semibold not-italic text-[var(--gym-tinta-3)]">{meta.unidad}</span>
        </p>
        <div className="pb-1.5 text-right">
          {metrica === 'fuerza' ? (
            <p className="text-[13px] leading-snug text-[var(--gym-tinta-3)]">
              {puntos.length > 1 ? <>que al empezar,<br />{semanaDe(puntos[0].fecha)}</> : 'tu punto de partida'}
            </p>
          ) : ant ? (
            <>
              <Delta valor={ult[metrica] - ant[metrica]} unidad={meta.unidad} decimales={0} />
              <p className="text-[13px] text-[var(--gym-tinta-3)]">vs. la semana anterior</p>
            </>
          ) : (
            <p className="text-[13px] text-[var(--gym-tinta-3)]">primera semana</p>
          )}
        </div>
      </div>

      <div className="mt-5 px-5">
        <Grafico
          etiqueta={`${meta.nombre} por semana`}
          unidad={meta.unidad}
          fecha={semanaDe}
          columna={metrica === 'fuerza' ? 'Ejercicios' : 'Detalle'}
          puntos={puntos.map(p => ({ fecha: p.fecha, valor: p[metrica], detalle: detalle(p) }))}
        />
      </div>

      {metrica === 'fuerza' && (
        <p className="mx-5 mt-3 text-[13px] leading-snug text-[var(--gym-tinta-3)]">
          Cuánto subió en promedio cada ejercicio con peso desde su primera vez, contando peso y reps juntos.
        </p>
      )}
    </Tarjeta>
  )
}

/** Cada ejercicio con su gráfico: buscador, separado por grupo, uno abierto a la vez. */
function PorEjercicio() {
  const { sesiones, ejercicios } = useGym()
  const [q, setQ] = useState('')
  // undefined = todavía no tocó nada; null = cerró el que estaba abierto.
  const [abierto, setAbierto] = useState<string | null | undefined>(undefined)

  const conDatos = useMemo(() => {
    return ejercicios
      .map(e => ({ ...e, puntos: progreso(e.id, sesiones) }))
      .filter(x => x.puntos.length > 0)
      .sort((a, b) => b.puntos[b.puntos.length - 1].fecha.localeCompare(a.puntos[a.puntos.length - 1].fecha))
  }, [ejercicios, sesiones])

  const nq = normalizar(q.trim())
  const grupos = useMemo(
    () => porGrupo(
      conDatos.filter(x => !nq || normalizar(x.nombre).includes(nq) || normalizar(x.grupo ?? '').includes(nq)),
      x => x.grupo,
    ),
    [conDatos, nq],
  )

  if (!conDatos.length) return null

  // Sin elegir todavía, abre el último que entrenó.
  const idAbierto = abierto === undefined ? conDatos[0].id : abierto

  return (
    <Tarjeta className="pb-3">
      <TituloTarjeta derecha={<span className="text-[13px] text-[var(--gym-tinta-3)]">{plural(conDatos.length, 'ejercicio', 'ejercicios')}</span>}>
        Por ejercicio
      </TituloTarjeta>

      <label className="relative mt-4 block">
        <span className="sr-only">Buscar ejercicio</span>
        <svg className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--gym-tinta-3)]" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
        </svg>
        <input
          type="search"
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Buscar ejercicio o grupo"
          className="gym-campo gym-campo-texto !pl-11"
          enterKeyHint="search"
        />
      </label>

      {grupos.length === 0 && (
        <p className="py-6 text-center text-[15px] text-[var(--gym-tinta-2)]">Ningún ejercicio coincide con «{q.trim()}».</p>
      )}

      {grupos.map(g => (
        <section key={g.grupo} aria-label={g.grupo}>
          <SeparadorGrupo grupo={g.grupo} cantidad={g.items.length} />
          <ul>
            {g.items.map(x => {
              const m = metricaNatural(x.puntos)
              const d = x.puntos[x.puntos.length - 1][m] - x.puntos[0][m]
              const aqui = x.id === idAbierto
              return (
                <li key={x.id} className="border-b border-[var(--gym-gris)] last:border-b-0">
                  <button
                    onClick={() => setAbierto(aqui ? null : x.id)}
                    aria-expanded={aqui}
                    className="grid w-full grid-cols-[1fr_auto_56px_16px] items-center gap-3 py-3.5 text-left active:opacity-60"
                  >
                    <span className={`truncate text-[15px] font-semibold ${aqui ? 'text-[var(--gym-azul)]' : ''}`}>{x.nombre}</span>
                    <Delta valor={d} unidad={m === 'peso' ? 'kg' : 'reps'} />
                    <Chispa valores={x.puntos.slice(-10).map(p => p[m])} ancho={56} />
                    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden className={`text-[var(--gym-tinta-3)] transition-transform ${aqui ? 'rotate-180' : ''}`}>
                      <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  {aqui && <DetalleEjercicio key={x.id} nombre={x.nombre} puntos={x.puntos} />}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </Tarjeta>
  )
}

/** El gráfico de un ejercicio, con su métrica elegible. */
function DetalleEjercicio({ nombre, puntos }: { nombre: string; puntos: Punto[] }) {
  const [elegida, setElegida] = useState<Metrica | null>(null)
  const metrica = elegida ?? metricaNatural(puntos)
  const meta = METRICAS.find(m => m.id === metrica)!

  return (
    <div className="-mx-5 mb-2 border-y border-[var(--gym-gris)] bg-[var(--gym-fondo)] pb-4 pt-1">
      <Titular puntos={puntos} metrica={metrica} unidad={meta.unidad} />
      <div className="mt-5 px-5">
        <Grafico
          etiqueta={`${meta.nombre} de ${nombre}`}
          unidad={meta.unidad}
          puntos={puntos.map(p => ({
            fecha: p.fecha,
            valor: p[metrica],
            record: metrica === 'peso' && p.record,
            detalle: `${p.mejor.peso === null ? 'PC' : num(p.mejor.peso)} × ${p.mejor.reps} · ${p.series} series`,
          }))}
        />
      </div>
      <div className="mx-5 mt-4 grid grid-cols-4 gap-1 rounded-xl bg-[var(--gym-gris)] p-1" role="tablist" aria-label="Métrica">
        {METRICAS.map(m => (
          <BotonMetrica key={m.id} activo={m.id === metrica} onClick={() => setElegida(m.id)}>{m.nombre}</BotonMetrica>
        ))}
      </div>
    </div>
  )
}

function BotonMetrica({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      role="tab"
      aria-selected={activo}
      onClick={onClick}
      className={`h-9 rounded-lg text-[13px] font-semibold transition-colors ${activo ? 'bg-white text-[var(--gym-azul)] shadow-[0_1px_2px_rgba(11,20,48,0.1)]' : 'text-[var(--gym-tinta-2)]'}`}
    >{children}</button>
  )
}

/** Cambio desde el primer registro: sube en azul, baja en rojo, siempre con signo. */
function Delta({ valor, unidad, decimales = 1 }: { valor: number; unidad: string; decimales?: number }) {
  if (valor === 0) return <span className="text-[14px] font-medium text-[var(--gym-tinta-3)]">igual</span>
  return (
    <span className={`gym-cifra whitespace-nowrap text-[14px] font-bold ${valor > 0 ? 'text-[var(--gym-azul)]' : 'text-[var(--gym-rojo)]'}`}>
      {valor > 0 ? '+' : '−'}{num(Math.abs(valor), decimales)} {unidad}
    </span>
  )
}

/** El número grande: último valor y cuánto cambió desde el primero. */
function Titular({ puntos, metrica, unidad }: { puntos: Punto[]; metrica: Metrica; unidad: string }) {
  const ult = puntos[puntos.length - 1]
  const primero = puntos[0]
  const d = ult[metrica] - primero[metrica]

  return (
    <div className="mt-5 flex items-end justify-between gap-4 px-5">
      <p className="gym-num text-[60px] text-[var(--gym-tinta)]">
        {num(ult[metrica], 1)}
        <span className="ml-1.5 text-[18px] font-semibold not-italic text-[var(--gym-tinta-3)]">{unidad}</span>
      </p>
      <div className="pb-1.5 text-right">
        {puntos.length > 1 ? (
          <>
            <Delta valor={d} unidad={unidad} />
            <p className="text-[13px] text-[var(--gym-tinta-3)]">desde el {corta(primero.fecha)}</p>
          </>
        ) : (
          <p className="text-[13px] text-[var(--gym-tinta-3)]">primer registro</p>
        )}
      </div>
    </div>
  )
}

const NOMBRE_ESTADO = { hecho: 'entrenado', pendiente: 'toca hoy', perdido: 'no entrenado', futuro: 'toca', descanso: 'descanso', previo: 'antes de empezar' }

/** Un día de la semana: su letra, su llama (o un guion si es descanso) y su número. */
function DiaLlama({ d, hoyF }: { d: DiaDeLaSemana; hoyF: string }) {
  const esHoy = d.fecha === hoyF
  return (
    <GymLink
      href={esHoy ? '/gym' : `/gym?d=${d.fecha}`}
      aria-label={`${DIAS[d.dia].largo} ${corta(d.fecha)}: ${NOMBRE_ESTADO[d.estado]}`}
      className="flex flex-col items-center gap-1"
    >
      <span className={`text-[12px] font-semibold ${esHoy ? 'text-[var(--gym-rojo)]' : 'text-[var(--gym-tinta-3)]'}`}>{DIAS[d.dia].letra}</span>
      <span className="flex h-[46px] w-full items-end justify-center">
        {d.estado === 'descanso'
          ? <span className="mb-3 h-[3px] w-3 rounded-full bg-[var(--gym-borde-fuerte)]" />
          : <Llama tipo={d.estado} orden={d.orden} className="h-[44px] w-[38px]" />}
      </span>
      <span className={`text-[12px] ${esHoy ? 'font-bold text-[var(--gym-tinta)]' : 'text-[var(--gym-tinta-3)]'}`}>{aFecha(d.fecha).getDate()}</span>
    </GymLink>
  )
}
