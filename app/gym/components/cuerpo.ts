/**
 * Las formas del mapa muscular, en un lienzo de 100 × 200. Solo la mitad
 * derecha: la izquierda es su espejo (x → 100 − x), así la figura sale
 * simétrica sin duplicar trazos.
 *
 * Dos vistas: de frente y de espaldas. Cada forma dice qué músculo es; cuáles
 * se pintan de rojo y desde qué lado lo decide `musculosDe()` por el nombre
 * del ejercicio.
 */

import type { Musculo } from '@/lib/gym/calc'

export interface Forma {
  d: string
  musculo: Musculo
}

/** Contorno del cuerpo (media figura), igual de frente y de espaldas. */
export const SILUETA = [
  'M50 28',
  'C54 28 56 30 56 33',
  'C61 35 66 37 70 39',
  'C76 41 80 47 80 55',
  'C81 64 81 72 80 80',
  'C80 84 81 86 82 90',
  'C84 98 84 106 82 114',
  'C83 120 84 126 81 130',
  'C78 132 75 130 75 126',
  'C75 121 75 118 74 114',
  'C72 106 71 98 71 92',
  'C70 86 70 82 69 78',
  'C68 72 68 66 67 62',
  'C66 70 65 80 64 92',
  'C64 98 66 104 67 110',
  'C68 124 68 140 65 154',
  'C64 158 64 162 65 168',
  'C66 178 63 186 60 192',
  'C62 194 63 197 61 199',
  'L53 199',
  'C53 195 54 192 54 189',
  'C53 180 52 172 53 164',
  'C53 160 53 158 52 154',
  'C51 140 51 128 50 120',
  'Z',
].join(' ')

const DELTOIDE = 'M68 40 C74 40 79 45 79 53 C79 57 77 59 75 60 C72 56 69 50 66 44 C66 42 67 41 68 40 Z'
const BRAZO = 'M69 61 C73 60 77 64 78 70 C78 76 77 80 74 81 C71 79 69 74 68 68 C68 65 68 63 69 61 Z'
const ANTEBRAZO = 'M72 90 C76 89 80 94 81 102 C82 108 80 112 77 112 C74 108 72 100 72 94 Z'

export const FRENTE: Forma[] = [
  { d: 'M51 40 C57 38 64 39 68 44 C70 49 69 55 66 58 C62 62 56 62 51 61 Z', musculo: 'pecho' },
  { d: DELTOIDE, musculo: 'deltoide' },
  { d: BRAZO, musculo: 'biceps' },
  { d: ANTEBRAZO, musculo: 'antebrazo' },
  // Abdomen en tres filas, y el oblicuo al costado.
  { d: 'M51.5 64 h6 a2 2 0 0 1 2 2 v5 a2 2 0 0 1 -2 2 h-6 Z', musculo: 'abdomen' },
  { d: 'M51.5 75 h6 a2 2 0 0 1 2 2 v5 a2 2 0 0 1 -2 2 h-6 Z', musculo: 'abdomen' },
  { d: 'M51.5 86 h6 a2 2 0 0 1 2 2 v6 a2 2 0 0 1 -2 2 h-6 Z', musculo: 'abdomen' },
  { d: 'M61 65 C63 72 63.5 81 63 90 C62.5 94 61.5 97 60.5 99 C60 88 60 76 61 65 Z', musculo: 'oblicuo' },
  // Cuádriceps y la pantorrilla vista de frente.
  { d: 'M52 118 C57 112 64 112 66 120 C67 132 65 146 61 154 C57 154 54 150 53 144 C52 134 52 126 52 118 Z', musculo: 'cuadriceps' },
  { d: 'M56 164 C60 162 64 166 64 174 C64 182 61 188 58 188 C56 184 55 176 55 170 Z', musculo: 'gemelo' },
]

export const ESPALDA: Forma[] = [
  // Trapecio, dorsal ancho y lumbares: la espalda.
  { d: 'M50 30 C54 31 58 35 66 39 C62 44 58 50 55 57 C53 61 51 63 50 65 Z', musculo: 'trapecio' },
  { d: 'M56 59 C60 53 64 51 67 56 C67 66 66 78 63 88 C60 94 56 97 52 99 L52 74 C53 68 54 63 56 59 Z', musculo: 'dorsal' },
  { d: 'M50.5 70 h3 a1.5 1.5 0 0 1 1.5 1.5 v26 a1.5 1.5 0 0 1 -1.5 1.5 h-3 Z', musculo: 'lumbar' },
  { d: DELTOIDE, musculo: 'deltoide' },
  { d: BRAZO, musculo: 'triceps' },
  { d: ANTEBRAZO, musculo: 'antebrazo' },
  // Glúteo, isquios y gemelo.
  { d: 'M51 104 C57 101 64 103 66 110 C67 117 63 122 57 122 C53 122 51 120 51 116 Z', musculo: 'gluteo' },
  { d: 'M52 125 C57 122 64 123 65 131 C66 141 63 150 60 154 C56 152 53 146 52 138 Z', musculo: 'isquios' },
  { d: 'M56 160 C61 158 65 163 65 171 C65 179 61 184 58 184 C55 180 54 172 55 166 Z', musculo: 'gemelo' },
]
