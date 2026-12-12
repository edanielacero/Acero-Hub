import { Screens } from '../screens'
import { SCREEN_PATHS } from '../screens/paths'

/**
 * La única ruta de la mini-app. Las pantallas se resuelven en el cliente
 * (ver ../router.tsx), así que moverse entre ellas no cuesta ni un request.
 */
export function generateStaticParams() {
  return SCREEN_PATHS.map(path => {
    const rest = path.replace('/gym', '').split('/').filter(Boolean)
    // La raíz va sin `slug`: en un catch-all opcional, `[]` no genera la base.
    return rest.length ? { slug: rest } : { slug: undefined }
  })
}

/**
 * Todas las URLs son enumerables: la fecha de "Hoy" viaja en el query
 * (`/gym?d=2026-12-11`), no en el path.
 */
export const dynamicParams = false

export default function GymPage() {
  return <Screens />
}
