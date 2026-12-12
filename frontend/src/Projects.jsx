import { useState } from 'react'
import { useActions, useRows } from './useAcademic'
import { Form, Notice } from './academic'

const path = 'academic/projects'

function Applicants({ id, token }) {
  const source = useRows(path + '/' + id + '/applications', token)
  return <section className="project-inbox">
    <h3>Postulaciones recibidas</h3>
    <Notice sources={[source]} />
    {!source.loading && !source.error && !source.rows.length && <p>Aún no recibes postulaciones.</p>}
    {source.rows.map(item => <div key={item.applicant_id}>
      <strong>{item.applicant_name}</strong> · {new Date(item.applied_at).toLocaleDateString('es-PE')}
      <p>{item.message}</p>
    </div>)}
  </section>
}

function Call({ project, token, action }) {
  const [panel, setPanel] = useState('')
  const url = path + '/' + project.id
  const toggle = name => setPanel(panel === name ? '' : name)
  return <article className="portal-card">
    <div className="portal-line">
      <span className={project.closed_at ? 'project-closed' : 'project-open'}>{project.closed_at ? 'Cerrada' : 'Abierta'}</span>
      <small>{project.mine ? 'Tu convocatoria' : project.owner_name} · {new Date(project.created_at).toLocaleDateString('es-PE')}</small>
    </div>
    <h2>{project.title}</h2>
    <p>{project.purpose}</p>
    <dl>
      <dt>Perfiles requeridos</dt><dd>{project.profiles}</dd>
      <dt>Condiciones</dt><dd>{project.conditions}</dd>
    </dl>
    {project.mine ? <div className="portal-actions">
      <button onClick={() => toggle('inbox')} aria-expanded={panel === 'inbox'}>
        {panel === 'inbox' ? 'Ocultar postulaciones' : 'Ver postulaciones'}
      </button>
      {!project.closed_at && <button className="portal-light" onClick={() => toggle('close')}>Cerrar convocatoria</button>}
    </div> : project.applied ? <strong>Ya postulaste</strong> : !project.closed_at &&
      (token ? <button onClick={() => toggle('apply')}>{panel === 'apply' ? 'Cancelar postulación' : 'Postular'}</button>
        : <small>Inicia sesión para postular.</small>)}
    {panel === 'inbox' && <Applicants id={project.id} token={token} />}
    {panel === 'close' && <>
      <p>Se dejarán de recibir solicitudes. Podrás consultar las existentes en Cerradas.</p>
      <div className="portal-actions">
        <button disabled={action.busy} onClick={() => action.act(url + '/close', 'PUT', null, 'Convocatoria cerrada.')}>Confirmar cierre</button>
        <button className="portal-light" onClick={() => setPanel('')}>Cancelar</button>
      </div>
    </>}
    {panel === 'apply' && !project.applied && <Form submit="Enviar postulación" disabled={action.busy}
      onSave={async data => {
        const ok = await action.act(url + '/applications', 'POST', Object.fromEntries(data), 'Postulación enviada.')
        if (ok) setPanel('')
        return ok
      }}>
      <label>¿Qué aportarías al proyecto?<textarea name="message" maxLength={600} required /></label>
      <small>Solo el responsable verá tu nombre y tu mensaje.</small>
    </Form>}
  </article>
}

export default function Projects({ token }) {
  const [closed, setClosed] = useState(false)
  const [creating, setCreating] = useState(false)
  const [mine, setMine] = useState(false)
  const [query, setQuery] = useState('')
  const action = useActions(token)
  const source = useRows(path + '?closed=' + closed, token, action.revision)
  const list = source.rows.filter(p => (!mine || p.mine) &&
    [p.title, p.purpose, p.profiles].some(text => text.toLowerCase().includes(query.trim().toLowerCase())))
  async function publish(data) {
    if (!await action.act(path, 'POST', Object.fromEntries(data), 'Convocatoria publicada.')) return false
    setQuery('')
    setClosed(false)
    setCreating(false)
    return true
  }
  return <section className="portal-tools">
    <div className="portal-line">
      <h1>Convocatorias de proyectos</h1>
      {token && <button onClick={() => setCreating(!creating)}>{creating ? 'Cancelar' : '+ Nueva convocatoria'}</button>}
    </div>
    <Notice action={action} sources={[source]} />
    {creating && <section className="portal-card">
      <h2>Nueva convocatoria</h2>
      <Form onSave={publish} submit="Publicar convocatoria" disabled={action.busy}>
        <label>Nombre del proyecto<input name="title" maxLength={150} required /></label>
        <label>Propósito<textarea name="purpose" maxLength={1500} required /></label>
        <label>Perfiles requeridos<input name="profiles" maxLength={500} required /></label>
        <label>Condiciones<input name="conditions" placeholder="Horario, modalidad o requisitos" maxLength={500} required /></label>
      </Form>
    </section>}
    <div className="project-filters">
      <input type="search" placeholder="Buscar proyecto o perfil…" aria-label="Buscar convocatorias" value={query} onChange={e => setQuery(e.target.value)} />
      <select aria-label="Estado de la convocatoria" value={String(closed)} onChange={e => setClosed(e.target.value === 'true')}>
        <option value="false">Abiertas</option><option value="true">Cerradas</option>
      </select>
      {token && <label><input type="checkbox" checked={mine} onChange={e => setMine(e.target.checked)} /> Mis convocatorias</label>}
    </div>
    {source.loading && <p role="status">Cargando convocatorias…</p>}
    {!source.loading && !source.error && !list.length && <p className="portal-card">
      {query || mine ? 'No hay coincidencias con estos filtros.' : closed ? 'No hay convocatorias cerradas.' : 'Aún no hay convocatorias abiertas.'}
    </p>}
    {list.map(p => <Call key={p.id} project={p} token={token} action={action} />)}
  </section>
}
