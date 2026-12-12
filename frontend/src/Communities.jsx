import { useActions, useRows } from './useAcademic'
import { Form, Notice } from './academic'

export default function Communities({ auth, onRead, onFollowingChanged }) {
  const { user, token } = auth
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
      <h1>Comunidades</h1>
      <Notice action={action} sources={[directory, proposals]} />
      {directory.rows.map((c) => (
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
      {token && (
        <>
          <h2>{user.role === 'ADMIN' ? 'Crear comunidad' : 'Proponer comunidad'}</h2>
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
          <h2>Propuestas pendientes</h2>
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
