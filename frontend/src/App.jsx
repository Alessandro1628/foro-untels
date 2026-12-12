
import { useEffect, useState } from 'react'
import AuthPanel from './AuthPanel'
import CreatePostForm from './CreatePostForm'
import PostComments from './PostComments'
import Projects from './Projects'
import { Notifications, VerifyEmail } from './Participation'
import Profile from './Profile'
import Moderation from './Moderation'
import ContentActions from './ContentActions'
import { api } from './api'
import Library from './Library'
import Tutoring from './Tutoring'
import Communities from './Communities'
import Administration from './Administration'
import { useRows } from './useAcademic'
import './academic.css'
import './App.css'


function App() {
  const [auth, setAuth] = useState({ user: null, token: null })
  const [logoutModal, setLogoutModal] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [loadingShell, setLoadingShell] = useState(() =>
    Boolean(sessionStorage.getItem('foro.session'))
  )
  const [markingIds, setMarkingIds] = useState({})
  const [view, setView] = useState('foro')
  const [scope,setScope] = useState('ALL')
  const [restoreAttempt, setRestoreAttempt] = useState(0)
  const [restoreError, setRestoreError] = useState('')
  useEffect(() => {
    const token = sessionStorage.getItem('foro.session')
    if (!token) return
    const controller = new AbortController()
    api('auth/me', { token, signal: controller.signal }).then(user => {
      if (sessionStorage.getItem('foro.session') === token) {
        setAuth({ user, token }); setRestoreError('')
      }
      setLoadingShell(false)
    }).catch(e => {
      if (controller.signal.aborted || sessionStorage.getItem('foro.session') !== token) return
      if (e.status === 401) sessionStorage.removeItem('foro.session')
      else setRestoreError('No se pudo recuperar el perfil.')
      setLoadingShell(false)
    })
    return () => controller.abort()
  }, [restoreAttempt])

  const [verification, setVerification] = useState(() => new URLSearchParams(location.hash.slice(1)).get('verificar'))
  const [poll, setPoll] = useState(0)
  function updateNotices() { setPoll(n => n + 1) }
  const notices = useRows(auth.token && 'academic/notifications', auth.token, poll)
  const unread = notices.rows.filter(n => n.unread).length

  useEffect(() => {
    const token = auth.token
    if (!token) return
    const controller = new AbortController()
    async function sync() {
      if (document.hidden) return
      try {
        const user = await api('auth/me', { token, signal: controller.signal })
        if (controller.signal.aborted) return
        setAuth(current => current.token === token ? { token, user } : current)
        if (!['ADMIN', 'MODERATOR'].includes(user.role)) setView(v => v === 'reportes' ? 'foro' : v)
        updateNotices()
      } catch (e) {
        if (e.status !== 401 || controller.signal.aborted) return
        sessionStorage.removeItem('foro.session')
        setAuth({ token: null, user: null })
        setView('foro')
        setScope('ALL')
        setLogoutModal(false)
      }
    }
    const timer = window.setInterval(sync, 45000)
    window.addEventListener('focus', sync)
    return () => {
      controller.abort()
      window.clearInterval(timer)
      window.removeEventListener('focus', sync)
    }
  }, [auth.token])

  function login(session) {
    sessionStorage.setItem('foro.session', session.token)
    setRestoreError('')
    setAuth(session)
  }
  function logout() {
    setLogoutModal(true)
  }
  function confirmarLogout() {
    sessionStorage.removeItem('foro.session')
    setAuth({ user: null, token: null })
    setView('foro')
    setScope('ALL')
    setCommunity(null)
    setFeedError('')
    setLogoutModal(false)
  }
  function refresh() { setReloadKey(n => n + 1) }

  const [sort,setSort] = useState('RECENT')
  const [community,setCommunity] = useState(null)
  const [feedError,setFeedError] = useState('')
  async function mark(id, kind, active) {
    if (markingIds[id]) return
    setMarkingIds(ids => ({ ...ids, [id]: true }))
    try {
      await api('academic/feed/' + id + '/' + kind + '?active=' + active, { token: auth.token, method: 'PUT' })
      setFeedError('')
      refresh()
    } catch (err) {
      setFeedError(err.message)
    } finally {
      setMarkingIds(ids => {
        const next = { ...ids }
        delete next[id]
        return next
      })
    }
  }
  const [reloadKey, setReloadKey] = useState(0)
  const [busqueda, setBusqueda] = useState('')
  const [categoria, setCategoria] = useState('Todas')
  const params = new URLSearchParams({scope,sort,...(community && {community:community.id})})
  const feed = useRows('academic/feed?'+params,auth.token,reloadKey)
  const preguntas = feed.rows
  const cargando = feed.loading && preguntas.length === 0
  const error = feed.error

  // Crear categorias con los datos reales
  const categorias = [
    'Todas',
    ...new Set(
      preguntas.filter(pregunta => pregunta.status === 'PUBLISHED')
        .map(pregunta => pregunta.category || 'General')
    ),
  ]

  // Filtrar publicaciones por categoria y busqueda
  const preguntasFiltradas = preguntas.filter((pregunta) => {
    const coincideCategoria =
      categoria === 'Todas' ||
      (pregunta.status === 'PUBLISHED' && (pregunta.category || 'General') === categoria)

    const texto = `
      ${pregunta.title || ''}
      ${pregunta.content || ''}
    `.toLowerCase()

    const coincideBusqueda = texto.includes(
      busqueda.trim().toLowerCase()
    )

    return coincideCategoria && coincideBusqueda
  })

  function formatearFecha(fecha) {
    if (!fecha) return 'Sin fecha'

    return new Date(fecha).toLocaleDateString('es-PE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  }

  return (
    <div className="app app-shell">
      {loadingShell && (
        <div className="loading-screen" role="status" aria-live="polite">
          <div className="loading-brand">
            <div className="marca-icono">U</div>
            <strong>Foro Académico UNTELS</strong>
          </div>
          <div className="loading-progress" aria-label="Cargando página">
            <span></span>
          </div>
        </div>
      )}

      {sidebarOpen && <button type="button" className="sidebar-backdrop" aria-label="Cerrar menú"
        onClick={() => setSidebarOpen(false)} />}

      <aside className={`sidebar ${sidebarOpen ? 'sidebar-abierta' : ''}`}>
        <div className="sidebar-brand">
          <div className="marca-icono">U</div>
          <div>
            <strong>Foro Académico</strong>
            <span>UNTELS</span>
          </div>
          <button type="button" className="sidebar-close" onClick={() => setSidebarOpen(false)}
            aria-label="Cerrar navegación"><i className="bi bi-x-lg"></i></button>
        </div>

        <nav className="sidebar-nav" aria-label="Navegacion principal">
          {[
            ['foro','house-door','Inicio'],
            ['comunidades','people','Comunidades'],
            ['proyectos','briefcase','Proyectos'],
            ['biblioteca','book','Biblioteca'],
            ['tutorias','mortarboard','Tutorías'],
            ...(auth.user?.role==='ADMIN' ? [['admin','sliders','Administración']] : [])
          ].map(([key,icon,label]) =>
            <button type="button" key={key}
              className={`sidebar-link ${(key==='foro' ? view==='foro' && scope==='ALL' : view===key) || (key==='comunidades' && view==='comunidad')?'active':''}`}
              onClick={()=>{setView(key==='comunidades'?'comunidad':key);if(key==='foro')setScope('ALL');setCommunity(null);setSidebarOpen(false)}}>
              <i className={`bi bi-${icon}`} aria-hidden="true"></i>
              <span>{label}</span>
            </button>
          )}
          {auth.token && <button type="button" aria-label="Avisos"
            className={'sidebar-link ' + (view === 'avisos' ? 'active' : '')}
            onClick={() => { setView('avisos'); setSidebarOpen(false); updateNotices() }}>
            <i className="bi bi-bell" aria-hidden="true" /><span>Avisos</span>
            {unread > 0 && <span className="unread-total">{unread}</span>}
          </button>}
          {auth.token &&
            <button type="button"
              className={`sidebar-link ${view==='foro' && scope==='FAVORITES'?'active':''}`}
              onClick={()=>{setView('foro');setScope('FAVORITES');setCommunity(null);setCategoria('Todas');setBusqueda('');setSidebarOpen(false)}}>
              <i className="bi bi-bookmark-fill" aria-hidden="true"></i>
              <span>Favoritos</span>
            </button>}
          {['MODERATOR','ADMIN'].includes(auth.user?.role) &&
            <button type="button" className={`sidebar-link ${view==='reportes'?'active':''}`}
              onClick={()=>{setView(view==='reportes'?'foro':'reportes');setSidebarOpen(false)}}>
              <i className="bi bi-shield-check" aria-hidden="true"></i>
              <span>Reportes pendientes</span>
            </button>}
        </nav>

        <div className="sidebar-categories">
          <p>CATEGORÍAS</p>
          {categorias.map(item =>
            <button type="button" key={item}
              className={`sidebar-category ${categoria===item?'active':''}`}
              onClick={()=>{setCategoria(item);setView('foro');setSidebarOpen(false)}}>{item}</button>
          )}
        </div>
      </aside>

      <div className="app-workspace">
        <header className="topbar">
          <button type="button" className="mobile-menu" onClick={() => setSidebarOpen(true)}
            aria-label="Abrir navegación"><i className="bi bi-list"></i></button>
          <div className="topbar-title">
            <span>Portal académico</span>
            <strong>{view==='proyectos'?'Proyectos':view==='avisos'?'Avisos':view==='foro'?'Inicio':view==='comunidad'||view==='comunidades'?'Comunidades':view==='biblioteca'?'Biblioteca':view==='tutorias'?'Tutorías':view==='reportes'?'Moderación':view==='perfil'?'Mi perfil':'Administración'}</strong>
          </div>
          <AuthPanel user={auth.user} onLogin={login} onLogout={logout}
            onProfile={() => setView(view === 'perfil' ? 'foro' : 'perfil')} />
        </header>

        <main className="contenedor-layout">

        <section className="contenido-principal">
          {verification && <VerifyEmail code={verification} onClose={() => setVerification(null)}
            onVerified={() => { refresh(); setRestoreAttempt(n => n + 1) }} />}
          {restoreError && <p role="alert">{restoreError} <button onClick={() => setRestoreAttempt(n => n + 1)}>Reintentar sesión</button></p>}
          {view === 'perfil' && auth.user ? <Profile user={auth.user} token={auth.token}
            onSave={user => setAuth(current => ({ ...current, user }))} onClose={() => setView('foro')} />
          : view === 'proyectos' ? <Projects key={auth.user?.id ?? 'guest'} token={auth.token} />
          : view === 'avisos' && auth.token ? <Notifications source={notices} auth={auth} refresh={updateNotices} />
          : view === 'biblioteca' ? <Library key={auth.user?.id ?? 'guest'} auth={auth}/>
          : view === 'tutorias' ? <Tutoring key={auth.user?.id ?? 'guest'} auth={auth}/>
          : view === 'admin' && auth.user?.role==='ADMIN' ? <Administration token={auth.token}/>
          : view === 'comunidad' ? (
            <section className="vista-comunidad" aria-labelledby="titulo-comunidad">
              <div className="bienvenida comunidad-hero">
                <p className="subtitulo">COMUNIDAD UNIVERSITARIA UNTELS</p>
                <h1 id="titulo-comunidad">Conecta, comparte y aprende.</h1>
                <p>Encuentra espacios académicos y participa en conversaciones con la comunidad.</p>
              </div>
              <div className="comunidad-grid">
                <button type="button" className="comunidad-card" onClick={() => setView('comunidades')}>
                  <i className="bi bi-people-fill" aria-hidden="true"></i>
                  <h2>Comunidades académicas</h2>
                  <p>Explora comunidades por carrera, área de conocimiento y proyecto.</p>
                  <span>Explorar comunidades <i className="bi bi-arrow-right" aria-hidden="true"></i></span>
                </button>
                <button type="button" className="comunidad-card" onClick={() => setView('foro')}>
                  <i className="bi bi-chat-square-text-fill" aria-hidden="true"></i>
                  <h2>Conversaciones abiertas</h2>
                  <p>Comparte dudas, propuestas y respuestas entre estudiantes.</p>
                  <span>Ir a conversaciones <i className="bi bi-arrow-right" aria-hidden="true"></i></span>
                </button>
                <button type="button" className="comunidad-card" onClick={() => setView('tutorias')}>
                  <i className="bi bi-mortarboard-fill" aria-hidden="true"></i>
                  <h2>Aprendizaje colaborativo</h2>
                  <p>Encuentra tutorías y construye conocimiento con apoyo de la comunidad.</p>
                  <span>Ver tutorías <i className="bi bi-arrow-right" aria-hidden="true"></i></span>
                </button>
              </div>
            </section>
          )
          : view === 'comunidades' ? <Communities auth={auth} onFollowingChanged={refresh} onRead={c=>{setCommunity(c);setScope('ALL');setCategoria('Todas');setBusqueda('');setView('foro')}}/>
          : view === 'reportes' && auth.user ? <Moderation token={auth.token} onChanged={refresh} />
          : <>
          <div className="bienvenida">
            <p className="subtitulo">
              COMUNIDAD ACADÉMICA UNTELS
            </p>
            <h1>Aprendemos mejor juntos.</h1>
            <p>
              Un espacio para preguntar, compartir conocimientos
              y resolver dudas académicas.
            </p>
          </div>


          <CreatePostForm key={`${auth.user?.id ?? 'visitante'}-${community?.id ?? 'all'}`}
            token={auth.token}
            initialCommunityId={community?.id}
            onCreated={refresh}
          />


          <div className="feed-controls">
            <label>Orden<select value={sort} onChange={e=>setSort(e.target.value)}><option value="RECENT">Recientes</option><option value="FEATURED">Destacados</option></select></label>
            {auth.token && <label>Ver publicaciones<select value={scope} onChange={e=>{setScope(e.target.value);setCommunity(null)}}>
              <option value="ALL">Todas</option><option value="FOLLOWING">Mis comunidades</option><option value="FAVORITES">Mis favoritos</option>
            </select></label>}
            {community && <button onClick={()=>setCommunity(null)}>{community.name} · Quitar filtro</button>}
          </div>{feedError && <p role="alert">{feedError}</p>}
          <div className="buscador">
            <input
              type="search"
              aria-label="Buscar publicaciones"
              placeholder="Buscar preguntas o temas académicos..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>

          <div className="titulo-seccion">
            <div>
              <h2>{sort==='FEATURED'?'Preguntas destacadas':'Preguntas recientes'}</h2>
              <p>
                Explora las conversaciones de nuestra comunidad.
              </p>
            </div>
            <span className="contador">
              {preguntasFiltradas.length} preguntas
            </span>
          </div>

          <div className="lista-preguntas">
            {cargando ? (
              <div className="sin-resultados">
                Cargando publicaciones...
              </div>
            ) : error ? (
              <div className="sin-resultados">
                {error}
                <button onClick={refresh}>Reintentar carga</button>
              </div>
            ) : preguntasFiltradas.length === 0 ? (
              <div className="sin-resultados">
                {preguntas.length === 0
                  ? 'Todavía no hay publicaciones en el foro.'
                  : 'No encontramos preguntas con esos filtros.'}
              </div>
            ) : (
              preguntasFiltradas.map((pregunta) => (
                <article
                  className="tarjeta-pregunta"
                  key={pregunta.id}
                >
                  {pregunta.status==='PUBLISHED' && auth.token && <div className="acciones-superiores">
                    <button className={`btn-favorito-icono ${pregunta.favorite?'activo':''}`}
                      type="button"
                      title={pregunta.favorite?'Quitar de favoritos':'Guardar en favoritos'}
                      aria-label={pregunta.favorite?'Quitar de favoritos':'Guardar en favoritos'}
                      disabled={feed.loading || Boolean(markingIds[pregunta.id])}
                      onClick={()=>mark(pregunta.id,'favorite',!pregunta.favorite)}>
                      <i className={`bi ${pregunta.favorite?'bi-bookmark-fill':'bi-bookmark'}`} aria-hidden="true"></i>
                    </button>
                    <ContentActions postId={pregunta.id} item={pregunta} userId={auth.user?.id} token={auth.token} onChange={refresh} />
                  </div>}
                  {pregunta.category && <span className="etiqueta-categoria">
                    {pregunta.category || 'General'}
                  </span>}

                  {pregunta.communityName && <p>Comunidad: {pregunta.communityName}</p>}
                  <h3>{pregunta.title}</h3>

                  <p>{pregunta.content}</p>

                  <div className="pie-pregunta">
                    <span>
                      {pregunta.authorName || (pregunta.authorId ? 'Usuario' : 'Autoría oculta')}
                      {pregunta.institutionalBadge && <span className="affiliation">{pregunta.institutionalBadge}</span>}
                    </span>

                    <span>
                      📅 {formatearFecha(pregunta.createdAt)}
                    </span>
                  </div>

                  {pregunta.status==='PUBLISHED' && <div className="interacciones-publicacion">
                    {auth.token && <button className={`btn-voto-icono ${pregunta.voted?'activo':''}`}
                      type="button"
                      title={pregunta.voted?'Voto registrado':'Votar como útil'}
                      aria-label={pregunta.voted?'Voto registrado':'Votar como útil'}
                      disabled={feed.loading || Boolean(markingIds[pregunta.id])}
                      onClick={()=>mark(pregunta.id,'vote',!pregunta.voted)}>
                      <i className="bi bi-hand-thumbs-up" aria-hidden="true"></i>
                    </button>}
                    <span className="contador-votos">{pregunta.votes} votos útiles</span>
                  </div>}
                  <PostComments key={auth.user?.id ?? 'visitante'} userId={auth.user?.id} withdrawn={pregunta.status === 'WITHDRAWN'} onThreadChange={refresh}
                    postId={pregunta.id}
                    token={auth.token}
                  />

                </article>
              ))
            )}
          </div>

          <p className="aviso-demo">
            Publicaciones obtenidas desde Forum Service
            y PostgreSQL.
          </p>
          </>}
        </section>

        </main>
      </div>
      {logoutModal && (
        <div className="logout-fondo modal fade show d-block" role="presentation" tabIndex="-1" onMouseDown={e => {
          if (e.target === e.currentTarget) setLogoutModal(false)
        }}>
          <section className="logout-modal" role="dialog" aria-modal="true" aria-labelledby="logout-titulo">
            <div className="logout-icono"><i className="bi bi-box-arrow-right" aria-hidden="true"></i></div>
            <h2 id="logout-titulo">¿Cerrar sesión?</h2>
            <p>Tu sesión actual se cerrará y deberás iniciar sesión nuevamente para participar.</p>
            <div className="logout-actions">
              <button type="button" className="logout-cancelar" onClick={() => setLogoutModal(false)}>Cancelar</button>
              <button type="button" className="logout-confirmar" onClick={confirmarLogout}>
                <i className="bi bi-box-arrow-right" aria-hidden="true"></i> Cerrar sesión
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

export default App
