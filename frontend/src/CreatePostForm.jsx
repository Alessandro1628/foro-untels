
import { useEffect, useRef, useState } from 'react'
import { api } from './api'
import './CreatePostForm.css'

function CreatePostForm({ token, initialCommunityId, onCreated }) {
  const dialog = useRef(null)
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [titulo, setTitulo] = useState('')
  const [contenido, setContenido] = useState('')
  const [categoria, setCategoria] = useState('General')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [exito, setExito] = useState('')

  const [categorias,setCategorias] = useState([])
  const [comunidades, setComunidades] = useState([])
  const [comunidadId, setComunidadId] = useState(
    initialCommunityId ? String(initialCommunityId) : '',
  )

  useEffect(() => {
    if (!mostrarFormulario) return
    const modal = dialog.current
    modal.showModal()
    const controller = new AbortController()
    Promise.all([api('posts/communities', { signal: controller.signal }), api('academic/catalogs/categories',{signal:controller.signal})])
      .then(([lista, options]) => {
        if (controller.signal.aborted) return
        const names=options.filter(c=>c.active).map(c=>c.name)
        setCategorias(names)
        setCategoria(names.includes('General')?'General':(names[0]??''))
        setComunidades(lista)
        if (!lista.length) setError('Todavía no hay comunidades disponibles.')
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('No se pudieron cargar las comunidades. Cierra y vuelve a abrir el formulario.')
      })
    return () => { controller.abort(); modal.close() }
  }, [mostrarFormulario])

  async function publicarPregunta(event) {
    event.preventDefault()

    if (!token || cargando) return

    const tituloLimpio = titulo.trim()
    const contenidoLimpio = contenido.trim()

    if (!tituloLimpio || contenidoLimpio.length < 10) {
      setError(
        'Ingresa un título y una descripción de al menos 10 caracteres.'
      )
      return
    }

    setCargando(true)
    setError('')
    setExito('')

    try {
      const respuesta = await fetch('/api/v1/posts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: tituloLimpio,
          content: contenidoLimpio,
          category: categoria,
          communityId: Number(comunidadId),
        }),
      })

      if (!respuesta.ok) {
        if (respuesta.status === 401) {
          throw new Error(
            'Tu sesión no es válida o ha expirado. Inicia sesión nuevamente.'
          )
        }

        if (respuesta.status === 400) {
          throw new Error(
            'Revisa los datos de la pregunta e inténtalo nuevamente.'
          )
        }

        if (respuesta.status === 503) {
          throw new Error(
            'Auth Service no está disponible en este momento.'
          )
        }

        throw new Error(
          `No se pudo publicar la pregunta. Código: ${respuesta.status}`
        )
      }

      await respuesta.json()

      setTitulo('')
      setContenido('')
      setCategoria('General')
      setMostrarFormulario(false)

      setExito(
        `Pregunta publicada correctamente.`
      )

      // Solicitar a App.jsx que actualice las publicaciones
      onCreated()
    } catch (err) {
      setError(
        err instanceof TypeError
          ? 'No se pudo conectar con Forum Service.'
          : err.message
      )
    } finally {
      setCargando(false)
    }
  }

  if (!token) return <span className="guest-tip">Inicia sesión para participar</span>
  return (
    <>
      <button type="button" className="ask-question" aria-label="+ Nueva pregunta" onClick={() => {
        setComunidadId(initialCommunityId ? String(initialCommunityId) : '')
        setComunidades([])
        setMostrarFormulario(true)
        setError('')
        setExito('')
      }}><i className="bi bi-plus-lg" aria-hidden="true" /> Nueva pregunta</button>
      {exito && <div className="publicacion-exito" role="status">{exito}</div>}
      {mostrarFormulario && <dialog className="post-dialog" ref={dialog} aria-labelledby="compose-title"
        onCancel={e => { e.preventDefault(); if (!cargando) setMostrarFormulario(false) }}>
        <div className="portal-line"><h2 id="compose-title">Nueva pregunta</h2>
          <button type="button" disabled={cargando} className="dialog-close" aria-label="Cancelar"
            onClick={() => setMostrarFormulario(false)}><i className="bi bi-x-lg" aria-hidden="true" /></button>
        </div>
        <form
          className="publicacion-formulario"
          onSubmit={publicarPregunta}
        >
          <label htmlFor="post-titulo">
            Título de la pregunta
          </label>

          <input
            id="post-titulo"
            type="text"
            placeholder="Ej. ¿Cómo se usa un árbol binario?"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            maxLength={180}
            required
          />

          <label htmlFor="post-categoria">
            Categoría académica
          </label>

          <select
            id="post-categoria"
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
            required
          >
            {categorias.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <label htmlFor="post-comunidad">Comunidad</label>
          <select
            id="post-comunidad"
            value={comunidadId}
            onChange={e => setComunidadId(e.target.value)}
            required
          >
            <option value="">Selecciona una comunidad</option>
            {comunidades.map(comunidad => (
              <option key={comunidad.id} value={comunidad.id}>{comunidad.name}</option>
            ))}
          </select>

          <label htmlFor="post-contenido">
            Describe tu pregunta
          </label>

          <textarea
            id="post-contenido"
            placeholder="Explica tu duda con suficiente detalle para que otros estudiantes puedan ayudarte..."
            rows={6}
            minLength={10}
            maxLength={10000}
            value={contenido}
            onChange={(e) => setContenido(e.target.value)}
            required
          />

          {error && (
            <div className="publicacion-error" role="alert">
              {error}
            </div>
          )}

          <button
            className="publicacion-enviar"
            type="submit"
            disabled={cargando}
          >
            {cargando ? 'Publicando...' : 'Publicar pregunta'}
          </button>
        </form>
      </dialog>}
    </>
  )
}

export default CreatePostForm
