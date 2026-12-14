import { useId, type CSSProperties, type ReactNode } from 'react'

/**
 * El fuego de la racha: la mascota (Chispa) y las llamitas de la semana.
 *
 * Es el único lugar de la app con naranja y amarillo: un fuego solo en rojo se
 * lee como alerta, no como fuego. Los tonos viven en theme.css (--gym-fuego-*).
 */

/** Silueta de llama: una lengua a la izquierda y la punta alta a la derecha. */
const LLAMA = 'M60 132C31 132 16 112 19 88C21 70 33 60 37 42C45 53 48 61 50 67C52 46 61 26 73 8C75 31 89 43 96 59C104 76 104 93 100 105C95 122 82 132 60 132Z'
/** La del dios: tres lenguas, la del medio la más alta (como una llama de gas). */
const LLAMA_3 = 'M60 132C31 132 16 112 19 88C20.5 72 28 60 31 41C39 51 43 59 45 66C47 44 53 25 60 5C67 25 73 44 75 66C77 59 81 51 89 41C92 60 99.5 72 101 88C104 112 89 132 60 132Z'
/** La silueta según el nivel: tres lenguas para el dios, dos para el resto. */
const siluetaDe = (n: number) => (n >= 9 ? LLAMA_3 : LLAMA)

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

type Pose = 'dobleBiceps' | 'dorsales' | 'masMuscular' | 'mensPhysique'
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
  8: { pose: 'mensPhysique', ancho: 1.08, abdominales: true },
  9: { pose: 'masMuscular', ancho: 1.18, abdominales: true },
}

export const NIVEL_MAXIMO = 9

const ESPEJO_X = 'matrix(-1 0 0 1 120 0)'

