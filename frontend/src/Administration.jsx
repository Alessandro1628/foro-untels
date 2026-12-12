import { useEffect, useRef, useState } from 'react'
import { api } from './api'
import { useRows } from './useAcademic'
import './Administration.css'

const subjects = { key: 'subjects', label: 'Asignaturas', title: 'Asignaturas de biblioteca', noun: 'asignatura', icon: 'book' }
const categories = { key: 'categories', label: 'Categorías', title: 'Categorías del foro', noun: 'categoría', icon: 'tags' }
const permissions = { key: 'permissions', label: 'Permisos', icon: 'shield-check' }
const pageSize = 5
const path = (kind) => 'academic/catalogs/' + kind.key
const normalize = (text) => text.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const byName = (a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' })

function Icon({ name }) {
  return <i className={'bi bi-' + name} aria-hidden="true" />
}

function CatalogDialog({ kind, edit, token, onCancel, onSaved }) {
  const dialog = useRef(null)
  const [name, setName] = useState(edit.item?.name ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const archive = edit.mode === 'archive'
  const title = { create: 'Nueva', rename: 'Renombrar', archive: 'Archivar' }[edit.mode] + ' ' + kind.noun
  useEffect(() => {
    const node = dialog.current
    node.showModal()
    node.querySelector('input')?.select()
    return () => node.close()
  }, [])

  async function submit(event) {
    event.preventDefault()
    if (busy || !name.trim()) return
    setBusy(true)
    setError('')
    try {
      const result = await api(path(kind) + (edit.item ? '/' + edit.item.id : ''), {
        method: { create: 'POST', rename: 'PUT', archive: 'DELETE' }[edit.mode],
        token, data: archive ? undefined : { name: name.trim() },
      })
      onSaved({ id: edit.item?.id ?? result, name: name.trim(), active: !archive })
    } catch (err) {
      setError(err.status === 409 && !archive ? 'Comprueba si el nombre ya existe, incluso entre los registros archivados.' : err.message)
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} className="adm-dialog" aria-labelledby="adm-dialog-title"
      onCancel={e => { e.preventDefault(); if (!busy) onCancel() }}>
      <form onSubmit={submit}>
        <h2 id="adm-dialog-title">{title}</h2>
        {archive ? (
          <p>¿Archivar <strong>{name}</strong>? Ya no se podrá seleccionar en {kind === subjects
            ? 'nuevos materiales ni tutorías' : 'nuevas publicaciones'}. Se conservará el historial.</p>
        ) : (
          <label>Nombre de la {kind.noun}
            <input required maxLength={80} value={name} onChange={e => setName(e.target.value)} />
          </label>
        )}
        {error && <p className="adm-error" role="alert">{error}</p>}
        <div className="adm-buttons">
          <button disabled={busy} type="button" onClick={onCancel}>Cancelar</button>
          <button className={archive ? 'adm-danger' : 'adm-primary'} type="submit"
            disabled={busy || !name.trim() || (!archive && name.trim() === edit.item?.name)}>
            {busy ? 'Guardando…' : archive ? 'Archivar' : edit.item ? 'Guardar cambios' : 'Crear'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

function Catalog({ kind, source, token, reload }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(0)
  const [edit, setEdit] = useState(null)
  const [notice, setNotice] = useState('')
  const matches = item => (status === 'all' || item.active === (status === 'active')) &&
    normalize(item.name).includes(normalize(query))
  const filtered = source.rows.filter(matches).sort(byName)
  const pages = Math.ceil(filtered.length / pageSize)
  const current = Math.min(page, Math.max(0, pages - 1))
  const start = current * pageSize
  const visible = filtered.slice(start, start + pageSize)
  function filter(text, state) {
    setQuery(text)
    setStatus(state)
    setPage(0)
    setNotice('')
  }
  function saved(item) {
    // Keep the changed entry visible, even if its new name changes its page.
    const keepFilters = matches(item)
    const list = (keepFilters ? filtered : source.rows).filter(row => row.id !== item.id)
    list.push(item)
    if (!keepFilters) filter('', 'all')
    setPage(Math.floor(list.sort(byName).indexOf(item) / pageSize))
    setNotice('«' + item.name + '» ' + { create: 'creada.', rename: 'actualizada.', archive: 'archivada.' }[edit.mode])
    setEdit(null)
    reload()
  }
  return (
    <>
      <div className="adm-header">
        <h2>{kind.title}</h2>
        <button className="adm-primary" onClick={() => setEdit({ mode: 'create' })}>
          <Icon name="plus-lg" />Nueva {kind.noun}
        </button>
      </div>
      <div className="adm-filters">
        <div className="adm-search">
          <Icon name="search" />
          <input type="search" aria-label={'Buscar ' + kind.label.toLowerCase()}
            placeholder={'Buscar ' + kind.noun + '…'} value={query}
            onChange={e => filter(e.target.value, status)} />
        </div>
        <select aria-label="Filtrar por estado" value={status} onChange={e => filter(query, e.target.value)}>
          <option value="all">Todos los estados</option>
          <option value="active">Activas</option>
          <option value="archived">Archivadas</option>
        </select>
      </div>
      {notice && <p className="adm-notice" role="status">{notice}</p>}
      {source.error ? (
        <div className="adm-empty" role="alert">{source.error} <button onClick={reload}>Reintentar</button></div>
      ) : source.loading && !source.rows.length ? (
        <p className="adm-empty" role="status">Cargando {kind.label.toLowerCase()}…</p>
      ) : !visible.length ? (
        <div className="adm-empty" role="status">
          {source.rows.length ? <>Sin coincidencias. <button onClick={() => filter('', 'all')}>Limpiar filtros</button></>
            : 'Aún no hay ' + kind.label.toLowerCase() + '.'}
        </div>
      ) : (
        <>
          <div className="adm-columns" aria-hidden="true">
            <span>Nombre <Icon name="arrow-down" /></span><span>Estado</span><span>Acciones</span>
          </div>
          <div aria-busy={!!source.loading}>
            {visible.map(item => (
              <article key={item.id} className="adm-row">
                <div className="adm-name">
                  <span className="adm-glyph"><Icon name={kind === subjects ? 'journal-text' : 'tag'} /></span>
                  <h3>{item.name}</h3>
                </div>
                <span className={'adm-status' + (item.active ? '' : ' archived')}>
                  {item.active ? 'Activa' : 'Archivada'}
                </span>
                <div className="adm-links">
                  {item.active ? <>
                    <button disabled={source.loading} aria-label={'Renombrar ' + item.name} title="Renombrar"
                      onClick={() => setEdit({ mode: 'rename', item })}>
                      <Icon name="pencil" /><span>Renombrar</span>
                    </button>
                    <button disabled={source.loading} aria-label={'Archivar ' + item.name} title="Archivar"
                      onClick={() => setEdit({ mode: 'archive', item })}>
                      <Icon name="archive" /><span>Archivar</span>
                    </button>
                  </> : <span aria-label="Sin acciones">—</span>}
                </div>
              </article>
            ))}
          </div>
          <div className="adm-footer">
            <span role="status">{start + 1}–{start + visible.length} de {filtered.length} {kind.label.toLowerCase()}</span>
            <div className="adm-pages">
              <button aria-label="Página anterior" disabled={!current} onClick={() => setPage(current - 1)}><Icon name="chevron-left" /></button>
              <span>{current + 1} / {pages}</span>
              <button aria-label="Página siguiente" disabled={current + 1 >= pages} onClick={() => setPage(current + 1)}><Icon name="chevron-right" /></button>
            </div>
          </div>
        </>
      )}
      {edit && <CatalogDialog kind={kind} edit={edit} token={token} onCancel={() => setEdit(null)} onSaved={saved} />}
    </>
  )
}

function Permissions({ token }) {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  async function apply(event) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const data = new FormData(form)
    const email = data.get('email').trim()
    const granted = data.get('permission') === 'grant'
    setBusy(true)
    setResult(null)
    try {
      await api('auth/moderators', { token, method: 'PUT', data: { email, granted } })
      setResult({ text: 'Permiso de moderación ' + (granted ? 'concedido a ' : 'revocado a ') + email + '.' })
      form.reset()
    } catch (err) {
      setResult({ error: true, text: err.status === 409 ? 'Verifica que la cuenta exista y que la operación corresponda a su rol actual.' : err.message })
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="adm-permissions" onChange={() => setResult(null)} onSubmit={apply}>
      <h2>Permisos de moderación</h2>
      <p>Usa el correo de una cuenta registrada para conceder o revocar la moderación del foro.</p>
      <div>
        <label>Correo de la cuenta
          <input name="email" type="email" placeholder="nombre@untels.edu.pe" required disabled={busy} />
        </label>
        <label>Operación
          <select name="permission" disabled={busy} required defaultValue="">
            <option value="" disabled>Seleccionar operación</option>
            <option value="grant">Conceder moderación</option>
            <option value="revoke">Revocar moderación</option>
          </select>
        </label>
        <button className="adm-primary" type="submit" disabled={busy}>{busy ? 'Aplicando…' : 'Aplicar permiso'}</button>
      </div>
      {result && <p className={result.error ? 'adm-error' : 'adm-notice'} role={result.error ? 'alert' : 'status'}>{result.text}</p>}
    </form>
  )
}

function AccountStatus({ token }) {
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  async function apply(e) {
    e.preventDefault()
    if (busy) return
    const form = e.currentTarget
    const data = new FormData(form)
    const email = data.get('account').trim()
    const suspended = data.get('operation') === 'suspend'
    const reason = data.get('reason').trim()
    if (!reason || !window.confirm((suspended ? '¿Suspender a ' : '¿Reactivar a ') + email + '?')) return
    setBusy(true)
    try {
      await api('auth/suspensions', { token, method: 'PUT', data: { email, suspended, reason } })
      setResult({ text: 'Cuenta ' + (suspended ? 'suspendida' : 'reactivada') + ' · ' + email })
      form.reset()
    } catch (err) {
      setResult({ error: true, text: err.status === 409 ? 'Revisa el correo, el estado y el rol de la cuenta.' : err.message })
    } finally { setBusy(false) }
  }
  return <form className="adm-permissions adm-status-form" onSubmit={apply} onChange={() => setResult(null)}>
    <h2>Suspensión de cuentas</h2>
    <p>La suspensión cierra las sesiones de la cuenta. El motivo queda registrado. Las cuentas administradoras están protegidas.</p>
    <div>
      <label>Correo de la cuenta afectada
        <input name="account" type="email" required disabled={busy} />
      </label>
      <label>Acción sobre la cuenta
        <select name="operation" disabled={busy} required defaultValue="">
          <option value="" disabled>Seleccionar acción</option>
          <option value="suspend">Suspender</option>
          <option value="restore">Reactivar</option>
        </select>
      </label>
      <label className="adm-reason">Motivo
        <input name="reason" required maxLength={500} pattern=".*\S.*" disabled={busy} />
      </label>
      <button className="adm-primary" disabled={busy}>Aplicar cambio</button>
    </div>
    {result && <p className={result.error ? 'adm-error' : 'adm-notice'} role={result.error ? 'alert' : 'status'}>{result.text}</p>}
  </form>
}

export default function Administration({ token }) {
  const [active, setActive] = useState(subjects)
  const [revision, setRevision] = useState({ subjects: 0, categories: 0 })
  const sources = {
    subjects: useRows(path(subjects), token, revision.subjects),
    categories: useRows(path(categories), token, revision.categories),
  }
  function reload(key) {
    setRevision(prev => ({ ...prev, [key]: prev[key] + 1 }))
  }
  useEffect(() => { window.scrollTo(0, 0) }, [])
  return (
    <div className="admin-page">
      <h1>Administración</h1>
      <div className="adm-tabs" role="group" aria-label="Secciones de administración">
        {[subjects, categories, permissions].map(kind => {
          const source = sources[kind.key]
          return <button key={kind.key} aria-pressed={active === kind} aria-label={kind.label}
            onClick={() => setActive(kind)}>
            <Icon name={kind.icon} />{kind.label}
            {source && !source.error && (!source.loading || source.rows.length > 0) && <span>{source.rows.length}</span>}
          </button>
        })}
      </div>
      {[subjects, categories].map(kind => (
        <section key={kind.key} className="adm-panel" hidden={active !== kind} aria-label={kind.title}>
          <Catalog kind={kind} source={sources[kind.key]} token={token} reload={() => reload(kind.key)} />
        </section>
      ))}
      <section className="adm-panel" hidden={active !== permissions} aria-label="Permisos de moderación">
        <Permissions token={token} />
      </section>
      <section className="adm-panel" hidden={active !== permissions} aria-label="Suspensión de cuentas">
        <AccountStatus token={token} />
      </section>
    </div>
  )
}
