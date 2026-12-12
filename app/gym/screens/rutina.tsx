'use client'

import { useMemo, useState } from 'react'
import { agrupar, nombreGrupo, objetivoTexto } from '@/lib/gym/calc'
import { DIAS, DIAS_SEMANA, diaSemana, hoy } from '@/lib/gym/fechas'
import type { DiaSemana, Objetivo } from '@/lib/gym/types'
import { useGym } from '../components/data'
import { EditorObjetivo, SelectorEjercicio } from '../components/selector'
import { Aviso, Check, Cuerpo, Flecha, Hero, Pagina, Tarjeta } from '../components/ui'
import { GymLink } from '../router'

type Fila = Objetivo & { uid: string; ejercicioId: string; conAnterior: boolean }
interface Borrador { nombre: string; descanso: boolean; items: Fila[] }

const OBJ_NUEVO: Objetivo = { series: 4, repsMin: 8, repsMax: 12 }

let contador = 0
const uid = () => `f${++contador}`

/**
 * La semana base. Se edita un día a la vez sobre un borrador; nada se guarda
 * hasta tocar Guardar. Cambiar de día con cambios pendientes los guarda primero:
 * perderlos por tocar otra letra sería peor que un guardado que no se pidió.
 *
 * Cada fila es solo nombre y objetivo; tocarla abre su editor, donde también se
 * mueve, se quita o se une al de arriba en una biserie. Así la lista no carga
 * tres íconos por renglón.
 *
 * Mover sube o baja el BLOQUE entero: una biserie se mueve junta, porque
 * partirla al reordenar no es algo que nadie quiera hacer sin darse cuenta.
 */

/**
 * Deja las marcas coherentes después de mover o quitar: el primero del día no
 * va unido a nada.
 */
