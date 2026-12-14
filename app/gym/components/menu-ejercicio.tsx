'use client'

import { useState } from 'react'
import { nombreGrupo, objetivoTexto, type ItemDelDia } from '@/lib/gym/calc'
import { corta } from '@/lib/gym/fechas'
import { useGym } from './data'
import { IcoAjustar, IcoBasura, IcoCambiar, IcoNombre, IcoSeparar, IcoUnir } from './iconos'
import { EditorObjetivo, SelectorEjercicio } from './selector'
import { Aviso, Hoja, Opcion } from './ui'

type Tipo = 'menu' | 'cambiar' | 'objetivo' | 'renombrar' | 'quitar'

/**
 * Las opciones de un ejercicio en una fecha: cambiarlo, ajustar series y reps,
 * unirlo o separarlo de una biserie, renombrarlo o quitarlo. Todas, salvo
 * renombrar, valen solo para ese día.
 *
 * Lo usan la tarjeta del ejercicio (el lápiz) y "Editar rutina de hoy". Se
 * monta abierto: quien lo usa lo monta con `key` al elegir un ejercicio y lo
 * desmonta en `onCerrar`.
 */
export function MenuEjercicio({ fecha, item, bloque, hayAnterior, onCerrar, onError }: {
  fecha: string
  item: ItemDelDia
  /** El bloque donde está: para saber si separarlo o unirlo con el de arriba. */
  bloque: ItemDelDia[]
  /** Si hay otro bloque arriba con el cual unirlo. */
  hayAnterior: boolean
  onCerrar: () => void
  /** Para los errores de acciones que cierran el menú antes de terminar. */
  onError: (msg: string) => void
}) {
  const { nombreDe, cambiarItem, quitarItem, renombrarEjercicio } = useGym()
  const [tipo, setTipo] = useState<Tipo>('menu')
  const [nuevoNombre, setNuevoNombre] = useState('')
  const [error, setError] = useState<string | null>(null)

  const nombre = nombreDe(item.ejercicioId)
  const k = bloque.indexOf(item)

  async function quitar() {
    const r = await quitarItem(fecha, item)
    onCerrar()
    if (!r.ok) onError(r.error)
  }

  async function unir(si: boolean) {
    const r = await cambiarItem(fecha, item, { conAnterior: si })
    onCerrar()
    if (!r.ok) onError(r.error)
  }

  return (
    <>
      <Hoja abierta={tipo === 'menu'} onCerrar={onCerrar} titulo={nombre}>
        <p className="pb-1 text-[14px] text-[var(--gym-tinta-3)]">Los cambios valen solo para el {corta(fecha)}.</p>
        <Opcion icono={<IcoCambiar size={20} />} descripcion="Otra máquina o variante, solo por hoy." onClick={() => setTipo('cambiar')}>
          Cambiar por otro ejercicio
        </Opcion>
        <Opcion icono={<IcoAjustar size={20} />} descripcion="Cuántas series y repeticiones toca hoy." detalle={objetivoTexto(item)} onClick={() => setTipo('objetivo')}>
          Ajustar series y reps
        </Opcion>
        {k > 0 && (
          <Opcion icono={<IcoSeparar size={20} />} descripcion="Se hace aparte, con su propio descanso." onClick={() => void unir(false)}>
            Separar de la {nombreGrupo(bloque.length).toLowerCase()}
          </Opcion>
        )}
        {k === 0 && hayAnterior && (
          <Opcion icono={<IcoUnir size={20} />} descripcion="Hacerlo seguido del de arriba, como biserie." onClick={() => void unir(true)}>
            Unir con el ejercicio de arriba
          </Opcion>
        )}
        <Opcion icono={<IcoNombre size={20} />} descripcion="Cambia el nombre en la rutina y en el historial." onClick={() => { setNuevoNombre(nombre); setTipo('renombrar') }}>
          Renombrar
        </Opcion>
        <Opcion peligro icono={<IcoBasura size={20} />} descripcion="Solo de hoy. Tu rutina base no cambia." onClick={() => (item.series_.length ? setTipo('quitar') : void quitar())}>
          Quitar de este día
        </Opcion>
      </Hoja>

      <SelectorEjercicio
        abierta={tipo === 'cambiar'}
        titulo="Cambiar por"
        onCerrar={onCerrar}
        onElegir={async e => {
          const r = await cambiarItem(fecha, item, { ejercicioId: e.id })
          onCerrar()
          if (!r.ok) onError(r.error)
        }}
      />

      <EditorObjetivo
        abierta={tipo === 'objetivo'}
        titulo="Series y reps"
        nota={`Solo para el ${corta(fecha)}. La rutina base sigue igual.`}
        inicial={item}
        onCerrar={onCerrar}
        onGuardar={async o => {
          const r = await cambiarItem(fecha, item, o)
          if (!r.ok) return r.error
          onCerrar()
          return null
        }}
      />

      <Hoja abierta={tipo === 'renombrar'} onCerrar={onCerrar} titulo="Renombrar">
        <p className="pb-3 text-[14px] text-[var(--gym-tinta-3)]">Cambia el nombre en la rutina y en todo el historial.</p>
        <input
          autoFocus
          className="gym-campo gym-campo-texto"
          value={nuevoNombre}
          maxLength={80}
          onChange={e => setNuevoNombre(e.target.value)}
        />
        <Aviso texto={error} />
        <button
          className="gym-btn gym-btn-azul mt-5 w-full"
          disabled={!nuevoNombre.trim()}
          onClick={async () => {
            const r = await renombrarEjercicio(item.ejercicioId, nuevoNombre)
            if (!r.ok) { setError(r.error); return }
            onCerrar()
          }}
        >Guardar nombre</button>
      </Hoja>

      <Hoja abierta={tipo === 'quitar'} onCerrar={onCerrar} titulo="Quitar de este día">
        <p className="text-[15px] leading-relaxed text-[var(--gym-tinta-2)]">
          Se borran las <b className="text-[var(--gym-rojo)]">{item.series_.length} series</b> que registraste de {nombre.toLowerCase()} el {corta(fecha)}.
        </p>
        <button className="gym-btn gym-btn-rojo mt-6 w-full" onClick={() => void quitar()}>Quitar y borrar series</button>
      </Hoja>
    </>
  )
}
