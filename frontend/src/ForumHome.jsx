import { useState } from 'react'
import PostComments from './PostComments'
import ContentActions from './ContentActions'
import CreatePostForm from './CreatePostForm'

const colors = ['iris', 'teal', 'blue', 'amber', 'rose', 'sky']
const tone = text => colors[Array.from(text || '').reduce((h, ch) => h * 31 % 101 + ch.codePointAt(0), 0) % colors.length]
const initials = name => (name || 'Usuario').trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()
const date = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', year: 'numeric' })
const fold = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

function Question({ post, auth, refresh, mark, busy }) {
  const [expanded, setExpanded] = useState(false)
  const published = post.status === 'PUBLISHED'
  const canAct = published && auth.token
  const name = post.authorName || (post.authorId ? 'Usuario' : 'Autoría oculta')
  const votes = post.votes || 0
  const voted = post.voted ? 'Voto registrado' : 'Votar como útil'
  const bookmark = post.favorite ? 'Quitar de favoritos' : 'Guardar en favoritos'
  const content = post.content || ''
  const long = content.length > 360 || content.split('\n').length > 5
  return <article className="tarjeta-pregunta question" id={'question-' + post.id} tabIndex={-1}>
    <div className="question-byline">
      <span className={'member-symbol ' + tone(name)} aria-hidden="true">{initials(name)}</span>
      <div className="byline-text">
        <strong>{name}</strong>
        {post.institutionalBadge && <span className="affiliation">{post.institutionalBadge}</span>}
        {post.createdAt && <time dateTime={post.createdAt}>{date.format(new Date(post.createdAt))}</time>}
      </div>
      {canAct && <button className={'save-post' + (post.favorite ? ' selected' : '')}
        title={bookmark} aria-label={bookmark} aria-pressed={!!post.favorite} disabled={busy}
        onClick={() => mark(post.id, 'favorite', !post.favorite)}>
        <i className={'bi bi-bookmark' + (post.favorite ? '-fill' : '')} aria-hidden="true" />
      </button>}
    </div>
    <h3>{post.title}</h3>
    {published && <p className={'question-body' + (long && !expanded ? ' excerpt' : '')}>{content}</p>}
    {long && <button className="more-body" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? 'Mostrar menos' : 'Leer más'}
    </button>}
    {published && <div className="question-tags">
      <span className={'topic-pill ' + tone(post.category)}>{post.category || 'General'}</span>
      {post.communityName && <span className="post-group"><i className="bi bi-people" aria-hidden="true" />{post.communityName}</span>}
    </div>}
    <PostComments key={auth.user?.id ?? 'visitante'} userId={auth.user?.id} withdrawn={!published}
      onThreadChange={refresh} postId={post.id} token={auth.token}
      vote={published && (canAct ? <button className={'helpful' + (post.voted ? ' selected' : '')}
          aria-label={voted} title={voted} aria-pressed={!!post.voted} disabled={busy}
          onClick={() => mark(post.id, 'vote', !post.voted)}>
          <i className={'bi bi-hand-thumbs-up' + (post.voted ? '-fill' : '')} aria-hidden="true" />
          Útil{votes > 0 && ' · ' + votes}
        </button> : <span className="vote-total"><i className="bi bi-hand-thumbs-up" aria-hidden="true" />
          {votes} {votes === 1 ? 'voto útil' : 'votos útiles'}</span>)}
      actions={canAct && <ContentActions postId={post.id} item={post} userId={auth.user.id} token={auth.token} onChange={refresh} />}
    />
  </article>
}

