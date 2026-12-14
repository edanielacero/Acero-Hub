import { useId, type CSSProperties, type ReactNode } from 'react'

/**
 * El fuego de la racha: la mascota (Chispa) y las llamitas de la semana.
 *
 * Es el único lugar de la app con naranja y amarillo: un fuego solo en rojo se
 * lee como alerta, no como fuego. Los tonos viven en theme.css (--gym-fuego-*).
 */

/** Silueta de llama: una lengua a la izquierda y la punta alta a la derecha. */
const LLAMA = 'M60 132C31 132 16 112 19 88C21 70 33 60 37 42C45 53 48 61 50 67C52 46 61 26 73 8C75 31 89 43 96 59C104 76 104 93 100 105C95 122 82 132 60 132Z'

/**
 * La llama del dios con mandíbula de galán: en vez de la base redonda, una
 * quijada cuadrada y ancha que baja en un mentón grande, apoyado sobre el pecho.
 */
const LLAMA_MANDIBULA = 'M44 141C40 141 38 140 36 138L22 124C19 118 18 106 19 90C21 70 33 60 37 42C45 53 48 61 50 67C52 46 61 26 73 8C75 31 89 43 96 59C104 76 103 94 101 104C100 114 99 119 98 124L84 138C82 140 80 141 76 141Z'

/** La misma silueta, achicada hacia la base: así las capas quedan apoyadas. */
const capa = (k: number) => `translate(60 132) scale(${k}) translate(-60 -132)`
/** Y agrandada, más ancha que alta: las llamas de atrás del dios. */
const agranda = (x: number, y: number) => `translate(60 132) scale(${x} ${y}) translate(-60 -132)`

/** Un brazo flexionado, del lado derecho (el izquierdo es su espejo). */
const BRAZO_FLEX = 'M93 106 L115 106 L115 88'
/** Un brazo colgando, para el nivel 1: todavía no sacó músculo. */
const BRAZO_SUELTO = 'M96 107 Q106 111 106 121'

/** Cuánto pesa cada nivel de llama (del 1 al 4): más racha, más llama y más músculo. */
const FISICO = [
  null,
  { tam: 0.66, brazo: 7, biceps: 0, flexiona: false },
  { tam: 0.76, brazo: 8, biceps: 5, flexiona: true },
  { tam: 0.85, brazo: 9.5, biceps: 7, flexiona: true },
  { tam: 0.9, brazo: 11, biceps: 9.5, flexiona: true },
] as const

type Pose = 'dobleBiceps' | 'dorsales' | 'masMuscular' | 'meditando'
type NivelConCuerpo = 5 | 6 | 7 | 8 | 9

/**
 * Del 5 en adelante Chispa tiene cuerpo: la llama pasa a ser la cabeza y abajo
 * hay torso y piernas. Cada nivel es más ancho (`ancho` estira el cuerpo desde
 * el centro) y hace otra pose de culturismo.
 */
const CULTURISTA: Record<NivelConCuerpo, { pose: Pose; ancho: number; abdominales: boolean }> = {
  5: { pose: 'dobleBiceps', ancho: 0.86, abdominales: false },
  6: { pose: 'dorsales', ancho: 0.95, abdominales: true },
  7: { pose: 'dobleBiceps', ancho: 1.02, abdominales: true },
  8: { pose: 'masMuscular', ancho: 1.08, abdominales: true },
  9: { pose: 'meditando', ancho: 1.12, abdominales: true },
}

export const NIVEL_MAXIMO = 9

const ESPEJO_X = 'matrix(-1 0 0 1 120 0)'

/**
 * Los colores de Chispa según la racha. Todo el dibujo usa --chispa-*, y cada
 * paleta los apunta a los tonos de theme.css:
 *   sol    (1 a 13 días)    amarillo y naranja claro: recién se enciende.
 *   fuego  (14 a 99 días)   el fuego rojo y naranja.
 *   morado (100 a 364 días) el fuego que ya no es de este mundo.
 *   dios   (365 días o más) blanco, como de mármol, con aura dorada.
 * Lo dorado (corona y hebilla) no cambia nunca.
 *   1 por fuera · 2 en el medio · 3 el corazón · luz y sombra: los músculos ·
 *   halo: el brillo de atrás, los rayos y las chispas.
 */
type Paleta = 'sol' | 'fuego' | 'morado' | 'dios'
const paleta = (p: Paleta) => ({
  '--chispa-1': `var(--gym-${p}-1)`,
  '--chispa-2': `var(--gym-${p}-2)`,
  '--chispa-3': `var(--gym-${p}-3)`,
  '--chispa-luz': `var(--gym-${p}-luz)`,
  '--chispa-sombra': `var(--gym-${p}-sombra)`,
  '--chispa-halo': p === 'dios' ? 'var(--gym-oro)' : `var(--gym-${p}-3)`,
}) as CSSProperties
const PALETAS = { sol: paleta('sol'), fuego: paleta('fuego'), morado: paleta('morado'), dios: paleta('dios') }
const paletaDe = (n: number) =>
  n >= 9 ? PALETAS.dios : n >= 8 ? PALETAS.morado : n >= 4 ? PALETAS.fuego : PALETAS.sol

/** La cabeza del culturista: la llama entera, achicada y apoyada sobre los hombros. */
const CABEZA = 'translate(60 70) scale(0.5) translate(-60 -132)'

