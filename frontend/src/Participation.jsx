import { useEffect, useState } from 'react'
import { api } from './api'
import { useRows } from './useAcademic'
import PostComments from './PostComments'
import './PortalTools.css'

export function Participation({ token, user }) {
  const stats = useRows('academic/participation', token)
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState('')
  async function send() {
    setSending(true)
    try {
      await api('auth/institution/request', { token, method: 'POST' })
      setMessage('Revisa tu correo institucional. El enlace vence en 20 minutos.')
    } catch (e) {
      setMessage(e.status === 429 ? 'Espera dos minutos antes de pedir otro enlace.' : e.message)
    } finally { setSending(false) }
  }
  return <section className="portal-tools">
    {user.institutionalBadge ? <span className="affiliation">{user.institutionalBadge}</span> :
      user.email?.endsWith('@untels.edu.pe') && <div><button disabled={sending} onClick={send}>
        {sending ? 'Enviando…' : 'Verificar correo institucional'}</button>
        <p role="status">{message}</p></div>}
    <h3>Mi participación</h3>
    {stats.error ? <p role="alert">{stats.error}</p> : stats.loading ? <p>Cargando…</p> :
      <div className="personal-counts">
        <span><strong>{stats.rows.posts}</strong> Publicaciones</span>
        <span><strong>{stats.rows.comments}</strong> Comentarios</span>
      </div>}
  </section>
}

export function VerifyEmail({ code, onVerified, onClose }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [done, setDone] = useState(false)
  useEffect(() => {
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
  }, [])
  async function confirm() {
    setBusy(true)
    try {
      await api('auth/institution/confirm', { method: 'POST', data: { token: code } })
      setDone(true)
      setMessage('Correo verificado. Tu afiliación ya aparece en tus aportes.')
      onVerified()
    } catch (error) {
      setMessage(error.status === 400 ? 'El enlace venció o ya fue utilizado. Solicita otro desde Mi perfil.' : error.message)
    } finally { setBusy(false) }
  }
  return <section className="portal-tools portal-card">
    <h2>Verificación institucional</h2>
    <p role="status">{message || 'Confirma tu dirección para mostrar tu afiliación en el foro.'}</p>
    <div className="portal-actions">
      {!done && <button onClick={confirm} disabled={busy}>Confirmar correo</button>}
      <button className="portal-light" onClick={onClose}>Cerrar</button>
    </div>
  </section>
}

export function Notifications({ source, auth, refresh }) {
  const [thread, setThread] = useState(null)
  const [error, setError] = useState('')
  const posts = useRows(thread && 'academic/feed', auth.token, thread)
  const post = posts.rows.find(p => p.id === thread)
  async function open(item) {
    setError('')
    try {
      await api('academic/notifications/' + item.id + '/read', { token: auth.token, method: 'PUT' })
      setThread(item.post_id)
      refresh()
      window.scrollTo(0, 0)
    } catch (e) { setError(e.message) }
  }
  if (thread) return <section>
    <button onClick={() => setThread(null)}>Volver a avisos</button>
    {posts.loading ? <p>Cargando conversación…</p> : !post ? <p>{posts.error || 'Conversación no disponible.'}</p> :
      <article className="tarjeta-pregunta"><h2>{post.title}</h2><p>{post.content}</p>
        <PostComments initiallyOpen postId={post.id} userId={auth.user.id} token={auth.token}
          onThreadChange={refresh} withdrawn={post.status === 'WITHDRAWN'} />
      </article>}
  </section>
  return <section className="portal-tools">
    <div className="portal-line"><h1>Mis avisos</h1>
      <button onClick={refresh} disabled={source.loading}>Actualizar avisos</button>
    </div>
    {(error || source.error) && <p role="alert">{error || source.error}</p>}
    {!source.rows.length && !source.error && <p className="portal-card">
      {source.loading ? 'Cargando…' : 'Aquí aparecerán las respuestas a tus publicaciones.'}</p>}
    {source.rows.map(n => <article key={n.id} className="portal-card">
      <div className="portal-line">
        <small>{n.unread ? 'Nueva respuesta' : 'Leída'}</small><small>{new Date(n.created_at).toLocaleString('es-PE')}</small>
      </div>
      <h2>{n.title}</h2><p>{n.excerpt}</p>
      <button onClick={() => open(n)}>Abrir conversación</button>
    </article>)}
  </section>
}