export default function ForumHome({ auth, feed, scope, setScope, sort, setSort, community, setCommunity,
  query, setQuery, category, setCategory, refresh, mark, markingIds, feedError }) {
  const { rows, loading, error } = feed
  const counts = new Map()
  const matching = rows.filter(post => fold(post.title + ' ' + post.content).includes(fold(query)))
  for (const post of matching) {
    if (post.status === 'PUBLISHED') {
      const topic = post.category || 'General'
      counts.set(topic, (counts.get(topic) || 0) + 1)
    }
  }
  const topics = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a) || a.localeCompare(b, 'es'))
  const visible = category === 'Todas' ? matching :
    matching.filter(p => p.status === 'PUBLISHED' && (p.category || 'General') === category)
  const filters = category !== 'Todas' || query || community
  const favorites = scope === 'FAVORITES'
  const title = community?.name || (favorites ? 'Mis favoritos' : scope === 'FOLLOWING' ? 'Mis comunidades' : 'Foro académico')
  const popular = visible.filter(p => p.status === 'PUBLISHED' && p.votes > 0)
    .sort((a, b) => b.votes - a.votes).slice(0, 3)
  function clear() {
    setQuery('')
    setCategory('Todas')
    setCommunity(null)
  }
  function jump(id) {
    const target = document.getElementById('question-' + id)
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'start' })
  }
  return <section className="forum-home">
    <div className="forum-title">
      <h1>{title}</h1>
      <CreatePostForm key={auth.token ? 'member' : 'guest'} token={auth.token} initialCommunityId={community?.id}
        onCreated={() => { clear(); setScope('ALL'); setSort('RECENT'); refresh() }} />
    </div>
    <div className="forum-layout">
      <div className="questions">
        <div className="query-tools">
          <label className="question-search">
            <i className="bi bi-search" aria-hidden="true" />
            <input type="search" aria-label="Buscar publicaciones" placeholder="Buscar preguntas" value={query}
              onChange={e => setQuery(e.target.value)} />
          </label>
          <label><i className="bi bi-arrow-down-up" aria-hidden="true" />
            <select aria-label="Orden" value={sort} onChange={e => setSort(e.target.value)}>
              <option value="RECENT">Recientes</option><option value="FEATURED">Destacados</option>
            </select>
          </label>
        </div>
        <div className="query-summary">
          {auth.token && <select aria-label="Ver publicaciones" value={scope}
            onChange={e => { setScope(e.target.value); setCommunity(null); setCategory('Todas') }}>
            <option value="ALL">Todas</option><option value="FOLLOWING">Mis comunidades</option>
            <option value="FAVORITES">Mis favoritos</option>
          </select>}
          <select aria-label="Filtrar por categoría" className="topic-select" value={category} onChange={e => setCategory(e.target.value)}>
            <option value="Todas">Categorías</option>
            {Array.from(new Set([...topics, category])).filter(t => t !== 'Todas').map(t => <option key={t}>{t}</option>)}
          </select>
          <span className="result-count" role="status">{loading ? 'Actualizando…' : visible.length + (visible.length === 1 ? ' pregunta' : ' preguntas')}</span>
          {filters && <button onClick={clear}><i className="bi bi-x-lg" aria-hidden="true" /> Limpiar filtros</button>}
        </div>
        {feedError && <p role="alert">{feedError}</p>}
        <h2 className="visually-hidden">{sort === 'FEATURED' ? 'Preguntas destacadas' : 'Preguntas recientes'}</h2>
        <div className="lista-preguntas" aria-busy={!!loading}>
          {loading && !rows.length ? <div className="sin-resultados">Cargando publicaciones…</div>
          : error ? <div className="sin-resultados" role="alert">{error} <button onClick={refresh}>Reintentar carga</button></div>
          : !visible.length ? <div className="sin-resultados">
            <i className="bi bi-chat-square-text" aria-hidden="true" />
            <p>{filters ? 'No encontramos preguntas con esos filtros.' : favorites ? 'Todavía no guardaste preguntas. Usa el marcador de una publicación para verla aquí.'
              : scope === 'FOLLOWING' ? 'Sigue una comunidad para ver sus preguntas aquí.' : 'Todavía no hay publicaciones en el foro.'}</p>
            {scope !== 'ALL' && <button onClick={() => { clear(); setScope('ALL') }}>Ver todas las preguntas</button>}
          </div>
          : visible.map(post => <Question key={post.id} post={post} auth={auth} refresh={refresh} mark={mark}
              busy={!!loading || !!markingIds[post.id]} />)}
        </div>
      </div>
      <aside className="topic-rail" aria-label="Explorar el foro">
        <section>
          <h2><i className="bi bi-grid" aria-hidden="true" />Categorías</h2>
          {['Todas', ...topics].map(name => <button key={name} aria-pressed={category === name}
            onClick={() => setCategory(name)} className="topic-row">
            <i className={'topic-dot ' + tone(name)} aria-hidden="true" />
            {name}<span>{name === 'Todas' ? matching.length : counts.get(name)}</span>
          </button>)}
        </section>
        {!!popular.length && <section>
          <h2><i className="bi bi-graph-up-arrow" aria-hidden="true" />Más valoradas</h2>
          {popular.map(p => <button key={p.id} className="popular-post" onClick={() => jump(p.id)}>
            {p.title}<small>{p.votes} {p.votes === 1 ? 'voto útil' : 'votos útiles'}</small>
          </button>)}
        </section>}
      </aside>
    </div>
  </section>
}