/**
 * Chispa, la mascota de la racha. Es la misma en Entrenar y en Progreso.
 *
 * `nivel` 0 es una brasa apagada que duerme. Desde ahí no solo crece: se pone
 * en forma, y cada nivel suma algo que se ve de lejos:
 *   1 bracitos sueltos · 2 flexiona · 3 vincha y ceño (hasta acá, amarillo)
 *   4 fuego de verdad y chispas · 5 le sale cuerpo y hace doble bíceps
 *   6 abdominales, cinturón de campeón y abre dorsales · 7 doble bíceps enorme
 *   y rayos · 8 la pose "más muscular", corona y fuego morado
 *   9 un año: blanco, enorme, medita sobre una nube con aureola.
 *
 * La llama va en degradé; el cuerpo, en tonos planos de luz y sombra para que
 * se marquen los músculos.
 */
export function Mascota({ nivel, className = '' }: { nivel: number; className?: string }) {
  const clip = `chispa-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  if (nivel === 0) {
    return (
      <svg viewBox="0 0 120 140" className={className} role="img" aria-label="Chispa, apagada">
        {/* Humito */}
        <path className="gym-humo" d="M64 70c-8-8 6-14-2-24s4-16 0-22" fill="none" stroke="var(--gym-humo)" strokeWidth="5" strokeLinecap="round" />
        <ellipse cx="60" cy="128" rx="40" ry="6" fill="var(--gym-sombra)" />
        <path d="M60 128C36 128 26 116 28 102C30 90 42 82 60 82C78 82 90 90 92 102C94 116 84 128 60 128Z" fill="var(--gym-brasa)" />
        {/* Ojos cerrados: duerme hasta el próximo entreno */}
        <path d="M45 106q5 4 10 0M65 106q5 4 10 0" fill="none" stroke="var(--gym-tinta)" strokeWidth="3" strokeLinecap="round" />
        <path d="M55 116q5 2 10 0" fill="none" stroke="var(--gym-tinta)" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    )
  }

  const n = Math.min(Math.max(nivel, 1), NIVEL_MAXIMO)
  const id = (s: string) => `${clip}-${s}`
  const dios = n >= 9
  const rayos = dios ? 9 : 7

  /** La llama con cara: el cuerpo entero hasta el 4, la cabeza desde el 5. */
  const llama = (
    <>
      {/* Degradés en vez de capas planas: más claro abajo, donde arde más. */}
      <g className="gym-flama">
        {/* El dios arde más: la misma llama, repetida más grande detrás, con las puntas doradas. */}
        {dios && <path d={LLAMA} transform={agranda(1.34, 1.1)} fill={`url(#${id('lengua')})`} />}
        {dios && <path d={LLAMA} transform={agranda(1.16, 1.05)} fill={`url(#${id('lengua-2')})`} />}
        {/* La sombra del mentón sobre el pecho: separa la quijada del cuerpo, que es igual de blanco. */}
        {dios && <path d={LLAMA_MANDIBULA} transform="translate(0 6)" fill="var(--chispa-sombra)" opacity="0.55" />}
        <path
          d={dios ? LLAMA_MANDIBULA : LLAMA} fill={`url(#${id('llama')})`}
          stroke={dios ? 'var(--chispa-sombra)' : undefined} strokeWidth={dios ? 2.6 : undefined} strokeLinejoin="round"
        />
        {/* La animación va en un <g> propio: un transform de CSS pisaría el del atributo. */}
        <g className="gym-flama-2"><path d={LLAMA} transform={capa(0.72)} fill={`url(#${id('medio')})`} /></g>
        {n >= 2 && <g className="gym-flama-3"><path d={LLAMA} transform={capa(0.48)} fill={`url(#${id('corazon')})`} /></g>}
      </g>

      {/* Vincha de entrenar, recortada a la silueta de la llama. El dios ya no la necesita. */}
      {n >= 3 && !dios && (
        <g>
          <g clipPath={`url(#${clip})`}>
            <path d="M10 79 Q60 71 110 79 L110 88 Q60 80 10 88 Z" fill="var(--gym-azul)" />
            <path d="M10 82.5 Q60 74.5 110 82.5" fill="none" stroke="#fff" strokeWidth="1.6" opacity="0.85" />
          </g>
          {/* Las puntas del nudo, al costado. */}
          <path d="M22 81 l-11 -7 l1 9 Z M22 84 l-12 3 l5 6 Z" fill="var(--gym-azul)" />
        </g>
      )}

      {/* Corona, calzada en la punta de la llama. */}
      {n === 8 && (
        <g transform="rotate(10 73 12) translate(73 14) scale(1.7) translate(-73 -14)">
          <path d="M62 19 L62 7 L67.5 12.5 L73 3 L78.5 12.5 L84 7 L84 19 Z" fill="var(--gym-oro)" stroke="var(--gym-tinta)" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="73" cy="15" r="2" fill="var(--gym-azul)" />
          <circle cx="66" cy="15.5" r="1.4" fill="var(--gym-fuego-1)" />
          <circle cx="80" cy="15.5" r="1.4" fill="var(--gym-fuego-1)" />
        </g>
      )}

      {/* Cara. El dios es un galán: cejas gruesas y bajas, párpados caídos con
          la mirada de reojo, nariz larga, pómulos, media sonrisa y barbilla
          partida. El resto, ojos grandes y redondos. */}
      {dios ? (
        <g>
          {/* El modelado va en sombras suaves, no en líneas (las líneas parecen
              arrugas): hundido bajo los pómulos, cuencas, un lado de la nariz,
              bajo el labio y el hoyuelo de la barbilla. */}
          <g clipPath={`url(#${id('rostro')})`} filter={`url(#${id('difumina')})`} fill="var(--chispa-sombra)">
            <ellipse cx="36" cy="116" rx="3.4" ry="12" transform="rotate(-32 36 116)" opacity="0.45" />
            <ellipse cx="84" cy="116" rx="3.4" ry="12" transform="rotate(32 84 116)" opacity="0.45" />
            <ellipse cx="48" cy="96.5" rx="9.5" ry="3.6" opacity="0.3" />
            <ellipse cx="72" cy="96.5" rx="9.5" ry="3.6" opacity="0.3" />
            <ellipse cx="61.8" cy="103" rx="2" ry="9" opacity="0.55" />
            <ellipse cx="61" cy="126.5" rx="6" ry="1.8" opacity="0.6" />
            <ellipse cx="60" cy="136" rx="1.6" ry="3.6" opacity="1" />
          </g>
          {/* Brillo en los pómulos y la barbilla. */}
          <g filter={`url(#${id('difumina')})`} fill="#fff" opacity="0.9">
            <ellipse cx="41" cy="108" rx="5.5" ry="2.6" />
            <ellipse cx="79" cy="108" rx="5.5" ry="2.6" />
            <ellipse cx="60" cy="132" rx="5" ry="2.4" />
          </g>
          {/* Ojos: el blanco a medias, el iris mirando de costado y el párpado encima. */}
          <path d="M41 99 Q48 105.5 55 99 Z M65 99 Q72 105.5 79 99 Z" fill="#fff" />
          <path d="M43.2 99 a3.3 3.3 0 0 0 6.6 0 Z M67.2 99 a3.3 3.3 0 0 0 6.6 0 Z" fill="var(--gym-tinta)" />
          <path d="M40 99.5 Q48 95.5 56 99.2 M64 99.2 Q72 95.5 80 99.5" fill="none" stroke="var(--gym-tinta)" strokeWidth="3.4" strokeLinecap="round" />
          {/* Cejas gruesas, rectas y bajas, casi pegadas al párpado. */}
          <path d="M37 92 Q46 88.5 56.5 91.5 L56 94.2 Q46 91.8 37.6 94.8 Z M83 92 Q74 88.5 63.5 91.5 L64 94.2 Q74 91.8 82.4 94.8 Z" fill="var(--gym-tinta)" />
          {/* Nariz larga y recta, con la aleta. */}
          <path d="M57.8 102.5 Q57.5 106 57.4 109.6 Q57.2 112.4 59.8 112.6 Q61.8 112.7 62.8 111.4" fill="none" stroke="var(--gym-tinta)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          {/* Media sonrisa: sube de un solo lado. */}
          <path d="M51.5 119.6 Q59.5 121.6 68.5 118.8 Q71 117.8 72 115.6" fill="none" stroke="var(--gym-tinta)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ) : (
        <g className="gym-ojos">
          <ellipse cx="49" cy="100" rx="5.5" ry="7" fill="var(--gym-tinta)" />
          <ellipse cx="71" cy="100" rx="5.5" ry="7" fill="var(--gym-tinta)" />
          <circle cx="51" cy="97" r="2" fill="#fff" />
          <circle cx="73" cy="97" r="2" fill="#fff" />
        </g>
      )}
      {n >= 3 && !dios && (
        <path d="M41 89.5 L55 92.5 M79 89.5 L65 92.5" fill="none" stroke="var(--gym-tinta)" strokeWidth="3" strokeLinecap="round" />
      )}
      {!dios && (
        <path d={n >= 3 ? 'M50 111q10 11 20 0' : 'M52 112q8 6 16 0'} fill="none" stroke="var(--gym-tinta)" strokeWidth="3.2" strokeLinecap="round" />
      )}
    </>
  )

  const parada = (offset: number, color: string, opacidad = 1) => (
    <stop offset={offset} style={{ stopColor: `var(--chispa-${color})`, stopOpacity: opacidad }} />
  )

  // Dónde saltan las chispas: x, y, tamaño y cuál de los tres ritmos.
  const puntos: [number, number, number, string][] = [
    [14, 50, 3.5, ''], [106, 30, 3, 'gym-chispa-2'], [100, 60, 2.5, 'gym-chispa-3'],
    ...(n >= 8 ? [[20, 22, 3, 'gym-chispa-2'], [108, 74, 2.2, 'gym-chispa-3']] as [number, number, number, string][] : []),
  ]
  // El dios no larga chispas: brilla, con estrellitas de cuatro puntas.
  const chispas = n >= 4 && (
    <g fill="var(--chispa-halo)">
      {puntos.map(([x, y, r, ritmo]) => dios
        ? <path key={`${x}-${y}`} className={`gym-chispa ${ritmo}`} transform={`translate(${x} ${y}) scale(${r / 3})`} d="M0-5.5L1.3-1.3 5.5 0 1.3 1.3 0 5.5-1.3 1.3-5.5 0-1.3-1.3Z" />
        : <circle key={`${x}-${y}`} className={`gym-chispa ${ritmo}`} cx={x} cy={y} r={r} />)}
    </g>
  )

  return (
    <svg viewBox="0 0 120 140" className={className} style={paletaDe(n)} role="img" aria-label={`Chispa, encendida (nivel ${n})`}>
      <defs>
        <clipPath id={clip}><path d={LLAMA} /></clipPath>
        {/* Difumina luces y sombras del cuerpo. En espacio de usuario: un trazo recto tiene
            caja de alto cero, y con la caja del objeto el filtro no se dibujaría. */}
        <filter id={id('suave')} filterUnits="userSpaceOnUse" x="-20" y="-20" width="160" height="180"><feGaussianBlur stdDeviation="0.5" /></filter>
        <clipPath id={id('pierna')}><path d={MUSLO} /><path d={PANTORRILLA} /></clipPath>
        <clipPath id={id('rostro')}><path d={LLAMA_MANDIBULA} /></clipPath>
        <filter id={id('difumina')} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2" /></filter>
        {/* La llama: el corazón claro abajo y el borde de afuera arriba. */}
        <radialGradient id={id('llama')} cx="0.5" cy="0.9" r="0.95" fx="0.5" fy="0.95">
          {parada(0, '3')}{parada(0.42, '2')}{parada(1, '1')}
        </radialGradient>
        {/* La capa del medio se funde hacia arriba: sin bordes duros. */}
        <linearGradient id={id('medio')} x1="0" y1="0" x2="0" y2="1">
          {parada(0, '2', 0)}{parada(0.55, '2', 0.55)}{parada(1, '3', 0.9)}
        </linearGradient>
        <radialGradient id={id('corazon')} cx="0.5" cy="0.85" r="0.7">
          {parada(0, '3')}{parada(0.6, '3', 0.7)}{parada(1, '3', 0)}
        </radialGradient>
        <radialGradient id={id('halo')}>
          {parada(0.35, 'halo', 0.5)}{parada(1, 'halo', 0)}
        </radialGradient>
        {/* Las llamas de atrás del dios: doradas arriba, blancas abajo. */}
        <linearGradient id={id('lengua')} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="132">
          <stop offset="0.1" style={{ stopColor: 'var(--gym-oro)' }} />
          <stop offset="0.55" stopColor="#FFDC7A" />
          <stop offset="0.85" stopColor="#FFF1C8" />
          <stop offset="1" stopColor="#fff" />
        </linearGradient>
        <linearGradient id={id('lengua-2')} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="132">
          <stop offset="0.1" stopColor="#FFE594" />
          <stop offset="0.6" stopColor="#FFF4D6" />
          <stop offset="1" stopColor="#fff" />
        </linearGradient>
        {/* Uno solo para toda la nube (no por bolita): así se funden sin costuras. */}
        <linearGradient id={id('nube')} gradientUnits="userSpaceOnUse" x1="0" y1="102" x2="0" y2="138">
          <stop offset="0.25" stopColor="#fff" />
          <stop offset="1" style={{ stopColor: 'var(--gym-dios-nube)' }} />
        </linearGradient>
        {/* El contorno del dios: sin él, blanco sobre una tarjeta blanca se pierde. */}
        <filter id={id('contorno')} x="-10%" y="-10%" width="120%" height="120%">
          <feMorphology in="SourceAlpha" operator="dilate" radius="0.9" result="borde" />
          <feFlood style={{ floodColor: 'var(--chispa-sombra)' }} />
          <feComposite in2="borde" operator="in" />
          <feMerge><feMergeNode /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      {/* Halo y rayos, detrás de todo. */}
      {n >= 6 && <circle cx="60" cy={dios ? 64 : 72} r="62" fill={`url(#${id('halo')})`} />}
      {n >= 7 && (
        <g className="gym-rayos" stroke="var(--chispa-halo)" strokeWidth="3" strokeLinecap="round" opacity="0.7">
          {/* Solo la mitad de arriba: abajo se mezclarían con las piernas. */}
          {Array.from({ length: rayos }, (_, i) => {
            const a = Math.PI + ((i + 1) * Math.PI) / (rayos + 1)
            const c = Math.cos(a), si = Math.sin(a)
            return <line key={i} x1={60 + c * 50} y1={66 + si * 50} x2={60 + c * 60} y2={66 + si * 60} />
          })}
        </g>
      )}

      {n <= 4
        ? <Llamita n={n} suave={`url(#${id('suave')})`}>{llama}</Llamita>
        : (
          <Culturista n={n as NivelConCuerpo} contorno={dios ? `url(#${id('contorno')})` : undefined} nube={`url(#${id('nube')})`} suave={`url(#${id('suave')})`} recorte={`url(#${id('pierna')})`}>
            {llama}
          </Culturista>
        )}

      {chispas}
    </svg>
  )
}