function normalizar(items: Fila[]): Fila[] {
  return items.map((f, i) => (i === 0 && f.conAnterior ? { ...f, conAnterior: false } : f))
}
export function RutinaScreen() {
  const { dias, rutina, nombreDe, guardarDia } = useGym()
  const [dia, setDia] = useState<DiaSemana>(() => diaSemana(hoy()))
  const [borrador, setBorrador] = useState<Borrador | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [agregando, setAgregando] = useState(false)
  const [editando, setEditando] = useState<string | null>(null)

  const base = useMemo<Borrador>(() => {
    const d = dias.find(x => x.dia === dia)
    return {
      nombre: d?.nombre ?? '',
      descanso: d?.descanso ?? false,
      items: rutina
        .filter(r => r.dia === dia)
        .sort((a, b) => a.orden - b.orden)
        .map(r => ({ uid: r.id, ejercicioId: r.ejercicioId, series: r.series, repsMin: r.repsMin, repsMax: r.repsMax, conAnterior: r.conAnterior })),
    }
  }, [dias, rutina, dia])

  const actual = borrador ?? base
  const cambiar = (fn: (b: Borrador) => Borrador) => setBorrador(fn(actual))

  const guardar = async (): Promise<boolean> => {
    if (!borrador) return true
    setGuardando(true)
    setError(null)
    const r = await guardarDia(dia, {
      nombre: borrador.nombre,
      descanso: borrador.descanso,
      items: borrador.items.map(({ ejercicioId, series, repsMin, repsMax, conAnterior }) => ({ ejercicioId, series, repsMin, repsMax, conAnterior })),
    })
    setGuardando(false)
    if (!r.ok) { setError(r.error); return false }
    setBorrador(null)
    return true
  }

  const elegirDia = async (d: DiaSemana) => {
    if (d === dia) return
    if (!(await guardar())) return
    setDia(d)
  }

  const indice = actual.items.findIndex(f => f.uid === editando)
  const filaEditando = indice >= 0 ? actual.items[indice] : null

  const bloques = agrupar(actual.items)
  const bloqueDe = (uid: string | null) => bloques.findIndex(bl => bl.some(f => f.uid === uid))
  const bEditando = bloqueDe(editando)

  /** Sube o baja el bloque entero del ejercicio que se está editando. */
  const mover = (delta: number) => cambiar(b => {
    const bls = agrupar(b.items).map(bl => bl.map(f => ({ ...f })))
    const i = bls.findIndex(bl => bl.some(f => f.uid === editando))
    const j = i + delta
    if (i < 0 || j < 0 || j >= bls.length) return b
    ;[bls[i], bls[j]] = [bls[j], bls[i]]
    // El primero de cada bloque nunca va unido; si no, al moverlo se pegaría
    // al bloque que ahora le queda arriba.
    bls.forEach(bl => { bl[0].conAnterior = false })
    return { ...b, items: normalizar(bls.flat()) }
  })

  /** Unir al de arriba en una biserie, o soltarlo. */
  const unir = (si: boolean) => cambiar(b => ({
    ...b,
    items: b.items.map(x => (x.uid === editando ? { ...x, conAnterior: si } : x)),
  }))

  /** Quitar: si encabezaba una biserie, el que seguía queda suelto. */
  const quitar = () => cambiar(b => {
    const items = b.items.map(x => ({ ...x }))
    const i = items.findIndex(x => x.uid === editando)
    if (i < 0) return b
    if (!items[i].conAnterior && items[i + 1]?.conAnterior) items[i + 1].conAnterior = false
    items.splice(i, 1)
    return { ...b, items: normalizar(items) }
  })

  return (
    <Pagina>
      <Hero>
        <GymLink href="/gym/ajustes" className="-ml-1 inline-flex items-center gap-1.5 py-1 text-[14px] font-medium text-white/80 active:text-white">
          <Flecha dir="izq" className="h-4 w-4" /> Ajustes
        </GymLink>
        <h1 className="gym-titulo mt-2 text-[40px]">Tu semana</h1>
        <p className="mt-1.5 max-w-[300px] text-[14px] text-white/75">
          Lo que toca cada día. Los cambios de un solo día se hacen en Entrenar y no tocan esto.
        </p>

        <div className="mt-6 grid grid-cols-7 gap-1.5" role="tablist" aria-label="Día de la semana">
          {DIAS_SEMANA.map(d => {
            const sel = d === dia
            const info = dias.find(x => x.dia === d)
            const cuantos = rutina.filter(r => r.dia === d).length
            return (
              <button
                key={d}
                role="tab"
                aria-selected={sel}
                aria-label={DIAS[d].largo}
                onClick={() => void elegirDia(d)}
                className={`flex h-[58px] flex-col items-center justify-center rounded-xl transition-colors
                  ${sel ? 'bg-white text-[var(--gym-azul)]' : 'bg-white/10 text-white active:bg-white/20'}`}
              >
                <span className="text-[16px] font-bold">{DIAS[d].letra}</span>
                <span className={`text-[11px] font-medium ${sel ? 'text-[var(--gym-azul)]/70' : 'text-white/60'}`}>
                  {info?.descanso ? 'libre' : cuantos || '–'}
                </span>
              </button>
            )
          })}
        </div>
      </Hero>

      <Cuerpo>
        <Tarjeta>
          <p className="text-[13px] font-medium text-[var(--gym-tinta-3)]">{DIAS[dia].largo}</p>
          {/* textarea y no input: un nombre como "Pierna 2 · Isquios y glúteo"
              puede no entrar en una línea, y el input lo cortaba. */}
          <textarea
            aria-label="Nombre del día"
            rows={1}
            // Alto según el contenido: una línea si entra, dos si no.
            ref={el => { if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px` } }}
            className="gym-titulo mt-1 w-full resize-none bg-transparent text-[24px] outline-none placeholder:text-[var(--gym-tinta-3)]/60"
            placeholder="Ponle nombre, ej. Pierna"
            maxLength={60}
            value={actual.nombre}
            onChange={e => cambiar(b => ({ ...b, nombre: e.target.value.replace(/\n/g, ' ') }))}
          />

          <label className="mt-4 flex cursor-pointer items-center gap-3 border-t border-[var(--gym-gris)] pt-4">
            <input
              type="checkbox"
              className="peer sr-only"
              checked={actual.descanso}
              onChange={e => cambiar(b => ({ ...b, descanso: e.target.checked }))}
            />
            <span aria-hidden className="grid h-6 w-6 place-items-center rounded-md border-2 border-[var(--gym-borde)] text-transparent transition-colors peer-checked:border-[var(--gym-azul)] peer-checked:bg-[var(--gym-azul)] peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--gym-azul)]">
              <Check className="h-4 w-4" />
            </span>
            <span className="text-[15px] font-medium">Día de descanso</span>
          </label>
        </Tarjeta>

        {!actual.descanso && (
          <>
            {bloques.length > 0 && (
              <Tarjeta className="!py-1">
                <ol>
                  {bloques.map((bl, bi) => (
                    <li key={bl[0].uid} className="border-b border-[var(--gym-gris)] last:border-b-0">
                      {bl.length > 1 && (
                        <p className="flex items-center gap-2 pt-3 text-[12px] font-semibold text-[var(--gym-azul)]">
                          <span className="gym-num text-[14px]">{bi + 1}</span>
                          {nombreGrupo(bl.length)} · sin descanso entre ejercicios
                        </p>
                      )}
                      <div className={bl.length > 1 ? 'relative' : ''}>
                        {/* La barra que une los ejercicios de una biserie. */}
                        {bl.length > 1 && <span aria-hidden className="absolute bottom-4 left-[11px] top-4 w-[3px] rounded-full bg-[var(--gym-azul)]/25" />}
                        {bl.map((f, k) => (
                          <button key={f.uid} className="relative flex w-full items-center gap-4 py-3.5 text-left active:opacity-60" onClick={() => setEditando(f.uid)}>
                            {bl.length > 1 ? (
                              <span className="relative z-10 grid h-[26px] w-[26px] place-items-center rounded-lg bg-[var(--gym-azul)] text-[13px] font-bold text-white">
                                {String.fromCharCode(65 + k)}
                              </span>
                            ) : (
                              <span className="gym-num w-[26px] text-[20px] text-[var(--gym-azul)]">{bi + 1}</span>
                            )}
                            <span className="min-w-0 flex-1">
                              <span className="block text-[16px] font-semibold leading-snug">{nombreDe(f.ejercicioId)}</span>
                              <span className="text-[13px] text-[var(--gym-tinta-3)]">{objetivoTexto(f)}</span>
                            </span>
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden className="text-[var(--gym-tinta-3)]">
                              <path d="M6 3.5L10.5 8 6 12.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </button>
                        ))}
                      </div>
                    </li>
                  ))}
                </ol>
              </Tarjeta>
            )}

            <button className="gym-btn gym-btn-suave w-full" onClick={() => setAgregando(true)}>
              <span className="text-[20px] leading-none">+</span> Agregar ejercicio
            </button>
          </>
        )}

        <Aviso texto={error} />
        {borrador && <div className="h-20" />}
      </Cuerpo>

      {/* Barra de guardado: solo con cambios, sobre la de pestañas. */}
      {borrador && (
        <div className="fixed inset-x-0 bottom-[calc(63px+env(safe-area-inset-bottom))] z-30 px-4 pb-3">
          <div className="gym-card mx-auto flex max-w-md items-center gap-2 !rounded-2xl p-2 pl-4 shadow-[0_8px_24px_rgba(11,20,48,0.14)]">
            <span className="flex-1 text-[14px] text-[var(--gym-tinta-2)]">Cambios sin guardar</span>
            <button className="gym-btn min-h-[44px] px-3 text-[15px] text-[var(--gym-tinta-2)]" onClick={() => { setBorrador(null); setError(null) }}>
              Descartar
            </button>
            <button className="gym-btn gym-btn-rojo min-h-[44px] px-5 text-[15px]" disabled={guardando} onClick={() => void guardar()}>
              {guardando ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </div>
      )}

      <SelectorEjercicio
        abierta={agregando}
        titulo={`Agregar al ${DIAS[dia].largo.toLowerCase()}`}
        excluir={actual.items.map(f => f.ejercicioId)}
        onCerrar={() => setAgregando(false)}
        onElegir={e => {
          cambiar(b => ({ ...b, items: [...b.items, { uid: uid(), ejercicioId: e.id, ...OBJ_NUEVO, conAnterior: false }] }))
          setAgregando(false)
        }}
      />

      <EditorObjetivo
        abierta={Boolean(filaEditando)}
        titulo={filaEditando ? nombreDe(filaEditando.ejercicioId) : ''}
        inicial={filaEditando ?? OBJ_NUEVO}
        onCerrar={() => setEditando(null)}
        onGuardar={o => {
          cambiar(b => ({ ...b, items: b.items.map(x => (x.uid === editando ? { ...x, ...o } : x)) }))
          setEditando(null)
        }}
        extra={filaEditando && (
          <div className="mt-5 border-t border-[var(--gym-gris)] pt-4">
            {indice > 0 && (
              <label className="flex cursor-pointer items-start gap-3 pb-4">
                <input
                  type="checkbox"
                  className="peer sr-only"
                  checked={filaEditando.conAnterior}
                  onChange={e => unir(e.target.checked)}
                />
                <span aria-hidden className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 border-[var(--gym-borde)] text-transparent transition-colors peer-checked:border-[var(--gym-azul)] peer-checked:bg-[var(--gym-azul)] peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--gym-azul)]">
                  <Check className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-[15px] font-semibold">Biserie con el anterior</span>
                  <span className="text-[13px] text-[var(--gym-tinta-3)]">
                    Se hace seguido de {nombreDe(actual.items[indice - 1].ejercicioId).toLowerCase()}, sin descanso entre medio.
                  </span>
                </span>
              </label>
            )}
            <div className="flex items-center justify-between">
              <div className="flex gap-2">
                <button className="gym-btn gym-btn-suave min-h-[44px] px-4 text-[14px]" disabled={bEditando <= 0} onClick={() => mover(-1)}>↑ Subir</button>
                <button className="gym-btn gym-btn-suave min-h-[44px] px-4 text-[14px]" disabled={bEditando >= bloques.length - 1} onClick={() => mover(1)}>↓ Bajar</button>
              </div>
              <button
                className="gym-btn min-h-[44px] px-2 text-[15px] text-[var(--gym-rojo)]"
                onClick={() => { quitar(); setEditando(null) }}
              >Quitar</button>
            </div>
          </div>
        )}
      />
    </Pagina>
  )
}
