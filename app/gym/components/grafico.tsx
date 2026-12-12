'use client'

import { useEffect, useMemo, useRef, useState, type PointerEvent as EventoPuntero } from 'react'
import { corta } from '@/lib/gym/fechas'
import { num } from '@/lib/gym/numero'

/**
 * Gráfico de progreso de un ejercicio: una sola serie en el tiempo.
 *
 * Una serie → sin leyenda: el título de arriba ya dice qué se mide. La línea va
 * en azul; los récords en rojo y como rombo, así no dependen solo del color. El
 * eje X es proporcional al tiempo (no a la cantidad de sesiones): dos semanas
 * sin ir se ven como un hueco, que es lo que pasó.
 *
 * Tocar o arrastrar mueve una cruz al punto más cercano y lo cuenta arriba.
 */

export interface PuntoGrafico {
  fecha: string
  valor: number
  record?: boolean
  /** Texto del tooltip debajo del valor, p. ej. "80 × 8". */
  detalle?: string
}

const ALTO = 190
const M = { arriba: 14, abajo: 24, izq: 4, der: 40 }

/** Marcas "redondas" del eje Y: 1, 2, 2.5 o 5 × 10^n. */
function marcas(min: number, max: number, cantidad = 4): number[] {
  if (min === max) { min = Math.max(0, min - 1); max = max + 1 }
  const crudo = (max - min) / cantidad
  const pot = 10 ** Math.floor(Math.log10(crudo))
  const paso = [1, 2, 2.5, 5, 10].map(f => f * pot).find(p => p >= crudo) ?? pot * 10
  const desde = Math.floor(min / paso) * paso
  const hasta = Math.ceil(max / paso) * paso
  const r: number[] = []
  for (let v = desde; v <= hasta + paso / 2; v += paso) r.push(Math.round(v * 1000) / 1000)
  return r
}

const compacto = (v: number) => (v >= 10_000 ? `${num(v / 1000, 1)}K` : num(v, 1))

function useAncho<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [ancho, setAncho] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setAncho(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, ancho] as const
}