/** Del 1 al 4: la llama es todo el cuerpo y los brazos le salen de los costados. */
function Llamita({ n, suave, children }: { n: number; suave: string; children: ReactNode }) {
  const f = FISICO[n as 1 | 2 | 3 | 4]!
  const brazo = (
    <g>
      <path
        d={f.flexiona ? BRAZO_FLEX : BRAZO_SUELTO}
        fill="none" stroke="var(--chispa-1)" strokeWidth={f.brazo} strokeLinecap="round" strokeLinejoin="round"
      />
      {f.biceps > 0 && <ellipse cx="106.5" cy={106 - f.biceps * 0.6} rx={f.biceps} ry={f.biceps * 0.78} fill="var(--chispa-1)" />}
      {/* Brillo del bíceps: se lee como músculo y no como bulto. */}
      {f.biceps >= 7 && <path d={`M102 ${104 - f.biceps * 0.75}q4.5 -3 9 0`} filter={suave} fill="none" stroke="var(--chispa-3)" strokeWidth="2.6" strokeLinecap="round" />}
      <circle cx={f.flexiona ? 115 : 106} cy={f.flexiona ? 85 : 123} r={f.brazo * 0.62} fill="var(--chispa-2)" />
    </g>
  )
  return (
    <>
      <ellipse cx="60" cy="133" rx={36 * f.tam + 8} ry="5" fill="var(--gym-sombra)" />
      <g transform={capa(f.tam)}>
        {/* Brazos detrás del cuerpo: salen de los costados. */}
        {brazo}
        <g transform={ESPEJO_X}>{brazo}</g>
        {children}
      </g>
    </>
  )
}

