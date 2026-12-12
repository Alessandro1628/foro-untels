
import { useEffect, useState } from 'react'
import AuthPanel from './AuthPanel'
import ForumHome from './ForumHome'
import Projects from './Projects'
import { Notifications, VerifyEmail } from './Participation'
import Profile from './Profile'
import Moderation from './Moderation'
import { api } from './api'
import Library from './Library'
import Tutoring from './Tutoring'
import Communities from './Communities'
import Administration from './Administration'
import { useRows } from './useAcademic'
import './academic.css'
import './App.css'
import './Forum.css'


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
  const pageTitles = { foro: scope === 'FAVORITES' ? 'Favoritos' : 'Inicio', comunidades: 'Comunidades',
    proyectos: 'Proyectos', avisos: 'Avisos', biblioteca: 'Biblioteca', tutorias: 'Tutorías',
    reportes: 'Moderación', perfil: 'Mi perfil', admin: 'Administración' }
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [view, scope, community])
  useEffect(() => {
    if (!sidebarOpen) return
    const escape = e => { if (e.key === 'Escape') setSidebarOpen(false) }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [sidebarOpen])
  const [directoryVersion, setDirectoryVersion] = useState(0)
  function go(key) {
    if (key === 'comunidades') setDirectoryVersion(version => version + 1)
    setView(key)
    if (key === 'foro') {
      setScope('ALL')
      setCategoria('Todas')
      setBusqueda('')
      setCommunity(null)
      window.scrollTo(0, 0)
    }
    setSidebarOpen(false)
  }

  return (
    <div className="app app-shell">
      {loadingShell && (
        <div className="loading-screen" role="status" aria-live="polite">
          <div className="loading-brand">
            <div className="marca-icono"><i className="bi bi-chat-left-text-fill" aria-hidden="true" /></div>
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
          <div className="marca-icono"><i className="bi bi-chat-left-text-fill" aria-hidden="true" /></div>
          <div>
            <strong>Foro UNTELS</strong>
            <span>Comunidad académica</span>
          </div>
          <button type="button" className="sidebar-close" onClick={() => setSidebarOpen(false)}
            aria-label="Cerrar navegación"><i className="bi bi-x-lg"></i></button>
        </div>

        <nav className="sidebar-nav" aria-label="Navegación principal">
          <span className="nav-group">Explorar</span>
          {[
            ['foro','house-door','Inicio'],
            ['comunidades','people','Comunidades'],
            ['proyectos','briefcase','Proyectos'],
            ['biblioteca','book','Biblioteca'],
            ['tutorias','mortarboard','Tutorías'],
          ].map(([key,icon,label]) =>
            <button type="button" key={key}
              className={'sidebar-link ' + (view === key && (key !== 'foro' || scope !== 'FAVORITES') ? 'active' : '')}
              onClick={() => go(key)}>
              <i className={'bi bi-' + icon} aria-hidden="true" />
              <span>{label}</span>
            </button>
          )}
          {auth.token && <span className="nav-group">Mi espacio</span>}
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
          {['MODERATOR','ADMIN'].includes(auth.user?.role) && <span className="nav-group">Gestión</span>}
          {auth.user?.role === 'ADMIN' && <button className={'sidebar-link ' + (view === 'admin' ? 'active' : '')}
            onClick={() => go('admin')}><i className="bi bi-sliders" aria-hidden="true" />Administración</button>}
          {['MODERATOR','ADMIN'].includes(auth.user?.role) &&
            <button type="button" className={`sidebar-link ${view==='reportes'?'active':''}`}
              onClick={()=>{setView(view==='reportes'?'foro':'reportes');setSidebarOpen(false)}}>
              <i className="bi bi-shield-check" aria-hidden="true"></i>
              <span>Reportes pendientes</span>
            </button>}
        </nav>

        <div className="campus-mark" aria-hidden="true">
          <svg viewBox="0 0 220 71" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
            <path d="M3 66h214M18 66V33h46V20l46-15 46 15v13h46v33M64 66V21h92v45M18 39h46m92 0h46M74 65V31h72v34M98 65V47h24v18M72 43h76"/>
            {[28,40,52,168,180,192].map(x => <path key={x} d={'M'+x+' 46v6m0 5v6'} />)}
            {[85,96,107,118,129,140].map(x => <path key={x} d={'M'+x+' 34v5'} />)}
            <path d="M106 13h8m-4-4v8" stroke="#e9b854" />
          </svg>
          Universidad Nacional Tecnológica de Lima Sur
        </div>
      </aside>

      <div className="app-workspace">
        <header className="topbar">
          <button type="button" className="mobile-menu" onClick={() => setSidebarOpen(true)}
            aria-label="Abrir navegación"><i className="bi bi-list"></i></button>
          <div className="topbar-title">
            <i className="bi bi-house-door" aria-hidden="true" />
            <span>UNTELS</span><i className="bi bi-chevron-right" aria-hidden="true" />
            <strong>{pageTitles[view]}</strong>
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
          : view === 'comunidades' ? <Communities key={directoryVersion} onBack={() => setView('foro')} auth={auth} onFollowingChanged={refresh} onRead={c=>{setCommunity(c);setScope('ALL');setCategoria('Todas');setBusqueda('');setView('foro')}}/>
          : view === 'reportes' && auth.user ? <Moderation token={auth.token} onChanged={refresh} />
          : <ForumHome auth={auth} feed={feed} scope={scope} setScope={setScope} sort={sort} setSort={setSort}
              community={community} setCommunity={setCommunity} query={busqueda} setQuery={setBusqueda}
              category={categoria} setCategory={setCategoria} refresh={refresh} mark={mark}
              markingIds={markingIds} feedError={feedError} />}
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
