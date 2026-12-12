/**
 * La marca de Gym para los íconos de instalación (180 de iOS, 192 y 512 del
 * manifest), en un solo lugar para que las tres medidas sean el mismo dibujo.
 *
 * El encabezado de la app en chico: azul con el corte diagonal más claro, una
 * barra con discos en blanco y el acento rojo inclinado. Trazos gruesos porque
 * a 60px un detalle fino desaparece; cuadrado a sangre porque iOS pone su
 * propia máscara.
 */

export const AZUL = '#1A3EC8'
export const AZUL_CLARO = '#2A50DC'
export const ROJO = '#E0302B'

export function IconMark({ size }: { size: number }) {
  return (
    <div style={{ width: size, height: size, display: 'flex', background: AZUL }}>
      <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
        <path d="M58 0 L82 0 L58 100 L34 100 Z" fill={AZUL_CLARO} />
        <rect x="12" y="47" width="76" height="6" rx="3" fill="#FFFFFF" />
        <rect x="22" y="31" width="10" height="38" rx="3" fill="#FFFFFF" />
        <rect x="14" y="38" width="7" height="24" rx="2.5" fill="#FFFFFF" />
        <rect x="68" y="31" width="10" height="38" rx="3" fill="#FFFFFF" />
        <rect x="79" y="38" width="7" height="24" rx="2.5" fill="#FFFFFF" />
        <path d="M66 80 L92 80 L89 87 L63 87 Z" fill={ROJO} />
      </svg>
    </div>
  )
}
