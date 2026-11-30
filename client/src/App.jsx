import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Command, Compass, Grid2X2, Heart, Home, Menu, Moon, Search, Sparkles, Sun, X } from 'lucide-react'
import AppCard, { BrandLogo } from './components/AppCard.jsx'
import DepartmentCard from './components/DepartmentCard.jsx'
import Sidebar from './components/Sidebar.jsx'
import WelcomeScreen from './components/WelcomeScreen.jsx'
import AccountPages from './components/AccountPages.jsx'
import AdminDashboard from './components/AdminDashboard.jsx'
import { getAuthConfig, getAuthSession, signOut, updateMyProfile } from './lib/authApi.js'
import { getMyFavourites, getMyRecentApps, getPublicApps, getPublicDepartments, recordMyRecentApp, setMyFavourite } from './lib/catalogApi.js'
import { getDepartmentIcon } from './lib/departmentIcons.js'
import { activateGuestSession } from './lib/guestSession.js'
import { apps, departments } from './data/catalog.js'

const navItems = [{ label: 'Home', icon: Home, path: '/' }, { label: 'Apps', icon: Grid2X2, path: '/apps' }, { label: 'Departments', icon: Compass, path: '/departments' }, { label: 'Favourites', icon: Heart, path: '/favourites' }]
const readStoredList = (key, fallback) => {
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    return Array.isArray(saved) ? saved : fallback
  } catch {
    return fallback
  }
}
const catalogIds = new Set(apps.map(app => app.id))

