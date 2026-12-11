import { useState } from 'react'
import { api } from './api'

export default function ContentActions({ postId, item, isComment = false, token, userId, onChange }) {
  const [mode, setMode] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('')
  const [content, setContent] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  if (!token || item.status !== 'PUBLISHED') return null

  function open(next) {
    setTitle(item.title || '')
    setCategory(item.category || 'General')
    setContent(item.content)
    setReason('')
    setMessage('')
    setMode(next)
  }

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setMessage('')
    const path = isComment ? `posts/${postId}/comments/${item.id}` : `posts/${postId}`
    try {
      if (mode === 'report') {
        await api('reports', { method: 'POST', token, data: {
          postId, commentId: isComment ? item.id : null, reason: reason.trim(),
        } })
        setMessage('Reporte enviado a moderación.')
      } else {
        if (mode === 'withdraw') await api(path, { method: 'DELETE', token })
        else await api(path, { method: 'PUT', token, data: isComment ? { content } : { title, content, category } })
        onChange()
      }
      setMode('')
      setMenuOpen(false)
    } catch (e) { setMessage(e.message) }
    finally { setBusy(false) }
  }

  if (isComment) return <div className="acciones-aporte">
    {!mode && <>
      {item.authorId === userId && <>
        <button onClick={() => open('edit')}><i className="bi bi-pencil"></i> Editar</button>
        <button onClick={() => open('withdraw')}><i className="bi bi-trash3"></i> Retirar</button>
      </>}
      <button type="button" className="acciones-reportar-icono"
        aria-label="Reportar comentario" title="Reportar comentario"
        onClick={() => open('report')}>
        <i className="bi bi-flag" aria-hidden="true"></i>
      </button>
    </>}
    {mode && <form className="acciones-form" onSubmit={submit}>
      {mode === 'edit' && <>
        {!isComment && <>
          <label>Título<input required maxLength={180} value={title} onChange={e => setTitle(e.target.value)} /></label>
          <label>Categoría<input required maxLength={80} value={category} onChange={e => setCategory(e.target.value)} /></label>
        </>}
        <label>Contenido<textarea aria-label="Contenido" required minLength={isComment ? 2 : 10} maxLength={isComment ? 5000 : 10000}
          value={content} onChange={e => setContent(e.target.value)} /></label>
      </>}
      {mode === 'withdraw' && <p>{isComment ? '¿Retirar este comentario?' : '¿Retirar esta consulta? Las respuestas de la comunidad se conservarán.'}</p>}
      {mode === 'report' && <label>Motivo del reporte<textarea required maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label>}
      <div><button disabled={busy}>{mode === 'report' ? 'Enviar reporte' : mode === 'edit' ? 'Guardar cambios' : 'Confirmar retiro'}</button>
        <button disabled={busy} type="button" onClick={() => setMode('')}>Cancelar</button></div>
    </form>}
    {message && <p role="status">{message}</p>}
  </div>
  return <div className="acciones-menu-publicacion">
    <button type="button" className="acciones-reportar-icono"
      aria-label="Reportar publicación" title="Reportar publicación"
      onClick={() => open('report')}>
      <i className="bi bi-flag" aria-hidden="true"></i>
    </button>
    {!mode && <button type="button" className="acciones-menu-toggle"
      aria-label={menuOpen ? 'Cerrar acciones de la publicación' : 'Abrir acciones de la publicación'}
      aria-expanded={menuOpen}
      onClick={() => setMenuOpen(open => !open)}>
      <i className="bi bi-three-dots-vertical" aria-hidden="true"></i>
    </button>}
    {menuOpen && !mode && <div className="acciones-menu-dropdown">
      {item.authorId === userId && <>
        <button type="button" onClick={() => open('edit')}><i className="bi bi-pencil" aria-hidden="true"></i> Editar</button>
        <button type="button" onClick={() => open('withdraw')}><i className="bi bi-trash3" aria-hidden="true"></i> Retirar</button>
      </>}
      <button type="button" className="acciones-menu-cerrar" onClick={() => setMenuOpen(false)}>Cerrar</button>
    </div>}
    {mode && <div className="acciones-menu-backdrop" onMouseDown={event => {
      if (event.target === event.currentTarget) { setMode(''); setMenuOpen(true) }
    }}>
      <div className="acciones-menu-form" role="dialog" aria-modal="true">
      <form className="acciones-form" onSubmit={submit}>
        {mode === 'edit' && <>
          <label>Título<input required maxLength={180} value={title} onChange={e => setTitle(e.target.value)} /></label>
          <label>Categoría<input required maxLength={80} value={category} onChange={e => setCategory(e.target.value)} /></label>
          <label>Contenido<textarea aria-label="Contenido" required minLength={10} maxLength={10000}
            value={content} onChange={e => setContent(e.target.value)} /></label>
        </>}
        {mode === 'withdraw' && <p>¿Retirar esta consulta? Las respuestas de la comunidad se conservarán.</p>}
        {mode === 'report' && <label>Motivo del reporte<textarea required maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label>}
        <div>
          <button disabled={busy}>{mode === 'report' ? 'Enviar reporte' : mode === 'edit' ? 'Guardar cambios' : 'Confirmar retiro'}</button>
          <button disabled={busy} type="button" onClick={() => { setMode(''); setMenuOpen(true) }}>Cancelar</button>
        </div>
      </form>
      {message && <p role="status">{message}</p>}
      </div>
    </div>}
    {!mode && message && <p role="status">{message}</p>}
  </div>
}