export function Grafico({ puntos, unidad, etiqueta, fecha = corta, columna = 'Mejor serie' }: {
  puntos: PuntoGrafico[]
  unidad: string
  /** Para lectores de pantalla y la tabla. */
  etiqueta: string
  /** Cómo se escribe la fecha de un punto (p. ej. "sem. del 7 dic"). */
  fecha?: (f: string) => string
  /** Título de la columna de `detalle` en la tabla. */
  columna?: string
}) {
  const [ref, ancho] = useAncho<HTMLDivElement>()
  const [activo, setActivo] = useState<number | null>(null)
  const [tabla, setTabla] = useState(false)

  // En el teléfono no hay "sacar el mouse": tocar fuera del gráfico cierra el
  // globo. Si no, quedaba pegado tapando el gráfico hasta salir de la pantalla.
  useEffect(() => {
    if (activo === null) return
    const fuera = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setActivo(null)
    }
    document.addEventListener('pointerdown', fuera)
    return () => document.removeEventListener('pointerdown', fuera)
  }, [activo, ref])

  // Si cambian los puntos (otra métrica, otro ejercicio), el índice ya no
  // apunta al mismo día.
  const [puntosAntes, setPuntosAntes] = useState(puntos)
  if (puntosAntes !== puntos) { setPuntosAntes(puntos); setActivo(null) }

  const geo = useMemo(() => {
    if (!ancho || !puntos.length) return null
    const t = puntos.map(p => new Date(`${p.fecha}T12:00:00`).getTime())
    const t0 = t[0], t1 = t[t.length - 1]
    const vals = puntos.map(p => p.valor)
    const ticks = marcas(Math.min(...vals), Math.max(...vals))
    const yMin = ticks[0], yMax = ticks[ticks.length - 1]
    const w = ancho - M.izq - M.der
    const h = ALTO - M.arriba - M.abajo
    const x = (i: number) => M.izq + (t1 === t0 ? w / 2 : ((t[i] - t0) / (t1 - t0)) * w)
    const y = (v: number) => M.arriba + h - ((v - yMin) / (yMax - yMin || 1)) * h
    const xy = puntos.map((p, i) => [x(i), y(p.valor)] as const)
    const linea = xy.map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)},${b.toFixed(1)}`).join('')
    const base = M.arriba + h
    const area = `${linea}L${xy[xy.length - 1][0].toFixed(1)},${base}L${xy[0][0].toFixed(1)},${base}Z`
    return { xy, linea, area, ticks, y, base, w }
  }, [ancho, puntos])

  const cercano = (clientX: number) => {
    if (!geo || !ref.current) return null
    const px = clientX - ref.current.getBoundingClientRect().left
    let mejor = 0
    geo.xy.forEach(([x], i) => { if (Math.abs(x - px) < Math.abs(geo.xy[mejor][0] - px)) mejor = i })
    return mejor
  }
  const elegir = (clientX: number) => {
    const i = cercano(clientX)
    if (i !== null) setActivo(i)
  }
  /** Tocar el mismo punto otra vez lo cierra; otro punto, lo cambia. */
  const cerrado = useRef(false)
  const tocar = (e: EventoPuntero) => {
    const i = cercano(e.clientX)
    if (i === null) return
    // Recién cerrado, el temblor del dedo no debe volver a abrirlo.
    cerrado.current = e.pointerType !== 'mouse' && i === activo
    setActivo(cerrado.current ? null : i)
  }

  const iActivo = activo ?? puntos.length - 1
  const pActivo = puntos[iActivo]

  return (
    <div>
      <div
        ref={ref}
        className="relative touch-pan-y select-none"
        style={{ height: ALTO }}
        onPointerDown={tocar}
        onPointerMove={e => { if (!cerrado.current && (e.pointerType === 'mouse' || e.buttons)) elegir(e.clientX) }}
        onPointerUp={() => { cerrado.current = false }}
        onPointerLeave={e => { if (e.pointerType === 'mouse') setActivo(null) }}
        role="img"
        aria-label={`${etiqueta}: ${puntos.length} registros`}
      >
        {geo && (
          <svg width={ancho} height={ALTO} className="block overflow-visible">
            {/* Grilla: hilo fino, sólido, recesivo. */}
            {geo.ticks.map(v => (
              <g key={v}>
                <line x1={M.izq} x2={M.izq + geo.w} y1={geo.y(v)} y2={geo.y(v)} stroke="var(--gym-gris)" strokeWidth="1" />
                <text
                  x={M.izq + geo.w + 8} y={geo.y(v)} dy="0.35em"
                  fontSize="12" fontWeight="500" fill="var(--gym-tinta-3)"
                >{compacto(v)}</text>
              </g>
            ))}
            <line x1={M.izq} x2={M.izq + geo.w} y1={geo.base} y2={geo.base} stroke="var(--gym-borde)" strokeWidth="1" />

            {/* Fechas: la primera y la última. Las demás las cuenta la cruz. */}
            <text x={geo.xy[0][0]} y={ALTO - 6} textAnchor={puntos.length > 1 ? 'start' : 'middle'}
              fontSize="12" fontWeight="500" fill="var(--gym-tinta-3)">
              {corta(puntos[0].fecha)}
            </text>
            {puntos.length > 1 && (
              <text x={geo.xy[geo.xy.length - 1][0]} y={ALTO - 6} textAnchor="end"
                fontSize="12" fontWeight="500" fill="var(--gym-tinta-3)">
                {corta(puntos[puntos.length - 1].fecha)}
              </text>
            )}

            {puntos.length > 1 && <path d={geo.area} fill="var(--gym-azul)" fillOpacity="0.09" />}

            {/* Cruz */}
            {activo !== null && (
              <line
                x1={geo.xy[iActivo][0]} x2={geo.xy[iActivo][0]} y1={M.arriba - 8} y2={geo.base}
                stroke="var(--gym-tinta-3)" strokeWidth="1" strokeDasharray="3 3"
              />
            )}

            {puntos.length > 1 && (
              <path d={geo.linea} fill="none" stroke="var(--gym-azul)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            )}

            {geo.xy.map(([x, y], i) => {
              const p = puntos[i]
              const grande = i === iActivo
              if (p.record) {
                const r = grande ? 7 : 5.5
                return (
                  <path key={i}
                    d={`M${x},${y - r}L${x + r},${y}L${x},${y + r}L${x - r},${y}Z`}
                    fill="var(--gym-rojo)" stroke="#fff" strokeWidth="2"
                  />
                )
              }
              return (
                <rect key={i}
                  x={x - (grande ? 5 : 4)} y={y - (grande ? 5 : 4)}
                  width={grande ? 10 : 8} height={grande ? 10 : 8}
                  fill={grande ? 'var(--gym-azul)' : '#fff'}
                  stroke={grande ? '#fff' : 'var(--gym-azul)'} strokeWidth="2"
                />
              )
            })}
          </svg>
        )}

        {/* Tooltip del punto tocado */}
        {geo && activo !== null && pActivo && (
          <div
            className="pointer-events-none absolute top-0 z-10 rounded-xl bg-[var(--gym-tinta)] px-3 py-2 text-white shadow-lg"
            style={{
              left: Math.min(Math.max(geo.xy[iActivo][0] - 68, 0), ancho - 136),
              width: 136,
              transform: 'translateY(-100%)',
            }}
          >
            <div className="text-[12px] font-medium opacity-70">
              {fecha(pActivo.fecha)}{pActivo.record ? ' · récord' : ''}
            </div>
            <div className="gym-num text-[22px]">
              {num(pActivo.valor, 1)} <span className="text-[13px] font-semibold not-italic opacity-70">{unidad}</span>
            </div>
            {pActivo.detalle && <div className="text-[12px] opacity-80">{pActivo.detalle}</div>}
          </div>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between">
        {puntos.some(p => p.record) ? (
          <span className="flex items-center gap-2 text-[13px] text-[var(--gym-tinta-2)]">
            <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden><path d="M6 1L11 6L6 11L1 6Z" fill="var(--gym-rojo)" /></svg>
            Récord
          </span>
        ) : <span />}
        <button className="gym-enlace text-[13px]" onClick={() => setTabla(v => !v)}>
          {tabla ? 'Ocultar tabla' : 'Ver tabla'}
        </button>
      </div>

      {tabla && (
        <table className="mt-3 w-full text-left text-[14px]">
          <thead>
            <tr className="border-b border-[var(--gym-borde)] text-[12px] text-[var(--gym-tinta-3)]">
              <th className="py-2 font-medium">Fecha</th>
              <th className="py-2 text-right font-medium">{unidad}</th>
              <th className="py-2 text-right font-medium">{columna}</th>
            </tr>
          </thead>
          <tbody>
            {[...puntos].reverse().map(p => (
              <tr key={p.fecha} className="border-b border-[var(--gym-gris)]">
                <td className="py-2">{fecha(p.fecha)}{p.record && <span className="ml-2 text-[var(--gym-rojo)]">◆</span>}</td>
                <td className="gym-cifra py-2 text-right text-[15px] font-bold">{num(p.valor, 1)}</td>
                <td className="py-2 text-right text-[var(--gym-tinta-2)]">{p.detalle}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

/** Línea mínima para la lista de ejercicios. Sin ejes: solo la forma de la tendencia. */
export function Chispa({ valores, ancho = 72, alto = 26 }: { valores: number[]; ancho?: number; alto?: number }) {
  if (valores.length < 2) {
    return <span className="block text-right text-[12px] text-[var(--gym-tinta-3)]" style={{ width: ancho }}>—</span>
  }
  const min = Math.min(...valores), max = Math.max(...valores)
  const pts = valores.map((v, i) => [
    2 + (i / (valores.length - 1)) * (ancho - 6),
    alto - 3 - ((v - min) / (max - min || 1)) * (alto - 6),
  ])
  const [ux, uy] = pts[pts.length - 1]
  return (
    <svg width={ancho} height={alto} aria-hidden className="block">
      <polyline points={pts.map(p => p.join(',')).join(' ')} fill="none" stroke="var(--gym-azul)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={ux} cy={uy} r="3.5" fill="var(--gym-azul)" stroke="#fff" strokeWidth="1.5" />
    </svg>
  )
}