export default function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const path = location.pathname.replace(/\/$/, '') || '/'
  const [catalogApps, setCatalogApps] = useState(() => apps.map(app => ({ ...app, androidUrl: app.androidUrl || '', iosUrl: app.iosUrl || '', active: app.active !== false, featured: Boolean(app.featured), addedAt: app.addedAt || null })))
  const defaultIconNames = { communication: 'MessageCircle', 'social-media': 'Users', 'shopping-ecommerce': 'ShoppingBag', 'food-dining': 'Utensils', 'grocery-essentials': 'ShoppingBasket', 'travel-transportation': 'Plane', 'entertainment-streaming': 'Clapperboard', 'education-learning': 'GraduationCap', 'jobs-careers': 'BriefcaseBusiness', 'healthcare-fitness': 'HeartPulse', 'ai-technology': 'Sparkles' }
  const [catalogDepartments, setCatalogDepartments] = useState(() => departments.map((department, index) => ({ ...department, iconName: defaultIconNames[department.id], active: department.active !== false, sortOrder: department.sortOrder || index + 1 })))
  const departmentById = id => catalogDepartments.find(department => department.id === id)
  const departmentId = path.startsWith('/departments/') ? path.split('/')[2] : null
  const foundDepartment = departmentId ? departmentById(departmentId) : null
  const activeDepartment = foundDepartment?.active !== false ? foundDepartment : null
  const section = activeDepartment?.name ?? (navItems.find(item => item.path === path)?.label || ({ '/profile': 'My Profile', '/account': 'My Account', '/settings': 'Settings', '/notifications': 'Notifications', '/about': 'About ONEHUB', '/help': 'Help & Support', '/privacy': 'Privacy Policy', '/terms': 'Terms & Conditions' }[path] || 'Home'))

  const [query, setQuery] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 761px)').matches)
  const [dark, setDark] = useState(() => { try { return localStorage.getItem('onehub:theme') === 'dark' } catch { return false } })
  const [authReady, setAuthReady] = useState(false)
  const [authConfig, setAuthConfig] = useState(null)
  const [apiAvailable, setApiAvailable] = useState(false)
  const [user, setUser] = useState(null)
  const [displayName, setDisplayName] = useState(() => { try { return localStorage.getItem('onehub:display-name') || '' } catch { return '' } })
  const [notifications, setNotifications] = useState(() => { try { return JSON.parse(localStorage.getItem('onehub:notifications')) || { productUpdates: true, appAnnouncements: true } } catch { return { productUpdates: true, appAnnouncements: true } } })
  const [showRecent, setShowRecent] = useState(() => { try { return localStorage.getItem('onehub:show-recent') !== 'false' } catch { return true } })
  const [favorites, setFavorites] = useState(() => readStoredList('onehub:favourites', ['whatsapp', 'gmail']).filter(id => catalogIds.has(id)))
  const [recent, setRecent] = useState(() => readStoredList('onehub:recent', ['whatsapp', 'gmail', 'instagram']).filter(id => catalogIds.has(id)))
  const [notice, setNotice] = useState('')

  useEffect(() => { try { localStorage.setItem('onehub:theme', dark ? 'dark' : 'light') } catch { /* Theme remains available for this page load. */ } }, [dark])
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light' }, [dark])
  useEffect(() => { try { localStorage.setItem('onehub:notifications', JSON.stringify(notifications)) } catch { /* Preferences are optional. */ } }, [notifications])
  useEffect(() => { try { localStorage.setItem('onehub:show-recent', String(showRecent)) } catch { /* Preference is optional. */ } }, [showRecent])
  useEffect(() => { try { localStorage.setItem('onehub:display-name', displayName) } catch { /* Profile label is optional. */ } }, [displayName])
  useEffect(() => {
    let active = true
    const guestSession = (() => { try { return sessionStorage.getItem('onehub:guest') === '1' } catch { return false } })()
    Promise.allSettled([getAuthConfig(), getAuthSession(), getPublicApps(), getPublicDepartments()]).then(([configResult, sessionResult, appResult, departmentResult]) => {
      if (!active) return
      if (configResult.status === 'fulfilled') { setAuthConfig(configResult.value); setApiAvailable(true) }
      if (!guestSession && sessionResult.status === 'fulfilled' && sessionResult.value.authenticated) setUser(sessionResult.value.user)
      if (guestSession) setUser({ id: 'guest', name: 'Guest User', accountType: 'Guest', email: null, phone: null, picture: null })
      if (appResult.status === 'fulfilled' && appResult.value.length) setCatalogApps(appResult.value.map(app => ({ ...app, androidUrl: app.androidUrl || '', iosUrl: app.iosUrl || '', active: app.active !== false, featured: Boolean(app.featured) })))
      if (departmentResult.status === 'fulfilled' && departmentResult.value.length) setCatalogDepartments(departmentResult.value.map(department => ({ ...department, icon: getDepartmentIcon(department) })))
      setAuthReady(true)
    })
    return () => { active = false }
  }, [])
  useEffect(() => { if (user && user.accountType !== 'Guest') return; try { localStorage.setItem('onehub:favourites', JSON.stringify(favorites)) } catch { /* Keep guest directory usable without browser storage. */ } }, [favorites, user])
  useEffect(() => { if (user && user.accountType !== 'Guest') return; try { localStorage.setItem('onehub:recent', JSON.stringify(recent)) } catch { /* Recent activity is optional. */ } }, [recent, user])
  useEffect(() => {
    if (!user || user.accountType === 'Guest') {
      if (authReady) {
        setFavorites(readStoredList('onehub:favourites', ['whatsapp', 'gmail']).filter(id => catalogIds.has(id)))
        setRecent(readStoredList('onehub:recent', ['whatsapp', 'gmail', 'instagram']).filter(id => catalogIds.has(id)))
      }
      return
    }
    let active = true
    Promise.allSettled([getMyFavourites(), getMyRecentApps()]).then(([favouriteResult, recentResult]) => {
      if (!active) return
      if (favouriteResult.status === 'fulfilled') setFavorites(favouriteResult.value.appIds.filter(id => catalogIds.has(id)))
      if (recentResult.status === 'fulfilled') setRecent(recentResult.value.apps.map(item => item.id).filter(id => catalogIds.has(id)).slice(0, 6))
    })
    return () => { active = false }
  }, [user?.id, user?.accountType, authReady])

  const matchesQuery = app => {
    const departmentNames = app.departmentIds.map(id => departmentById(id)?.name || '').join(' ')
    return `${app.name} ${app.description} ${departmentNames}`.toLowerCase().includes(query.trim().toLowerCase())
  }
  const filteredApps = useMemo(() => catalogApps.filter(app => app.active !== false).filter(matchesQuery), [catalogApps, query, catalogDepartments])
  const departmentApps = useMemo(() => activeDepartment ? catalogApps.filter(app => app.active !== false && app.departmentIds.includes(activeDepartment.id)).filter(matchesQuery) : [], [catalogApps, activeDepartment, query, catalogDepartments])
  const popularDepartments = catalogDepartments.filter(department => department.active !== false).sort((a,b) => a.sortOrder - b.sortOrder).map(department => ({ ...department, count: catalogApps.filter(app => app.active !== false && app.departmentIds.includes(department.id)).length }))
  const frequentlyUsed = ['whatsapp', 'gmail', 'instagram', 'youtube'].map(id => catalogApps.find(app => app.id === id)).filter(app => app && app.active !== false)

  const toggleFavorite = id => {
    const favourite = !favorites.includes(id)
    setFavorites(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id])
    if (user && user.accountType !== 'Guest') setMyFavourite(id, favourite).catch(error => setNotice(error.message))
  }
  const trackLaunch = app => {
    setRecent(current => [app.id, ...current.filter(id => id !== app.id)].slice(0, 6))
    if (user && user.accountType !== 'Guest') recordMyRecentApp(app.id).catch(error => setNotice(error.message))
  }
  const onGuest = () => activateGuestSession(setUser)
  const onAuthenticated = account => { try { sessionStorage.removeItem('onehub:guest') } catch { /* No guest marker to clear. */ }; setUser(account) }
  const onSaveProfile = async (field, value) => {
    if (user?.accountType === 'Guest') {
      if (field !== 'displayName') throw new Error('Guest accounts do not have a ONEHUB username.')
      setDisplayName(value.trim())
      return
    }
    const result = await updateMyProfile({ [field]: value })
    setUser(result.user)
  }
  const onLogout = async () => { try { await signOut() } catch { /* Clear local access even if the auth server is unavailable. */ }; try { sessionStorage.removeItem('onehub:guest') } catch { /* Session storage may be disabled. */ }; setUser(null); setSidebarOpen(false); navigate('/') }
  const onShare = async () => { const shareData = { title: 'ONEHUB', text: 'Your Daily Apps. One Place.', url: window.location.origin }; try { if (navigator.share) await navigator.share(shareData); else { await navigator.clipboard.writeText(shareData.url); setNotice('ONEHUB link copied to clipboard.') } } catch { /* User closed the share sheet. */ } }
  const onRate = () => setNotice('ONEHUB does not have a public store listing yet.')
  const onNavigate = destination => { navigate(destination); setQuery(''); setNotice(''); setSidebarOpen(false) }
  const toggleNotification = key => setNotifications(current => ({ ...current, [key]: !current[key] }))
  const profileName = user?.accountType === 'Guest' ? displayName.trim() || 'Guest User' : user?.displayName || user?.name || 'ONEHUB user'
  const accountPage = ({ '/profile': 'profile', '/account': 'account', '/settings': 'settings', '/notifications': 'notifications', '/about': 'about', '/help': 'help', '/privacy': 'privacy', '/terms': 'terms' })[path]
  const showNav = label => {
    const destination = navItems.find(item => item.label === label)
    if (destination) navigate(destination.path)
    setQuery('')
    setNotice('')
    setSidebarOpen(false)
  }
  const openDepartment = department => {
    navigate(`/departments/${department.id}`)
    setQuery('')
    setNotice('')
    setSidebarOpen(false)
  }
  const appCard = app => <AppCard key={app.id} app={app} onLaunch={trackLaunch} favorite={favorites.includes(app.id)} onFavorite={toggleFavorite} />

  if (!authReady) return <main className={`welcome-screen ${dark ? 'dark' : ''}`}><div className="welcome-loading"><div className="brand-mark"><Command size={20} /></div><span>Opening ONEHUB…</span></div></main>
  if (path === '/admin' || path.startsWith('/admin/')) return <AdminDashboard apps={catalogApps} departments={catalogDepartments} onAppsChange={setCatalogApps} onDepartmentsChange={setCatalogDepartments} dark={dark} onToggleTheme={setDark} />
  if (!user) return <WelcomeScreen authConfig={authConfig} apiAvailable={apiAvailable} onGuest={onGuest} onAuthenticated={onAuthenticated} />

  return <div className={`app-shell ${dark ? 'dark' : ''}`}>
    <Sidebar open={sidebarOpen} user={user} name={profileName} pathname={path} dark={dark} onToggleTheme={setDark} onNavigate={onNavigate} onLogout={onLogout} onShare={onShare} onRate={onRate} />

    <main className="main-panel">
      <header className="topbar"><div className="topbar-left"><button className="menu-toggle" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label="Open menu"><Menu size={20} /></button><span className="breadcrumb">Workspace <span>/</span> <b>{section}</b></span></div><div className="topbar-actions"><button className="icon-button theme-toggle" onClick={() => setDark(!dark)} aria-label={`Switch to ${dark ? 'light' : 'dark'} theme`}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button><button className="help-button" onClick={() => onNavigate('/help')}><span>Help</span></button><button className="sign-in" onClick={() => onNavigate('/profile')}>{profileName} <ArrowRight size={15} /></button></div></header>

      <div className="content-wrap">
        {!accountPage && <><section className="welcome-row"><div><div className="eyebrow"><Sparkles size={14} /> {activeDepartment ? 'BROWSE A DEPARTMENT' : 'YOUR DIGITAL HOME'}</div><h1>{activeDepartment ? activeDepartment.name : path === '/' ? <>Everything, <span>in one place.</span></> : section}</h1><p>{activeDepartment ? activeDepartment.description : path === '/' ? 'Your everyday apps, thoughtfully organized.' : `Explore your ${section.toLowerCase()} in ONEHUB.`}</p></div><span className="date-chip"><span className="live-dot" /> {activeDepartment ? `${departmentApps.length} curated apps` : 'Your hub is ready'}</span></section>

        <label className="search-box"><Search size={19} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder={activeDepartment ? `Search ${activeDepartment.name}...` : 'Search apps, services, or departments...'} aria-label={activeDepartment ? `Search ${activeDepartment.name}` : 'Search apps, services, or departments'} /><kbd>⌘ K</kbd><span className="search-hint">Try “communication” or “travel”</span></label></>}
        {notice && <div className="notice"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Dismiss"><X size={16} /></button></div>}

        {accountPage ? <section className="section-block account-content"><AccountPages page={accountPage} user={user} displayName={profileName} onSaveProfile={onSaveProfile} onLogout={onLogout} onSwitchAccount={onLogout} dark={dark} onToggleTheme={setDark} notifications={notifications} onToggleNotification={toggleNotification} showRecent={showRecent} onToggleRecent={() => setShowRecent(value => !value)} onNavigate={onNavigate} /></section>
        : activeDepartment ? <section className="section-block department-page">
            <button className="back-link" onClick={() => showNav('Departments')}><ArrowLeft size={15} /> Back to departments</button>
            <div className="section-heading"><div><div className="eyebrow muted">OFFICIAL APP DIRECTORY</div><h2>Apps in {activeDepartment.name}</h2></div><span className="result-count">{departmentApps.length} {departmentApps.length === 1 ? 'app' : 'apps'}</span></div>
            {departmentApps.length ? <div className="app-grid">{departmentApps.map(appCard)}</div> : <div className="empty-state">No apps match this search in {activeDepartment.name}.</div>}
          </section>
          : query ? <section className="section-block"><div className="section-heading"><div><div className="eyebrow muted">SEARCH RESULTS</div><h2>Matches for “{query}”</h2></div><span className="result-count">{filteredApps.length} {filteredApps.length === 1 ? 'result' : 'results'}</span></div>{filteredApps.length ? <div className="app-grid">{filteredApps.map(appCard)}</div> : <div className="empty-state">No apps found. Try another search.</div>}</section>
          : path === '/departments' ? <section className="section-block"><div className="section-heading"><div><div className="eyebrow muted">BROWSE BY INTEREST</div><h2>All departments</h2></div><span className="result-count">{popularDepartments.length} categories</span></div><div className="department-grid">{popularDepartments.map(department => <DepartmentCard key={department.id} department={department} count={department.count} onOpen={openDepartment} />)}</div></section>
          : path === '/apps' || path === '/favourites' ? <section className="section-block"><div className="section-heading"><div><div className="eyebrow muted">YOUR COLLECTION</div><h2>{path === '/favourites' ? 'Your favourites' : 'All apps'}</h2></div><span className="result-count">{path === '/favourites' ? filteredApps.filter(app => favorites.includes(app.id)).length : filteredApps.length} apps</span></div>{(path === '/favourites' ? filteredApps.filter(app => favorites.includes(app.id)) : filteredApps).length ? <div className="app-grid">{(path === '/favourites' ? filteredApps.filter(app => favorites.includes(app.id)) : filteredApps).map(appCard)}</div> : <div className="empty-state">{path === '/favourites' ? 'No favourites yet. Tap the heart on an app to save it here.' : 'No apps match this search.'}</div>}</section>
          : path === '/' ? <>
            <section className="featured-section"><div className="featured-copy"><div className="featured-label"><span className="featured-spark"><Sparkles size={13} /></span> A BETTER WAY TO GET THERE</div><h2>Your digital life,<br />a little more <em>together.</em></h2><p>Find the apps you need, right when you need them. No clutter. Just your everyday, made easier.</p><button onClick={() => showNav('Apps')}>Explore all apps <ArrowRight size={16} /></button><div className="featured-pagination"><span className="active" /><span /><span /></div></div><div className="orbit-visual"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="orbit-center"><div className="brand-mark"><Command size={24} /></div><b>ONE<span>HUB</span></b></div><div className="orbit-bubble bubble-wa">wa</div><div className="orbit-bubble bubble-g">M</div><div className="orbit-bubble bubble-play">▶</div><div className="orbit-bubble bubble-bag">a</div><div className="orbit-dot dot-one" /><div className="orbit-dot dot-two" /></div><div className="feature-number">01 <span>/ 03</span></div></section>

            <section className="section-block frequent-block"><div className="section-heading"><div><div className="eyebrow muted">RIGHT WHERE YOU LEFT OFF</div><h2>Frequently used</h2></div><button className="text-link" onClick={() => showNav('Apps')}>See all apps <ArrowRight size={15} /></button></div><div className="app-grid">{frequentlyUsed.map(appCard)}</div></section>
            <section className="section-block departments-block"><div className="section-heading"><div><div className="eyebrow muted">A PLACE FOR EVERYTHING</div><h2>Popular departments</h2></div><button className="text-link" onClick={() => showNav('Departments')}>All departments <ArrowRight size={15} /></button></div><div className="department-grid compact">{popularDepartments.slice(0, 4).map(department => <DepartmentCard key={department.id} department={department} count={department.count} onOpen={openDepartment} />)}</div></section>
            {showRecent && <section className="section-block recent-block"><div className="section-heading"><div><div className="eyebrow muted">PICK UP WHERE YOU LEFT OFF</div><h2>Recently opened</h2></div><span className="result-count">On this device</span></div><div className="recent-list">{recent.slice(0, 4).map((id, index) => { const app = catalogApps.find(item => item.id === id); return app && <a className="recent-item" href={app.websiteUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackLaunch(app)} key={app.id}><BrandLogo app={app} className="app-icon small" /><span><b>{app.name}</b><small>{app.description}</small></span><span className="recent-time">{index === 0 ? 'Recently' : 'Opened before'}</span><ArrowRight size={15} /></a> })}</div></section>}
            <footer className="footer"><span>© 2026 ONEHUB. Your apps, all together.</span><div><button onClick={() => onNavigate('/privacy')}>Privacy</button><button onClick={() => onNavigate('/terms')}>Terms</button><button onClick={() => onNavigate('/about')}>About</button></div></footer>
          </>
          : <section className="section-block"><div className="empty-state">This page isn’t available. <button className="inline-link" onClick={() => showNav('Home')}>Go home</button></div></section>}
      </div>
    </main>
    <nav className="mobile-nav">{navItems.map(({ label, icon: Icon }) => <button key={label} className={section === label ? 'active' : ''} onClick={() => showNav(label)}><Icon size={19} /><span>{label}</span></button>)}</nav>
  </div>
}