const BASE = 'var(--chispa-1)', LUZ = 'var(--chispa-luz)', SOMBRA = 'var(--chispa-sombra)', PUNO = 'var(--chispa-2)'
/** Línea nítida: solo donde vale la pena marcar un músculo (bíceps, borde del pectoral). */
const LINEA = { fill: 'none', stroke: SOMBRA, strokeWidth: 1.3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
/** Sombra suave: un trazo tenue y apenas difuminado; marca el músculo sin dibujarlo con línea dura. */
const HUECO = { fill: 'none', stroke: SOMBRA, strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round', opacity: 0.6 } as const
/** Un brillo hecho trazo, para lo alargado (antebrazos, trapecio). */
const BRILLO = { fill: 'none', stroke: LUZ, strokeWidth: 2.6, strokeLinecap: 'round' } as const

/**
 * Los brazos de cada pose, solo el izquierdo (el derecho es su espejo). Formas
 * rellenas en vez de trazos: así el bíceps tiene pico y el antebrazo se afina.
 * Las luces y sombras van dentro de `<g filter={s}>`, difuminadas.
 */
const brazos = (s: string): Record<Pose, ReactNode> => ({
  // Codos a la altura de los hombros y los puños arriba.
  dobleBiceps: (
    <g>
      <path d="M17 73 C15 65 14.5 58 16 50.5 L23.5 50.5 C24.5 58 24.5 65 23.5 73 Z" fill={BASE} />
      <g filter={s}><path d="M20.3 68 L19.9 56" {...BRILLO} /></g>
      <path d="M36 64.5 C33 56 22 54.5 18.5 62 L17.5 73.5 C24 77 31 76.5 36 75 Z" fill={BASE} />
      <g filter={s}>
        <ellipse cx="26.5" cy="62.2" rx="6" ry="3.8" fill={LUZ} />
        <path d="M20 71.5 C25 74 30.5 74 34.5 72.5" {...HUECO} />
      </g>
      <path d="M18.5 68 C24 71.5 30 71.5 35 69.5" {...LINEA} />
      <circle cx="19.8" cy="48.5" r="5.4" fill={PUNO} />
    </g>
  ),
  // Manos en la cintura y los codos hacia afuera: abre la espalda.
  dorsales: (
    <g>
      <path d="M37 71 C27 77 29 89 46 99 L50 86 Z" fill={BASE} />
      <g filter={s}><path d="M34 80.5 C35 88 40.5 93.5 46 96.5" {...HUECO} /></g>
      <path d="M36 65 C27 69 22 77 20.5 85 L28 89 C31 82 35 77.5 40 74 Z" fill={BASE} />
      <g filter={s}><ellipse cx="28.5" cy="75.5" rx="2.8" ry="4.8" transform="rotate(38 28.5 75.5)" fill={LUZ} /></g>
      <path d="M20.5 84 C26 92.5 36 98.5 45 101 L47 94.5 C40 93 32 89 28 82 Z" fill={BASE} />
      <g filter={s}><path d="M26.5 89.5 C31 93.5 37 95.8 42 96.6" {...BRILLO} /></g>
      <circle cx="46" cy="98" r="4.6" fill={PUNO} />
    </g>
  ),
  // "Más muscular": trapecios arriba, brazos adelante y los puños en el ombligo.
  masMuscular: (
    <g>
      <path d="M52 59 C45 52 37 57 35.5 64 L52 67 Z" fill={BASE} />
      <g filter={s}><path d="M49.5 59 C45 56.5 40.5 58.5 39 62" {...BRILLO} /></g>
      <path d="M35 65 C27 71 26.5 83 31.5 90.5 L40 88.5 C37.5 82 37.5 75 41 70 Z" fill={BASE} />
      <g filter={s}><ellipse cx="33.2" cy="78" rx="2.7" ry="5.8" transform="rotate(-8 33.2 78)" fill={LUZ} /></g>
      <path d="M31.5 88 C38 95.5 48 97.5 55 95.5 L55 89 C48 90.5 41.5 88.5 38.5 84 Z" fill={BASE} />
      <g filter={s}><path d="M35.5 90.5 C40 93.5 46 94.6 50.5 94.2" {...HUECO} /></g>
      <circle cx="55" cy="92.3" r="5" fill={PUNO} />
    </g>
  ),
  // Medita: brazos sueltos y las manos sobre las rodillas, en mudra.
  meditando: (
    <g>
      <path d="M35 65 C28 71 26.5 83 28.5 92 L36.5 92 C36 84 37 76 40.5 71 Z" fill={BASE} />
      <g filter={s}><ellipse cx="31.8" cy="78" rx="2.6" ry="6" fill={LUZ} /></g>
      <path d="M28.5 91.5 C27 98 27 104 28 110 L35.5 110 C36 104 36.5 98 36.5 91.5 Z" fill={BASE} />
      <g filter={s}><path d="M31.5 95 L31.3 103" {...BRILLO} /></g>
      {/* Brazalete y muñequera de oro. */}
      <path d="M28.6 85.2 L37.2 85.2 L37 88.6 L28.8 88.6 Z" fill="var(--gym-oro)" />
      <path d="M27.9 104.8 L35.9 104.8 L35.8 107.6 L28 107.6 Z" fill="var(--gym-oro)" />
      <circle cx="31.8" cy="111" r="4.6" fill={PUNO} />
      <circle cx="31.8" cy="111" r="1.6" {...LINEA} />
    </g>
  ),
})

/** El hombro izquierdo del dios: una bola grande con su brillo, por encima del brazo. */
const hombroDios = (s: string) => (
  <g>
    <circle cx="35" cy="69" r="9" fill={BASE} />
    <g filter={s}>
      <ellipse cx="33.4" cy="66.6" rx="4.8" ry="3.8" fill={LUZ} />
      <path d="M28.5 75.5 C32 78.4 37.5 79 41.8 77" {...HUECO} />
    </g>
  </g>
)

const MUSLO = 'M58.5 102 C58 110 56.5 116.5 55.2 121.5 L43.8 121.5 C40.8 114 41.3 106.5 44 101 Z'
const PANTORRILLA = 'M54.8 121.5 C55.8 126 54.8 129.8 53.6 132 L46 132 C43.6 129 43.1 125 44.5 121.5 Z'

/**
 * Pierna izquierda de pie: muslo con dos cabezas de cuádriceps, rodilla y
 * pantorrilla. La pierna es angosta y lo difuminado se saldría del borde: por
 * eso las luces van recortadas a su silueta (`recorte`).
 */
const piernaDePie = (s: string, recorte: string) => (
  <g>
    <path d={MUSLO} fill={BASE} />
    <path d={PANTORRILLA} fill={BASE} />
    <g clipPath={recorte}>
      <g filter={s}>
        <ellipse cx="47" cy="111.5" rx="2" ry="6" fill={LUZ} />
        <ellipse cx="53.4" cy="112" rx="1.8" ry="5.6" fill={LUZ} />
        <path d="M50.1 105 C49.8 110 50.1 114.5 50.8 119" {...HUECO} strokeWidth="2.4" />
        <path d="M44 122.6 Q50 125 56 122.6" {...HUECO} />
        <ellipse cx="47.6" cy="126.4" rx="1.5" ry="2.6" fill={LUZ} />
      </g>
    </g>
    <ellipse cx="49.8" cy="133" rx="6.2" ry="2.6" fill={PUNO} />
  </g>
)

/** Pierna izquierda cruzada, para meditar: el muslo hacia afuera y la canilla cruza adelante. */
const piernaCruzada = (s: string) => (
  <g>
    <path d="M58 100 C48 100 35 104 27.5 110.5 C25.5 115 29.5 119 35 117.5 C42.5 114.5 50.5 112.5 59 111.5 Z" fill={BASE} />
    <g filter={s}><path d="M35 109.6 C41 107 48 105.4 54 105.2" {...BRILLO} strokeWidth="3" /></g>
    <path d="M30 116.5 C42 121.5 58 122.5 72 118.5 L70.5 113.5 C58 117 44 116 34 112.5 Z" fill={BASE} />
    {/* La canilla cruza sobre el otro muslo, del mismo color: esta línea sí hace falta. */}
    <path d="M34 112.5 C44 116 58 117 70.5 113.5" {...LINEA} />
    <g filter={s}><path d="M37 117.4 C46 119.8 56 120.2 65 118.6" {...HUECO} /></g>
    <ellipse cx="72" cy="116.5" rx="4" ry="3.2" fill={PUNO} />
  </g>
)

/**
 * La nube del dios, hecha de bolitas, con un degradé de blanco arriba a
 * celeste abajo para que se lea esponjosa: atrás asoman unas más oscuras, el
 * dios se sienta sobre las del medio y a los costados flotan nubecitas sueltas.
 */
const PUFF_ATRAS: [number, number, number][] = [[18, 112, 10], [34, 106, 12], [86, 106, 12], [102, 112, 10]]
const PUFF_ASIENTO: [number, number, number][] = [
  [14, 124, 10], [28, 116, 13], [46, 111, 14], [64, 110, 15], [82, 113, 14], [98, 118, 12], [107, 126, 9],
]
/** Nubecitas sueltas a los costados. */
const PUFF_SUELTOS: [number, number, number][] = [[7, 97, 3.6], [12, 94, 4.6], [17.5, 97, 3.6], [101, 88, 3.4], [106, 85, 4.4], [111, 88, 3.4]]

function Nube({ puffs, relleno, contorno, base = false }: { puffs: [number, number, number][]; relleno: string; contorno?: string; base?: boolean }) {
  return (
    <g filter={contorno}>
      {base && <rect x="8" y="118" width="104" height="18" rx="8" fill={relleno} />}
      {puffs.map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={relleno} />)}
    </g>
  )
}

/** El short sigue la cadera: se abre sobre los muslos y cada pierna sube hacia la entrepierna. */
const SHORT = 'M46 98.5 L74 98.5 C75.5 101 78.5 104 79.8 110.5 Q80 112.3 78.5 112.5 L64.5 113.6 Q62.5 113.6 61.8 111.4 L60 106.5 L58.2 111.4 Q57.5 113.6 55.5 113.6 L41.5 112.5 Q40 112.3 40.2 110.5 C41.5 104 44.5 101 46 98.5 Z'

/** Short de competencia: pretina, franja blanca a cada lado y un brillo que le da volumen. */
function Short({ suave }: { suave: string }) {
  return (
    <g>
      <path d={SHORT} fill="var(--gym-azul)" />
      <rect x="46" y="98.5" width="28" height="2.6" fill="var(--gym-tinta)" opacity="0.3" />
      <g filter={suave} opacity="0.22" fill="#fff">
        <ellipse cx="50" cy="106" rx="4" ry="2.6" />
        <ellipse cx="70" cy="106" rx="4" ry="2.6" />
      </g>
      <path d="M45.6 101.4 C43.8 104.4 42.4 107.6 41.8 112.2 M74.4 101.4 C76.2 104.4 77.6 107.6 78.2 112.2" fill="none" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
    </g>
  )
}

/**
 * Del 5 al 9: la llama de cabeza sobre un cuerpo de culturista que posa.
 * Tres tonos planos: la base (--chispa-1), la luz sobre cada músculo y la
 * sombra que los separa. El 9 medita sentado sobre una nube.
 */
function Culturista({ n, contorno, nube, suave, recorte, children }: { n: NivelConCuerpo; contorno?: string; nube?: string; suave: string; recorte: string; children: ReactNode }) {
  const c = CULTURISTA[n]
  const ancho = `translate(60 0) scale(${c.ancho} 1) translate(-60 0)`
  const delante = c.pose === 'masMuscular' || c.pose === 'meditando'
  const brazo = brazos(suave)[c.pose]
  const ambos = <>{brazo}<g transform={ESPEJO_X}>{brazo}</g></>
  const pierna = c.pose === 'meditando' ? piernaCruzada(suave) : piernaDePie(suave, recorte)

  // Lo que se espeja del torso: hombro, pectoral y el costado. Solo el borde
  // de abajo del pectoral va en línea; el resto es luz y sombra difuminadas.
  const mitad = (
    <g>
      <circle cx="37.5" cy="69" r="7" fill={BASE} />
      <g filter={suave}>
        <circle cx="36.8" cy="67.2" r="3.8" fill={LUZ} />
        <path d="M32.5 73.5 C35 75.6 38.5 76 41.5 74.8" {...HUECO} />
        <path d="M41 71.5 C44 67.5 53.5 67.4 58.4 69 L58.4 77.6 C53.5 80.8 44.5 80 41 75.8 Z" fill={LUZ} />
        {/* El costado en sombra: serrato y oblicuo, sin rayitas. */}
        <path d="M42 82 C44 88 46.5 92 48.6 96" {...HUECO} strokeWidth="3.4" opacity="0.4" />
        <path d="M41 78.5 C45 82.5 53 83.6 58.6 81" {...HUECO} />
      </g>
      <path d="M39.5 76 C43.5 81.8 54 83.2 59.4 79" {...LINEA} />
    </g>
  )

  return (
    <g className={n >= 9 ? 'gym-flota' : undefined}>
      {/* De pie, una sombra en el piso; el dios se sienta sobre su nube. */}
      {n < 9 ? <ellipse cx="60" cy="134" rx={26 * c.ancho} ry="4.5" fill="var(--gym-sombra)" /> : (
        <>
          <Nube puffs={PUFF_SUELTOS} relleno={nube!} contorno={contorno} />
          <Nube puffs={PUFF_ATRAS} relleno="var(--gym-dios-nube-2)" contorno={contorno} />
          <Nube puffs={PUFF_ASIENTO} relleno={nube!} contorno={contorno} base />
          {/* Los pliegues de abajo: separan las bolitas sin cortarlas. */}
          <path d="M16 131 q7 -4.5 14 0 M44 133 q8 -5 16 0 M70 133 q8 -5 16 0 M94 130 q6 -4 12 0" fill="none" stroke="var(--gym-dios-nube)" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
      <g filter={contorno}>
        <g transform={ancho}>
          {pierna}
          <g transform={ESPEJO_X}>{pierna}</g>

          {/* "Más muscular" y meditar llevan los brazos delante; el resto, detrás. */}
          {!delante && ambos}

          {/* Torso: pecho ancho, cintura angosta y el cuello que sube a la cabeza. */}
          <path d="M60 61 C47 61 36.5 62.5 34 69 C32 76 38 84 46.5 96 L46.5 102 L73.5 102 L73.5 96 C82 84 88 76 86 69 C83.5 62.5 73 61 60 61 Z" fill={BASE} />
          {mitad}
          <g transform={ESPEJO_X}>{mitad}</g>
          <path d="M60 68.5 L60 80" {...LINEA} />
          {/* Abdominales: seis bloques de luz sobre una sombra suave, sin bordes duros. */}
          {c.abdominales && (
            <g filter={suave}>
              <rect x="52.8" y="82" width="14.4" height="16.8" rx="4" fill={SOMBRA} opacity="0.55" />
              {[83.2, 88.7, 94.2].map(y => (
                <g key={y} fill={LUZ}>
                  <rect x="53.8" y={y} width="5.6" height="4" rx="1.8" />
                  <rect x="60.6" y={y} width="5.6" height="4" rx="1.8" />
                </g>
              ))}
            </g>
          )}

          {/* Short de competencia; el dios lleva un paño dorado. */}
          {c.pose === 'meditando'
            ? <path d="M45.5 98.5 L74.5 98.5 L77 106 Q60 110 43 106 Z" fill="var(--gym-oro)" />
            : <Short suave={suave} />}
          {/* Cinturón de campeón, del 6 al 8. */}
          {n >= 6 && n <= 8 && (
            <g>
              <rect x="45" y="97" width="30" height="6" rx="2" fill="var(--gym-tinta)" />
              <ellipse cx="60" cy="100" rx="6.4" ry="5" fill="var(--gym-oro)" stroke="var(--gym-tinta)" strokeWidth="1.3" />
              <path d="M60 97l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3z" fill="#fff" />
            </g>
          )}

          {delante && ambos}
          {/* El dios tiene hombros de bola, más grandes que el brazo que les cuelga. */}
          {n >= 9 && <>{hombroDios(suave)}<g transform={ESPEJO_X}>{hombroDios(suave)}</g></>}
        </g>

        <g transform={CABEZA}>{children}</g>
      </g>

      {/* Aureola sobre la punta de la llama. */}
      {n >= 9 && <ellipse cx="63" cy="9" rx="12" ry="3.2" fill="none" stroke="var(--gym-oro)" strokeWidth="2.6" />}
    </g>
  )
}

/** La silueta de la llama, sin más: la marca de un día entrenado en la tira de días. */
export function Chispita({ className = '', color = 'currentColor' }: { className?: string; color?: string }) {
  return (
    <svg viewBox="16 6 90 128" className={className} aria-hidden>
      <path d={LLAMA} fill={color} />
    </svg>
  )
}

export type TipoLlama = 'hecho' | 'pendiente' | 'perdido' | 'futuro' | 'previo'

/**
 * La llamita de un día. Lleva los colores de Chispa en el nivel de la racha
 * (amarilla al principio, roja, morada, blanca) y el mismo degradé de su
 * cabeza. Las hechas crecen y se llenan de capas según cuántos días van en la
 * semana: la quinta arde mucho más que la primera.
 */
export function Llama({ tipo, orden = 1, nivel = 1, className = '' }: { tipo: TipoLlama; orden?: number; nivel?: number; className?: string }) {
  const uid = useId()
  const colores = paletaDe(Math.max(1, nivel))
  // Las del dios son blancas: el borde dorado las separa de los días que faltan.
  const dios = nivel >= NIVEL_MAXIMO
  const borde = dios ? 'var(--gym-oro)' : 'var(--chispa-sombra)'
  if (tipo !== 'hecho') {
    const estilo = {
      pendiente: { fill: 'none', stroke: borde, dash: '7 6' },
      futuro: { fill: 'none', stroke: 'var(--gym-borde-fuerte)', dash: undefined },
      previo: { fill: 'none', stroke: 'var(--gym-borde)', dash: undefined },
      perdido: { fill: 'var(--gym-brasa)', stroke: 'none', dash: undefined },
    }[tipo]
    return (
      <svg viewBox="0 0 120 140" style={colores} className={`${className} ${tipo === 'pendiente' ? 'gym-late' : ''}`} aria-hidden>
        <path d={LLAMA} transform={capa(0.78)} fill={estilo.fill} stroke={estilo.stroke} strokeWidth="9" strokeDasharray={estilo.dash} strokeLinejoin="round" />
      </svg>
    )
  }

  const k = Math.min(orden, 5)
  const id = (x: string) => `${uid}-${x}`
  const color = (offset: number, c: string, opacidad = 1) => (
    <stop offset={offset} style={{ stopColor: `var(--chispa-${c})`, stopOpacity: opacidad }} />
  )
  return (
    <svg viewBox="0 0 120 140" style={colores} className={className} aria-hidden>
      <defs>
        <radialGradient id={id('llama')} cx="0.5" cy="0.9" r="0.95" fx="0.5" fy="0.95">
          {color(0, '3')}{color(0.42, '2')}{color(1, '1')}
        </radialGradient>
        <linearGradient id={id('medio')} x1="0" y1="0" x2="0" y2="1">
          {color(0, '2', 0)}{color(0.55, '2', 0.55)}{color(1, '3', 0.9)}
        </linearGradient>
        <radialGradient id={id('corazon')} cx="0.5" cy="0.85" r="0.7">
          {color(0, '3')}{color(0.6, '3', 0.7)}{color(1, '3', 0)}
        </radialGradient>
      </defs>
      <g className={k >= 3 ? 'gym-flama' : undefined}>
        <g transform={capa(0.62 + k * 0.076)}>
          <path
            d={LLAMA} fill={`url(#${id('llama')})`}
            stroke={dios ? borde : undefined} strokeWidth={dios ? 7 : undefined} strokeLinejoin="round"
          />
          {k >= 2 && <path d={LLAMA} transform={capa(0.72)} fill={`url(#${id('medio')})`} />}
          {k >= 4 && <path d={LLAMA} transform={capa(0.48)} fill={`url(#${id('corazon')})`} />}
        </g>
      </g>
    </svg>
  )
}
