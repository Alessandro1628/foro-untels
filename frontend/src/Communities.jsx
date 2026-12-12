import { useState } from 'react'
import { useActions, useRows } from './useAcademic'
import { Form, Notice } from './academic'

const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

export default function Communities({ auth, onBack, onRead, onFollowingChanged }) {
  const { user, token } = auth
  const [query, setQuery] = useState('')
  const action = useActions(token)
  const directory = useRows('academic/communities', token, action.revision)
  const reviewer = ['ADMIN', 'MODERATOR'].includes(user?.role)
  const proposals = useRows(reviewer && 'academic/proposals', token, action.revision)
  async function toggleFollow(community) {
    const saved = await action.act(
      'academic/communities/' + community.id + '/follow',
      community.following ? 'DELETE' : 'PUT',
    )
    if (saved) onFollowingChanged()
  }

  return (
    <section className="academico">
      <div className="portal-line">
        <h1>Comunidades académicas</h1>
        <button onClick={onBack}>Conversaciones abiertas</button>
      </div>
      <div className="section-links">
        <input type="search" aria-label="Buscar comunidades" placeholder="Buscar una comunidad…" value={query} onChange={e => setQuery(e.target.value)} />
        {token && <a href="#new-community">{user.role === 'ADMIN' ? 'Crear comunidad' : 'Proponer comunidad'}</a>}
        {reviewer && <a href="#review-community">Propuestas ({proposals.rows.length})</a>}
      </div>
      <Notice action={action} sources={[directory, proposals]} />
      <div className="community-grid">
      {directory.rows.filter(c => normalize(c.name).includes(normalize(query))).map((c) => (
        <article key={c.id}>
          <h3>{c.name}</h3>
          <p>{c.purpose}</p>
          <button onClick={() => onRead(c)}>Ver publicaciones</button>
          {token && (
            <button
              disabled={action.busy || directory.loading}
              onClick={() => toggleFollow(c)}
            >
              {c.following ? 'Dejar de seguir' : 'Seguir comunidad'}
            </button>
          )}
        </article>
      ))}
      </div>
      {token && (
        <>
          <h2 id="new-community">{user.role === 'ADMIN' ? 'Crear comunidad' : 'Proponer comunidad'}</h2>
          <Form
            submit={user.role === 'ADMIN' ? 'Crear comunidad' : 'Enviar propuesta'}
            disabled={action.busy}
            onSave={(data) =>
              action.act(
                user.role === 'ADMIN' ? 'academic/communities' : 'academic/proposals',
                'POST',
                Object.fromEntries(data),
                user.role === 'ADMIN' ? 'Comunidad creada.' : 'Propuesta pendiente de aprobación.',
              )
            }
          >
            <label>
              Nombre
              <input name="name" required maxLength={100} />
            </label>
            <label>
              Propósito
              <textarea name="purpose" required maxLength={500} />
            </label>
          </Form>
        </>
      )}
      {reviewer && (
        <>
          <h2 id="review-community">Propuestas pendientes</h2>
          {!proposals.loading && !proposals.rows.length && <p>No hay propuestas para revisar.</p>}
          {proposals.rows.map((p) => (
            <article key={p.id}>
              <strong>{p.name}</strong>
              <p>{p.purpose}</p>
              {[true, false].map((approve) => (
                <button
                  key={String(approve)}
                  disabled={action.busy}
                  onClick={() => action.act('academic/proposals/' + p.id, 'PUT', { approve })}
                >
                  {approve ? 'Aprobar propuesta' : 'Rechazar propuesta'}
                </button>
              ))}
            </article>
          ))}
        </>
      )}
    </section>
  )
}
