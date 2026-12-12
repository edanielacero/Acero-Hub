/**
 * El fuego de la racha: la mascota (Chispa) y las llamitas de la semana.
 *
 * Es el único lugar de la app con naranja y amarillo: un fuego solo en rojo se
 * lee como alerta, no como fuego. Los tonos viven en theme.css (--gym-fuego-*).
 */

/** Silueta de llama: una lengua a la izquierda y la punta alta a la derecha. */
const LLAMA = 'M60 132C31 132 16 112 19 88C21 70 33 60 37 42C45 53 48 61 50 67C52 46 61 26 73 8C75 31 89 43 96 59C104 76 104 93 100 105C95 122 82 132 60 132Z'

/** La misma silueta, achicada hacia la base: así las capas quedan apoyadas. */
const capa = (k: number) => `translate(60 132) scale(${k}) translate(-60 -132)`

/**
 * Chispa. `nivel` 0 es una brasa apagada que duerme; de 1 a 4 la llama crece,
 * suma capas y, arriba de todo, chispas que saltan.
 */
export function Mascota({ nivel, className = '' }: { nivel: number; className?: string }) {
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

  // Más racha, más llama: el cuerpo crece y la cara sube con él.
  const tam = [0, 0.72, 0.84, 0.94, 1][nivel]
  return (
    <svg viewBox="0 0 120 140" className={className} role="img" aria-label={`Chispa, encendida (nivel ${nivel})`}>
      <ellipse cx="60" cy="133" rx={34 * tam + 6} ry="5" fill="var(--gym-sombra)" />
      <g transform={capa(tam)}>
        <g className="gym-flama">
          <path d={LLAMA} fill="var(--gym-fuego-1)" />
          {/* La animación va en un <g> propio: un transform de CSS pisaría el del atributo. */}
          <g className="gym-flama-2"><path d={LLAMA} transform={capa(0.76)} fill="var(--gym-fuego-2)" /></g>
          {nivel >= 2 && <g className="gym-flama-3"><path d={LLAMA} transform={capa(0.5)} fill="var(--gym-fuego-3)" /></g>}
        </g>
        {/* Cara */}
        <g className="gym-ojos">
          <ellipse cx="49" cy="100" rx="5.5" ry="7" fill="var(--gym-tinta)" />
          <ellipse cx="71" cy="100" rx="5.5" ry="7" fill="var(--gym-tinta)" />
          <circle cx="51" cy="97" r="2" fill="#fff" />
          <circle cx="73" cy="97" r="2" fill="#fff" />
        </g>
        <path d={nivel >= 3 ? 'M50 111q10 11 20 0' : 'M52 112q8 6 16 0'} fill="none" stroke="var(--gym-tinta)" strokeWidth="3.2" strokeLinecap="round" />
      </g>
      {nivel >= 4 && (
        <g fill="var(--gym-fuego-3)">
          <circle className="gym-chispa" cx="18" cy="52" r="3.5" />
          <circle className="gym-chispa gym-chispa-2" cx="104" cy="36" r="3" />
          <circle className="gym-chispa gym-chispa-3" cx="96" cy="84" r="2.5" />
        </g>
      )}
    </svg>
  )
}

export type TipoLlama = 'hecho' | 'pendiente' | 'perdido' | 'futuro' | 'previo'

/**
 * La llamita de un día. Las hechas crecen y se llenan de capas según cuántos
 * días van en la semana: la quinta arde mucho más que la primera.
 */
export function Llama({ tipo, orden = 1, className = '' }: { tipo: TipoLlama; orden?: number; className?: string }) {
  if (tipo !== 'hecho') {
    const estilo = {
      pendiente: { fill: 'none', stroke: 'var(--gym-rojo)', dash: '7 6' },
      futuro: { fill: 'none', stroke: 'var(--gym-borde-fuerte)', dash: undefined },
      previo: { fill: 'none', stroke: 'var(--gym-borde)', dash: undefined },
      perdido: { fill: 'var(--gym-brasa)', stroke: 'none', dash: undefined },
    }[tipo]
    return (
      <svg viewBox="0 0 120 140" className={`${className} ${tipo === 'pendiente' ? 'gym-late' : ''}`} aria-hidden>
        <path d={LLAMA} transform={capa(0.78)} fill={estilo.fill} stroke={estilo.stroke} strokeWidth="9" strokeDasharray={estilo.dash} strokeLinejoin="round" />
      </svg>
    )
  }

  const k = Math.min(orden, 5)
  return (
    <svg viewBox="0 0 120 140" className={className} aria-hidden>
      <g className={k >= 3 ? 'gym-flama' : undefined}>
        <g transform={capa(0.62 + k * 0.076)}>
          <path d={LLAMA} fill="var(--gym-fuego-1)" />
          {k >= 2 && <path d={LLAMA} transform={capa(0.7)} fill="var(--gym-fuego-2)" />}
          {k >= 4 && <path d={LLAMA} transform={capa(0.42)} fill="var(--gym-fuego-3)" />}
        </g>
      </g>
    </svg>
  )
}
