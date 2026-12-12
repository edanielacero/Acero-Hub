/**
 * El manifest de Gym. Va como ruta de la mini-app y no en `app/manifest.ts`,
 * que se inyectaría en todo el Hub; lo enlaza solo app/gym/layout.tsx.
 */
export function GET() {
  return Response.json(
    {
      name: 'Gym',
      short_name: 'Gym',
      description: 'Rutina semanal, registro de series y progreso',
      start_url: '/gym',
      scope: '/gym',
      display: 'standalone',
      background_color: '#1A3EC8',
      theme_color: '#FFFFFF',
      lang: 'es',
      icons: [
        { src: '/gym/icon-180', sizes: '180x180', type: 'image/png', purpose: 'any' },
        { src: '/gym/icon-192', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/gym/icon-512', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/gym/icon-512', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    { headers: { 'Content-Type': 'application/manifest+json' } },
  )
}
