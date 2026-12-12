
import { useEffect, useState } from 'react'
import ContentActions from './ContentActions'
import BookPicker from './BookPicker'
import { bookUrl } from './books'
import './PostComments.css'

function buildCommentTree(comments) {
  const nodes = comments.map((comment) => ({ ...comment, replies: [] }))
  const byId = new Map(nodes.map((comment) => [String(comment.id), comment]))
  const roots = []

  for (const comment of nodes) {
    const parent = comment.parentId == null ? null : byId.get(String(comment.parentId))
    if (parent && parent !== comment) parent.replies.push(comment)
    else roots.push(comment)
  }

  return roots
}

function CommentItem({ comment, comments, postId, token, userId, withdrawn, onReply, onChange, formatDate }) {
  const parent = comment.parentId == null
    ? null
    : comments.find((item) => String(item.id) === String(comment.parentId))

  return (
    <div className="comentario-hilo">
      <div className="comentario-tarjeta">
        <div className="comentario-cabecera">
          <strong>{comment.authorName || 'Usuario'}{comment.institutionalBadge && <span className="affiliation">{comment.institutionalBadge}</span>}</strong>
          <span>{formatDate(comment.createdAt)}</span>
        </div>
        {parent && <p className="comentario-en-respuesta">En respuesta a {parent.authorName || 'Usuario'}</p>}
        <p>{comment.content}</p>
        {comment.bookId && (
          <a href={bookUrl(comment.bookId)}
            target="_blank" rel="noreferrer">{comment.bookTitle}</a>
        )}
        {token && !withdrawn && (
          <button type="button" onClick={() => onReply(comment)}>
            Responder a este comentario
          </button>
        )}
        <ContentActions
          isComment
          postId={postId}
          token={token}
          userId={userId}
          item={comment}
          onChange={onChange}
        />
      </div>
      {comment.replies.length > 0 && (
        <div className="comentario-respuestas">
          {comment.replies.map((reply) => (
            <CommentItem
              key={reply.id}
              comment={reply}
              comments={comments}
              postId={postId}
              token={token}
              userId={userId}
              withdrawn={withdrawn}
              onReply={onReply}
              onChange={onChange}
              formatDate={formatDate}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function PostComments({ postId, token, userId, withdrawn, onThreadChange, initiallyOpen = false, vote, actions }) {
  const [abierto, setAbierto] = useState(initiallyOpen)
  const [comentarios, setComentarios] = useState([])
  const [parent,setParent] = useState(null)
  const [book, setBook] = useState(null)
  const [contenido, setContenido] = useState('')

  const [cargando, setCargando] = useState(false)
  const [enviando, setEnviando] = useState(false)

  const [errorCarga, setErrorCarga] = useState('')
  const [errorEnvio, setErrorEnvio] = useState('')
  const [mensaje, setMensaje] = useState('')

  const [recargar, setRecargar] = useState(0)
  const hilos = buildCommentTree(comentarios)

  // Consultar comentarios cuando se abre la seccion
  useEffect(() => {
    if (!abierto) return

    const controller = new AbortController()

    async function cargarComentarios() {
      setCargando(true)
      setErrorCarga('')

      try {
        const respuesta = await fetch(
          `/api/v1/posts/${postId}/comments`,
          { signal: controller.signal }
        )

        if (!respuesta.ok) {
          throw new Error(
            `No se pudieron consultar los comentarios. HTTP ${respuesta.status}`
          )
        }

        const datos = await respuesta.json()

        if (!Array.isArray(datos)) {
          throw new Error('La API no devolvió una lista válida.')
        }

        setComentarios(datos)
      } catch (err) {
        if (err.name !== 'AbortError') {
          setErrorCarga(err.message)
        }
      } finally {
        if (!controller.signal.aborted) {
          setCargando(false)
        }
      }
    }

    cargarComentarios()

    return () => controller.abort()
  }, [abierto, postId, recargar])

  // Publicar comentario utilizando JWT
  async function publicarComentario(event) {
    event.preventDefault()

    if (enviando) return

    setErrorEnvio('')
    setMensaje('')

    if (!token) {
      setErrorEnvio('Debes iniciar sesión para comentar.')
      return
    }

    const texto = contenido.trim()

    if (texto.length < 2 || texto.length > 5000) {
      setErrorEnvio(
        'El comentario debe tener entre 2 y 5000 caracteres.'
      )
      return
    }

    setEnviando(true)

    try {
      const respuesta = await fetch(
        `/api/v1/posts/${postId}/comments`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            content: texto,
            bookId: book?.id, parentId: parent?.id,
          }),
        }
      )

      if (!respuesta.ok) {
        if (respuesta.status === 401) {
          throw new Error(
            'Tu sesión expiró o no es válida. Inicia sesión nuevamente.'
          )
        }

        if (respuesta.status === 400) {
          throw new Error(
            'Revisa el contenido de tu comentario.'
          )
        }

        if (respuesta.status === 404) {
          throw new Error(
            'La publicación ya no está disponible.'
          )
        }

        if (respuesta.status === 429 && book) {
          throw new Error('Espera un segundo y vuelve a enviar el comentario.')
        }
        if (respuesta.status === 503) {
          throw new Error('No se pudo publicar el comentario en este momento. Vuelve a intentarlo.')
        }

        throw new Error(
          `No se pudo publicar el comentario. HTTP ${respuesta.status}`
        )
      }

      setParent(null)
      setBook(null)
      setContenido('')
      setMensaje('Comentario publicado correctamente.')

      // Actualizar la lista sin recargar toda la pagina
      setRecargar((anterior) => anterior + 1)
    } catch (err) {
      setErrorEnvio(
        err instanceof TypeError
          ? 'No se pudo conectar con Forum Service.'
          : err.message
      )
    } finally {
      setEnviando(false)
    }
  }

  function formatearFecha(fecha) {
    if (!fecha) return 'Sin fecha'

    const valor = new Date(fecha)

    if (Number.isNaN(valor.getTime())) {
      return 'Sin fecha'
    }

    return valor.toLocaleString('es-PE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <div className="comentarios-bloque">
      <div className="discussion-actions">
        {vote}
      <button
        type="button"
        className="comentarios-toggle"
        onClick={() => setAbierto(!abierto)}
        aria-label={abierto ? 'Ocultar respuestas' : 'Ver respuestas y comentar'}
        aria-expanded={abierto}
      >
        <i className="bi bi-chat-left" aria-hidden="true" />
        {abierto ? 'Ocultar respuestas' : 'Respuestas'}
      </button>
      {actions}
      </div>

      {abierto && (
        <div className="comentarios-contenido">
          <h4>Respuestas de la comunidad</h4>

          {cargando ? (
            <p className="comentarios-info">
              Cargando comentarios...
            </p>
          ) : errorCarga ? (
            <p className="comentarios-error" role="alert">
              {errorCarga}
            </p>
          ) : comentarios.length === 0 ? (
            <p className="comentarios-info">
              Todavía no hay respuestas. ¡Sé el primero en comentar!
            </p>
          ) : (
            <div className="comentarios-lista">
              {hilos.map((comentario) => (
                <CommentItem
                  key={comentario.id}
                  comment={comentario}
                  comments={comentarios}
                  postId={postId}
                  token={token}
                  userId={userId}
                  withdrawn={withdrawn}
                  onReply={(item) => {
                    setParent(item)
                    document.getElementById('comentario-' + postId)?.focus()
                  }}
                  onChange={() => { setRecargar(n => n + 1); onThreadChange() }}
                  formatDate={formatearFecha}
                />
              ))}
            </div>
          )}

          {withdrawn ? <p>Esta consulta fue retirada. Sus respuestas se conservan.</p> : token ? (
            <form
              className="comentarios-formulario"
              onSubmit={publicarComentario}
            >
              <label htmlFor={`comentario-${postId}`}>
                Escribir una respuesta
              </label>

              {parent && <p>En respuesta a #{parent.id}: {parent.content} <button type="button" onClick={()=>setParent(null)}>Cancelar respuesta</button></p>}
              <textarea
                id={`comentario-${postId}`}
                placeholder="Comparte tus conocimientos y ayuda a resolver esta pregunta..."
                value={contenido}
                onChange={(e) => setContenido(e.target.value)}
                minLength={2}
                maxLength={5000}
                rows={4}
                required
              />

              <BookPicker book={book} onSelect={setBook} />
              <span className="comentarios-contador">
                {contenido.length}/5000 caracteres
              </span>

              {errorEnvio && (
                <p className="comentarios-error" role="alert">
                  {errorEnvio}
                </p>
              )}

              {mensaje && (
                <p className="comentarios-exito" role="status">
                  {mensaje}
                </p>
              )}

              <button
                type="submit"
                className="comentarios-publicar"
                disabled={enviando}
              >
                {enviando
                  ? 'Publicando...'
                  : 'Publicar comentario'}
              </button>
            </form>
          ) : (
            <div className="comentarios-invitado">
              Inicia sesión para responder esta publicación.
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default PostComments