/**
 * Los colores de Chispa según la racha. Todo el dibujo usa --chispa-*, y cada
 * paleta los apunta a los tonos de theme.css:
 *   sol    (1 a 13 días)    amarillo y naranja claro: recién se enciende.
 *   fuego  (14 a 99 días)   el fuego rojo y naranja.
 *   morado (100 a 364 días) el fuego que ya no es de este mundo.
 *   dios   (365 días o más) celeste, como una llama de gas, con tres lenguas.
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
  '--chispa-halo': p === 'dios' ? 'var(--gym-dios-halo)' : `var(--gym-${p}-3)`,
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
 *   y rayos · 8 fuego morado, lentes de sol y la pose de Men's Physique
 *   9 un año: blanco, el más musculoso, con lentes y la pose "más muscular".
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
  const silueta = siluetaDe(n)
  /** Lentes de sol desde el 8: tapan los ojos, así que no van cejas ni vincha. */
  const lentes = n >= 8
  const rayos = dios ? 9 : 7

  /** La llama con cara: el cuerpo entero hasta el 4, la cabeza desde el 5. */
  const llama = (
    <>
      {/* Degradés en vez de capas planas: más claro abajo, donde arde más. */}
      <g className="gym-flama">
        {/* El dios arde más: la misma llama, repetida más grande detrás, en celeste más claro. */}
        {dios && <path d={silueta} transform={agranda(1.34, 1.1)} fill={`url(#${id('lengua')})`} />}
        {dios && <path d={silueta} transform={agranda(1.16, 1.05)} fill={`url(#${id('lengua-2')})`} />}
        <path
          d={silueta} fill={`url(#${id('llama')})`}
          stroke={dios ? 'var(--chispa-sombra)' : undefined} strokeWidth={dios ? 2.6 : undefined} strokeLinejoin="round"
        />
        {/* La animación va en un <g> propio: un transform de CSS pisaría el del atributo. */}
        <g className="gym-flama-2"><path d={silueta} transform={capa(0.72)} fill={`url(#${id('medio')})`} /></g>
        {n >= 2 && <g className="gym-flama-3"><path d={silueta} transform={capa(0.48)} fill={`url(#${id('corazon')})`} /></g>}
      </g>

      {/* Vincha de entrenar, recortada a la silueta de la llama. Con lentes ya no la usa. */}
      {n >= 3 && !lentes && (
        <g>
          <g clipPath={`url(#${clip})`}>
            <path d="M10 79 Q60 71 110 79 L110 88 Q60 80 10 88 Z" fill="var(--gym-azul)" />
            <path d="M10 82.5 Q60 74.5 110 82.5" fill="none" stroke="#fff" strokeWidth="1.6" opacity="0.85" />
          </g>
          {/* Las puntas del nudo, al costado. */}
          <path d="M22 81 l-11 -7 l1 9 Z M22 84 l-12 3 l5 6 Z" fill="var(--gym-azul)" />
        </g>
      )}

      {/* Cara: ojos grandes y redondos. Desde el 8 los tapan unos lentes de sol. */}
      {lentes ? (
        <g>
          {/* Montura: una barra arriba que hace de ceja, dos lentes anchos y el puente. */}
          <path d="M35.5 91.5 Q60 88 84.5 91.5 L84 95 Q60 92 36 95 Z" fill="var(--gym-tinta)" />
          <path d="M37.5 93.5 L57 93.5 Q57.5 104 50.5 106.6 Q42 108.6 38.6 101.5 Z M82.5 93.5 L63 93.5 Q62.5 104 69.5 106.6 Q78 108.6 81.4 101.5 Z" fill="var(--gym-tinta)" />
          <path d="M56 95.5 Q60 93.6 64 95.5" fill="none" stroke="var(--gym-tinta)" strokeWidth="2.4" />
          {/* El reflejo en diagonal: lo que hace que se lean como vidrio. */}
          <path d="M42 96.5 L46.5 96.5 L41.8 103.4 Q40.5 101.5 40.2 99.4 Z M66.5 96.5 L71 96.5 L66.4 103.6 Q65 102 64.6 99.6 Z" fill="#fff" opacity="0.55" />
        </g>
      ) : (
        <g className="gym-ojos">
          <ellipse cx="49" cy="100" rx="5.5" ry="7" fill="var(--gym-tinta)" />
          <ellipse cx="71" cy="100" rx="5.5" ry="7" fill="var(--gym-tinta)" />
          <circle cx="51" cy="97" r="2" fill="#fff" />
          <circle cx="73" cy="97" r="2" fill="#fff" />
        </g>
      )}
      {n >= 3 && !lentes && (
        <path d="M41 89.5 L55 92.5 M79 89.5 L65 92.5" fill="none" stroke="var(--gym-tinta)" strokeWidth="3" strokeLinecap="round" />
      )}
      {/* Con lentes sonríe de costado, canchero. */}
      <path d={lentes ? 'M50 113q9 6 19 -2' : n >= 3 ? 'M50 111q10 11 20 0' : 'M52 112q8 6 16 0'} fill="none" stroke="var(--gym-tinta)" strokeWidth="3.2" strokeLinecap="round" />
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
        <clipPath id={clip}><path d={silueta} /></clipPath>
        {/* Difumina luces y sombras del cuerpo. En espacio de usuario: un trazo recto tiene
            caja de alto cero, y con la caja del objeto el filtro no se dibujaría. */}
        <filter id={id('suave')} filterUnits="userSpaceOnUse" x="-20" y="-20" width="160" height="180"><feGaussianBlur stdDeviation="0.5" /></filter>
        <clipPath id={id('pierna')}><path d={MUSLO} /><path d={PANTORRILLA} /></clipPath>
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
        {/* Las llamas de atrás del dios: celestes arriba, casi blancas abajo. */}
        <linearGradient id={id('lengua')} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="132">
          <stop offset="0.1" style={{ stopColor: 'var(--gym-dios-1)' }} />
          <stop offset="0.6" style={{ stopColor: 'var(--gym-dios-luz)' }} />
          <stop offset="1" style={{ stopColor: 'var(--gym-dios-3)' }} />
        </linearGradient>
        <linearGradient id={id('lengua-2')} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="132">
          <stop offset="0.1" style={{ stopColor: 'var(--gym-dios-luz)' }} />
          <stop offset="1" style={{ stopColor: 'var(--gym-dios-3)' }} />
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
          <Culturista n={n as NivelConCuerpo} contorno={dios ? `url(#${id('contorno')})` : undefined} suave={`url(#${id('suave')})`} recorte={`url(#${id('pierna')})`}>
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
const brazos = (s: string): Record<Exclude<Pose, 'mensPhysique'> | 'cintura', ReactNode> => ({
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
  // Brazo grueso: tríceps abultado hacia afuera y bíceps adelante, separados.
  masMuscular: (
    <g>
      <path d="M52 59 C45 52 37 57 35.5 64 L52 67 Z" fill={BASE} />
      <g filter={s}><path d="M49.5 59 C45 56.5 40.5 58.5 39 62" {...BRILLO} /></g>
      <path d="M35 64 C24.5 68 21.5 79 23.6 87.5 C25 90.5 29 91.5 33 90.6 L40.3 87.2 C36.4 82.5 36.2 75.5 41 70 Z" fill={BASE} />
      <g filter={s}>
        <ellipse cx="33.6" cy="78.2" rx="3.6" ry="6.6" transform="rotate(-6 33.6 78.2)" fill={LUZ} />
        <ellipse cx="26.2" cy="79.5" rx="1.9" ry="5.2" transform="rotate(8 26.2 79.5)" fill={LUZ} />
        <path d="M30.2 70.5 C28.6 76 28.8 82 30.4 86.5" {...HUECO} />
      </g>
      {/* El antebrazo nace sobre el borde de afuera del brazo y sigue su curva: así el
          codo queda redondo, sin escalón, y no corta el brillo del bíceps. */}
      <path d="M23 82.2 C23.4 92.5 33 97.8 46 97.8 C49.5 97.8 52.5 97 55 95.5 L55 89 C49.5 90.6 44 90 40.3 87.2 C36 86.8 28 86 23 82.2 Z" fill={BASE} />
      <g filter={s}>
        <path d="M27.5 89.5 C30.5 93 35 95 40 95.6" {...BRILLO} />
        <path d="M35.5 90.5 C40 93.5 46 94.6 50.5 94.2" {...HUECO} />
      </g>
      {/* Bordes de adentro: el del brazo baja hasta el codo y el del antebrazo
          termina justo ahí, en un solo pliegue. */}
      <path d="M41 70 C36.4 75.5 36.4 82.5 40.3 87.2 C44 90 49.5 90.6 55 89" {...LINEA} />
      <circle cx="55" cy="92.3" r="5" fill={PUNO} />
    </g>
  ),
  // Men's Physique, la mano en la cintura: como "dorsales", pero con más brazo.
  cintura: (
    <g>
      <path d="M37 71 C27 77 29 89 46 99 L50 86 Z" fill={BASE} />
      <g filter={s}><path d="M34 80.5 C35 88 40.5 93.5 46 96.5" {...HUECO} /></g>
      <path d="M37 64 C27 66 19 74 16.5 85 C17 88.5 20.5 91 24.5 90.8 L28.5 90 C31 84 35.5 79.5 41 75.5 Z" fill={BASE} />
      <g filter={s}>
        <ellipse cx="29.4" cy="76.4" rx="3.4" ry="6.6" transform="rotate(40 29.4 76.4)" fill={LUZ} />
        <ellipse cx="21.2" cy="82" rx="1.9" ry="5" transform="rotate(30 21.2 82)" fill={LUZ} />
        <path d="M33.5 69.5 C28 73 24.5 79 23.5 87" {...HUECO} />
      </g>
      <path d="M17 85 C22 94.5 34 99.5 45 101.5 L47 94.5 C40 93 32 89.5 28.5 84 Z" fill={BASE} />
      <path d="M28.5 84 C32 89.5 40 93 47 94.5" {...LINEA} />
      <g filter={s}><path d="M23.5 90.5 C29 95 36 97.6 42 98.4" {...BRILLO} /></g>
      <circle cx="46" cy="98" r="4.6" fill={PUNO} />
    </g>
  ),
})

/**
 * El brazo suelto del Men's Physique: cae relajado y un poco abierto, con la
 * mano abierta a la altura de la cadera. El otro brazo va con la mano en la
 * cintura (`cintura`), así que esta pose no es simétrica.
 */
const brazoSuelto = (s: string) => (
  <g>
    <path d="M35 63 C24 66 20 77 22.5 87 C25 90.5 31 91 34.5 88.5 C37.5 82 38 75 41 69.5 Z" fill={BASE} />
    <g filter={s}>
      <ellipse cx="32.4" cy="77.5" rx="3.4" ry="6.6" transform="rotate(8 32.4 77.5)" fill={LUZ} />
      <ellipse cx="25" cy="78.5" rx="1.9" ry="5.4" transform="rotate(6 25 78.5)" fill={LUZ} />
      <path d="M29 70 C27.4 76 27.5 82 29 87" {...HUECO} />
    </g>
    <path d="M22.8 86 C21.5 92 22.2 98 24.2 103 L31.4 103 C32 97 33.5 91.5 34.6 88 Z" fill={BASE} />
    <g filter={s}><path d="M26.8 91 L26.5 99" {...BRILLO} /></g>
    <ellipse cx="27.8" cy="106.5" rx="3.8" ry="5.2" fill={PUNO} />
  </g>
)

/** El hombro izquierdo del dios: una bola grande con su brillo, por encima del brazo. */
const hombroDios = (s: string) => (
  <g>
    <circle cx="34.5" cy="67.5" r="8" fill={BASE} />
    <g filter={s}>
      <ellipse cx="33" cy="65.4" rx="4.4" ry="3.4" fill={LUZ} />
      <path d="M28.4 73 C31.8 75.6 37 76 41 74.2" {...HUECO} />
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
 * sombra que los separa.
 */
function Culturista({ n, contorno, suave, recorte, children }: { n: NivelConCuerpo; contorno?: string; suave: string; recorte: string; children: ReactNode }) {
  const c = CULTURISTA[n]
  const ancho = `translate(60 0) scale(${c.ancho} 1) translate(-60 0)`
  const delante = c.pose === 'masMuscular'
  const brazo = brazos(suave)[c.pose === 'mensPhysique' ? 'cintura' : c.pose]
  // Men's Physique: la mano izquierda en la cintura y el brazo derecho suelto.
  const ambos = <>{brazo}<g transform={ESPEJO_X}>{c.pose === 'mensPhysique' ? brazoSuelto(suave) : brazo}</g></>
  const pierna = piernaDePie(suave, recorte)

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
    <g>
      <ellipse cx="60" cy="134" rx={26 * c.ancho} ry="4.5" fill="var(--gym-sombra)" />
      <g filter={contorno}>
        <g transform={ancho}>
          {pierna}
          <g transform={ESPEJO_X}>{pierna}</g>

          {/* "Más muscular" lleva los brazos delante del torso; el resto, detrás. */}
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

          <Short suave={suave} />
          {/* Cinturón de campeón, del 6 en adelante. */}
          {n >= 6 && (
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

export type TipoLlama = 'hecho' | 'pendiente' | 'perdido' | 'futuro' | 'previo' | 'salvado'

/**
 * La llamita de un día. Lleva los colores de Chispa en el nivel de la racha
 * (amarilla al principio, roja, morada, blanca) y el mismo degradé de su
 * cabeza. Las hechas crecen y se llenan de capas según cuántos días van en la
 * semana: la quinta arde mucho más que la primera.
 */
export function Llama({ tipo, orden = 1, nivel = 1, className = '' }: { tipo: TipoLlama; orden?: number; nivel?: number; className?: string }) {
  const uid = useId()
  const colores = paletaDe(Math.max(1, nivel))
  // Las del dios llevan sus tres lenguas.
  const silueta = siluetaDe(nivel)
  const borde = 'var(--chispa-sombra)'
  // Un día salvado con una vida: el corazón ocupa el lugar de la llama.
  if (tipo === 'salvado') {
    return (
      <svg viewBox="0 0 120 140" className={className} aria-hidden>
        <g transform="translate(60 92) scale(3.2) translate(-12 -12.5)"><path d={CORAZON} fill="var(--gym-rojo)" /></g>
      </svg>
    )
  }
  if (tipo !== 'hecho') {
    const estilo = {
      pendiente: { fill: 'none', stroke: borde, dash: '7 6' },
      futuro: { fill: 'none', stroke: 'var(--gym-borde-fuerte)', dash: undefined },
      previo: { fill: 'none', stroke: 'var(--gym-borde)', dash: undefined },
      perdido: { fill: 'var(--gym-brasa)', stroke: 'none', dash: undefined },
    }[tipo]
    return (
      <svg viewBox="0 0 120 140" style={colores} className={`${className} ${tipo === 'pendiente' ? 'gym-late' : ''}`} aria-hidden>
        <path d={silueta} transform={capa(0.78)} fill={estilo.fill} stroke={estilo.stroke} strokeWidth="9" strokeDasharray={estilo.dash} strokeLinejoin="round" />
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
          <path d={silueta} fill={`url(#${id('llama')})`} />
          {k >= 2 && <path d={silueta} transform={capa(0.72)} fill={`url(#${id('medio')})`} />}
          {k >= 4 && <path d={silueta} transform={capa(0.48)} fill={`url(#${id('corazon')})`} />}
        </g>
      </g>
    </svg>
  )
}

/** Un corazón, en una caja de 24 × 24. */
const CORAZON = 'M12 21C12 21 3.6 15.9 2.3 10.5 1.4 6.9 3.7 4 6.9 4 9 4 10.7 5.2 12 7 13.3 5.2 15 4 17.1 4 20.3 4 22.6 6.9 21.7 10.5 20.4 15.9 12 21 12 21Z'

/** Una vida: llena (roja, con brillo) o vacía (solo el contorno). */
export function Corazon({ lleno = true, className = '' }: { lleno?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      {lleno ? (
        <>
          <path d={CORAZON} fill="var(--gym-rojo)" />
          <path d="M6.4 7.6C5.6 8.2 5.2 9.2 5.4 10.2" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
        </>
      ) : (
        <path d={CORAZON} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      )}
    </svg>
  )
}

/** Las vidas guardadas: tantos corazones como el máximo, llenos los que hay. */
export function Vidas({ n, max, className = '', vacio = 'text-[var(--gym-borde-fuerte)]' }: { n: number; max: number; className?: string; vacio?: string }) {
  return (
    <span className={`flex items-center gap-1 ${className}`} role="img" aria-label={`${n} de ${max} vidas`}>
      {Array.from({ length: max }, (_, i) => (
        <Corazon key={i} lleno={i < n} className={`h-[22px] w-[22px] ${i < n ? '' : vacio}`} />
      ))}
    </span>
  )
}
