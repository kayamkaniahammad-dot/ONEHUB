import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Activity, AppWindow, ArrowDown, ArrowLeft, ArrowUp, BadgeCheck, Building2,
  Check, ChevronRight, CircleAlert, Command, ExternalLink, Eye, EyeOff,
  LayoutDashboard, LockKeyhole, LogOut, Plus, Search, ShieldCheck, Trash2,
  Upload, X,
} from 'lucide-react'
import { adminLogin, createAdminApp, createAdminDepartment, deleteAdminApp, getAdminApps, getAdminDepartments, getAdminSession, getAdminStats, reorderAdminDepartments, updateAdminApp, updateAdminDepartment } from '../lib/adminApi.js'
import { signOut } from '../lib/authApi.js'
import { departmentIcons } from '../lib/departmentIcons.js'
import { BrandLogo } from './AppCard.jsx'

const tabs = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'apps', label: 'Apps', icon: AppWindow },
  { id: 'departments', label: 'Departments', icon: Building2 },
]
const colors = ['blue', 'pink', 'orange', 'red', 'green', 'teal', 'indigo', 'purple', 'cyan', 'slate', 'rose', 'violet']
const blankApp = { name: '', description: '', websiteUrl: '', androidUrl: '', iosUrl: '', departmentIds: [], logo: '', active: true, featured: false }
const blankDepartment = { name: '', description: '', iconName: 'MessageCircle', active: true, sortOrder: 1, color: 'indigo' }
const toSlug = value => value.toLowerCase().trim().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

function AppEditor({ app, departments, onClose, onSave }) {
  const [draft, setDraft] = useState(() => app ? { ...app, departmentIds: [...app.departmentIds] } : { ...blankApp })
  const [logoError, setLogoError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  const update = (key, value) => setDraft(current => ({ ...current, [key]: value }))
  const handleLogo = event => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) { setLogoError('Choose an image file.'); return }
    if (file.size > 2 * 1024 * 1024) { setLogoError('Logo files must be 2 MB or smaller.'); return }
    const reader = new FileReader()
    reader.onload = () => { setDraft(current => ({ ...current, logo: String(reader.result), logoFile: file })); setLogoError('') }
    reader.onerror = () => setLogoError('The image could not be read.')
    reader.readAsDataURL(file)
  }
  const toggleDepartment = id => update('departmentIds', draft.departmentIds.includes(id) ? draft.departmentIds.filter(item => item !== id) : [...draft.departmentIds, id])
  const submit = async event => {
    event.preventDefault()
    setSaveError('')
    for (const [label, value] of [['Official website', draft.websiteUrl], ['Android link', draft.androidUrl], ['iOS link', draft.iosUrl]]) {
      if (!value) continue
      try { if (new URL(value).protocol !== 'https:') throw new Error() } catch { setSaveError(`${label} must be a valid HTTPS URL.`); return }
    }
    setSaving(true)
    try { await onSave({ ...draft, id: app?.id || toSlug(draft.name), addedAt: app?.addedAt || new Date().toISOString() }) } catch (error) { setSaveError(error.message) } finally { setSaving(false) }
  }
  return <div className="admin-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="app-editor-title">
      <header className="admin-modal-heading"><div><span className="admin-kicker">CATALOGUE RECORD</span><h2 id="app-editor-title">{app ? `Edit ${app.name}` : 'Add an app'}</h2></div><button className="admin-icon-button" onClick={onClose} aria-label="Close editor"><X size={18} /></button></header>
      <form onSubmit={submit} className="admin-form">
    <label className="admin-logo-uploader"><span className="admin-logo-preview">{draft.logo ? <img src={draft.logo} alt="App logo preview" /> : <AppWindow size={24} />}</span><span><b>App logo</b><small>Optional PNG, JPEG, or WebP image, up to 2 MB. Stored on the API server.</small><span className="admin-upload-button"><Upload size={14} /> Upload logo</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogo} /></span></label>
        {logoError && <p className="admin-inline-error">{logoError}</p>}
        {saveError && <p className="admin-inline-error">{saveError}</p>}
        <div className="admin-form-grid"><label>App name<input value={draft.name} onChange={event => update('name', event.target.value)} maxLength={80} required placeholder="e.g. Example App" /></label><label>Official website URL<input type="url" value={draft.websiteUrl} onChange={event => update('websiteUrl', event.target.value)} required placeholder="https://example.com" /></label></div>
        <label>Description<textarea value={draft.description} onChange={event => update('description', event.target.value)} maxLength={180} rows={3} required placeholder="A short description of the app" /></label>
        <div className="admin-form-grid"><label>Android link <span className="admin-optional">Optional</span><input type="url" value={draft.androidUrl || ''} onChange={event => update('androidUrl', event.target.value)} placeholder="https://play.google.com/..." /></label><label>iOS link <span className="admin-optional">Optional</span><input type="url" value={draft.iosUrl || ''} onChange={event => update('iosUrl', event.target.value)} placeholder="https://apps.apple.com/..." /></label></div>
        <fieldset className="admin-check-group"><legend>Departments</legend><div className="admin-checkbox-grid">{departments.map(department => <label key={department.id}><input type="checkbox" checked={draft.departmentIds.includes(department.id)} onChange={() => toggleDepartment(department.id)} />{department.name}</label>)}</div></fieldset>
        <div className="admin-switch-row"><label><input type="checkbox" checked={draft.active !== false} onChange={event => update('active', event.target.checked)} /><span><b>Active</b><small>Show this app in the ONEHUB directory.</small></span></label><label><input type="checkbox" checked={Boolean(draft.featured)} onChange={event => update('featured', event.target.checked)} /><span><b>Featured</b><small>Mark this app as featured.</small></span></label></div>
        <footer className="admin-modal-actions"><button type="button" className="admin-secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="admin-primary-button" disabled={saving || !draft.departmentIds.length}>{saving ? 'Saving…' : app ? 'Save changes' : 'Add app'}</button></footer>
      </form>
    </section>
  </div>
}

function DepartmentEditor({ department, departments, onClose, onSave }) {
  const [draft, setDraft] = useState(() => department ? { ...department } : { ...blankDepartment, sortOrder: departments.length + 1 })
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const update = (key, value) => setDraft(current => ({ ...current, [key]: value }))
  const submit = async event => { event.preventDefault(); setSaveError(''); setSaving(true); try { await onSave({ ...draft, id: department?.id || toSlug(draft.name) }) } catch (error) { setSaveError(error.message) } finally { setSaving(false) } }
  return <div className="admin-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}><section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="dept-editor-title"><header className="admin-modal-heading"><div><span className="admin-kicker">DEPARTMENT SETTINGS</span><h2 id="dept-editor-title">{department ? `Edit ${department.name}` : 'Add a department'}</h2></div><button className="admin-icon-button" onClick={onClose} aria-label="Close editor"><X size={18} /></button></header><form className="admin-form" onSubmit={submit}><label>Department name<input value={draft.name} onChange={event => update('name', event.target.value)} maxLength={60} required /></label><label>Description<textarea value={draft.description} onChange={event => update('description', event.target.value)} rows={3} maxLength={180} required /></label><div className="admin-form-grid"><label>Icon<select value={draft.iconName} onChange={event => update('iconName', event.target.value)}>{Object.keys(departmentIcons).map(icon => <option key={icon}>{icon}</option>)}</select></label><label>Display order<input type="number" min="1" max="99" value={draft.sortOrder} onChange={event => update('sortOrder', Number(event.target.value))} required /></label></div><label>Accent color<select value={draft.color || 'indigo'} onChange={event => update('color', event.target.value)}>{colors.map(color => <option key={color}>{color}</option>)}</select></label><label className="admin-inline-check"><input type="checkbox" checked={draft.active !== false} onChange={event => update('active', event.target.checked)} /> Active in the ONEHUB directory</label>{saveError && <p className="admin-inline-error">{saveError}</p>}<footer className="admin-modal-actions"><button type="button" className="admin-secondary-button" onClick={onClose}>Cancel</button><button className="admin-primary-button" disabled={saving}>{saving ? 'Saving…' : department ? 'Save department' : 'Add department'}</button></footer></form></section></div>
}

function AdminLogin({ onLogin, error }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async event => { event.preventDefault(); setLoginError(''); setBusy(true); try { await onLogin(email, password) } catch (problem) { setLoginError(problem.message) } finally { setBusy(false) } }
  return <main className="admin-gate-page"><section className="admin-gate-card"><div className="admin-brand"><span className="admin-brand-mark"><Command size={18} /></span>ONEHUB <b>ADMIN</b></div><div className="admin-gate-icon"><LockKeyhole size={22} /></div><span className="admin-kicker">SECURE ADMIN ACCESS</span><h1>Administrator sign in</h1><p>Use the administrator account created through the server setup command. Admin access is verified on every protected API request.</p><form onSubmit={submit} className="admin-gate-form"><label htmlFor="admin-email">Email</label><input id="admin-email" type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="username" required /><label htmlFor="admin-password">Password</label><input id="admin-password" type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" required />{(loginError || error) && <p className="admin-alert error"><CircleAlert size={15} />{loginError || error}</p>}<button className="admin-primary-button" disabled={busy}>{busy ? 'Verifying…' : 'Sign in securely'}</button></form><a className="admin-back-link" href="/">← Return to ONEHUB</a></section></main>
}

export default function AdminDashboard({ apps, departments, onAppsChange, onDepartmentsChange, dark, onToggleTheme }) {
  const location = useLocation()
  const navigate = useNavigate()
  const activeTab = location.pathname.split('/')[2] || 'overview'
  const [authorized, setAuthorized] = useState(false)
  const [adminUser, setAdminUser] = useState(null)
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [notice, setNotice] = useState('')
  const [appSearch, setAppSearch] = useState('')
  const [appFilter, setAppFilter] = useState('all')
  const [appEditor, setAppEditor] = useState(null)
  const [departmentEditor, setDepartmentEditor] = useState(null)

  const applyDepartments = items => items.map(department => ({ ...department, icon: departmentIcons[department.iconName] || departmentIcons.MessageCircle }))
  const loadAdminData = async () => {
    const [serverApps, serverDepartments, serverStats] = await Promise.all([getAdminApps(), getAdminDepartments(), getAdminStats()])
    onAppsChange(serverApps)
    onDepartmentsChange(applyDepartments(serverDepartments))
    setStats(serverStats)
  }
  useEffect(() => { let active = true; getAdminSession().then(async session => { if (!active) return; setAdminUser(session.user); await loadAdminData(); if (active) setAuthorized(true) }).catch(error => { if (active && error.status !== 401 && error.status !== 403) setPageError(error.message) }).finally(() => { if (active) setLoading(false) }); return () => { active = false } }, [])
  const activeApps = apps.filter(app => app.active !== false)
  const inactiveApps = apps.length - activeApps.length
  const activeDepartments = departments.filter(department => department.active !== false)
  const newestApps = [...apps].filter(app => app.addedAt).sort((a, b) => new Date(b.addedAt) - new Date(a.addedAt)).slice(0, 5)
  const filteredApps = useMemo(() => apps.filter(app => {
    const matches = `${app.name} ${app.description} ${app.departmentIds.map(id => departments.find(department => department.id === id)?.name || '').join(' ')}`.toLowerCase().includes(appSearch.trim().toLowerCase())
    const statusMatches = appFilter === 'all' || (appFilter === 'active' ? app.active !== false : appFilter === 'inactive' ? app.active === false : Boolean(app.featured))
    return matches && statusMatches
  }), [apps, departments, appSearch, appFilter])

  const requireAccess = async () => { if (!authorized) throw new Error('Administrator access is not verified.'); await getAdminSession() }
  const authorize = async (email, password) => { const result = await adminLogin(email, password); setAdminUser(result.user); await loadAdminData(); setAuthorized(true); setPageError('') }
  const saveApp = async entry => {
    await requireAccess()
    const exists = apps.some(app => app.id === entry.id)
    if (!entry.id || (exists && !appEditor?.app)) throw new Error('An app with this unique ID already exists.')
    const saved = exists ? await updateAdminApp(entry, entry.logoFile) : await createAdminApp(entry, entry.logoFile)
    onAppsChange(current => exists ? current.map(app => app.id === entry.id ? saved : app) : [saved, ...current])
    setAppEditor(null); setNotice(exists ? `${saved.name} updated.` : `${saved.name} added.`); setStats(await getAdminStats())
  }
  const deleteApp = async app => {
    if (!window.confirm(`Permanently delete ${app.name} and its catalogue links? This action cannot be undone.`)) return
    try { await requireAccess(); await deleteAdminApp(app.id); onAppsChange(current => current.filter(item => item.id !== app.id)); setNotice(`${app.name} deleted.`); setStats(await getAdminStats()) } catch (error) { setPageError(error.message) }
  }
  const toggleApp = async app => { try { await requireAccess(); const saved = await updateAdminApp({ ...app, active: app.active === false }); onAppsChange(current => current.map(item => item.id === app.id ? saved : item)); setNotice(`${app.name} ${saved.active ? 'enabled' : 'disabled'}.`); setStats(await getAdminStats()) } catch (error) { setPageError(error.message) } }
  const saveDepartment = async entry => {
    await requireAccess()
    const exists = departments.some(department => department.id === entry.id)
    if (!entry.id || (exists && !departmentEditor?.department)) throw new Error('A department with this unique ID already exists.')
    const saved = exists ? await updateAdminDepartment(entry) : await createAdminDepartment(entry)
    onDepartmentsChange(current => exists ? current.map(department => department.id === entry.id ? { ...saved, icon: departmentIcons[saved.iconName] || departmentIcons.MessageCircle } : department) : [...current, { ...saved, icon: departmentIcons[saved.iconName] || departmentIcons.MessageCircle }])
    setDepartmentEditor(null); setNotice(exists ? `${saved.name} updated.` : `${saved.name} added.`); setStats(await getAdminStats())
  }
  const toggleDepartment = async department => { try { await requireAccess(); const saved = await updateAdminDepartment({ ...department, active: department.active === false }); onDepartmentsChange(current => current.map(item => item.id === department.id ? { ...item, ...saved, icon: departmentIcons[saved.iconName] || item.icon } : item)); setNotice(`${department.name} ${saved.active ? 'enabled' : 'disabled'}.`); setStats(await getAdminStats()) } catch (error) { setPageError(error.message) } }
  const moveDepartment = async (department, delta) => { try { await requireAccess(); const sorted = [...departments].sort((a,b) => (a.sortOrder || 0) - (b.sortOrder || 0)); const index = sorted.findIndex(item => item.id === department.id); const other = sorted[index + delta]; if (!other) return; [sorted[index], sorted[index + delta]] = [sorted[index + delta], sorted[index]]; await reorderAdminDepartments(sorted.map(item => item.id)); onDepartmentsChange(sorted.map((item, i) => ({ ...item, sortOrder: i + 1 }))) } catch (error) { setPageError(error.message) } }

  const lockDashboard = async () => { try { await signOut() } finally { setAuthorized(false); setAdminUser(null); navigate('/admin') } }

  if (loading) return <main className="admin-gate-page"><div className="admin-loading">Loading admin access…</div></main>
  if (!authorized) return <AdminLogin onLogin={authorize} error={pageError} />

  const recent = stats?.recentlyAdded || newestApps || apps.slice(0, 5)
  const pageTitle = tabs.find(tab => tab.id === activeTab)?.label || 'Overview'
  return <main className={`admin-shell ${dark ? 'dark' : ''}`}>
    <aside className="admin-sidebar"><a href="/" className="admin-brand"><span className="admin-brand-mark"><Command size={18} /></span>ONEHUB <b>ADMIN</b></a><div className="admin-sidebar-label">MANAGE</div><nav>{tabs.map(({ id, label, icon: Icon }) => <button key={id} className={`admin-nav-item ${activeTab === id ? 'active' : ''}`} onClick={() => navigate(id === 'overview' ? '/admin' : `/admin/${id}`)}><Icon size={17} /><span>{label}</span><ChevronRight size={14} /></button>)}</nav><div className="admin-sidebar-footer"><span className="admin-dev-badge"><ShieldCheck size={13} /> DATABASE ADMIN</span><span>Changes are saved to MySQL</span><button onClick={lockDashboard}><LogOut size={15} /> Sign out</button><a href="/">Return to website <ExternalLink size={13} /></a></div></aside>
    <section className="admin-main"><header className="admin-topbar"><div><span className="admin-kicker">ONEHUB CONTROL CENTER</span><h1>{pageTitle}</h1></div><div className="admin-top-actions"><button className="admin-theme-button" onClick={() => onToggleTheme(!dark)}>{dark ? <span>☀</span> : <span>◐</span>} {dark ? 'Light' : 'Dark'}</button><span className="admin-avatar">A</span><span className="admin-identity"><b>{adminUser?.name || adminUser?.email || 'Administrator'}</b><small>{adminUser?.email || 'Admin session'}</small></span></div></header>
      <div className="admin-content"><div className="admin-dev-banner"><ShieldCheck size={17} /><div><b>Database-backed administrator workspace</b><span>Server role checks protect catalogue changes. Updates are saved to the ONEHUB MySQL database.</span></div></div>
      {pageError && <div className="admin-alert error"><CircleAlert size={16} />{pageError}<button onClick={() => setPageError('')} aria-label="Dismiss"><X size={15} /></button></div>}{notice && <div className="admin-alert success"><Check size={16} />{notice}<button onClick={() => setNotice('')} aria-label="Dismiss"><X size={15} /></button></div>}
      {activeTab === 'overview' && <><section className="admin-welcome"><div><span className="admin-kicker">CATALOGUE HEALTH</span><h2>Your app directory at a glance</h2><p>Manage the ONEHUB catalogue and department organization.</p></div><button className="admin-primary-button" onClick={() => { navigate('/admin/apps'); setAppEditor({ app: null }) }}><Plus size={16} /> Add an app</button></section><div className="admin-stat-grid"><article><span className="admin-stat-icon purple"><AppWindow size={18} /></span><small>Total apps</small><b>{stats?.totalApps ?? apps.length}</b><span className="admin-stat-foot">Unique catalogue records</span></article><article><span className="admin-stat-icon blue"><Building2 size={18} /></span><small>Total departments</small><b>{stats?.totalDepartments ?? departments.length}</b><span className="admin-stat-foot">{stats?.activeDepartments ?? activeDepartments.length} currently enabled</span></article><article><span className="admin-stat-icon green"><BadgeCheck size={18} /></span><small>Active apps</small><b>{stats?.activeApps ?? activeApps.length}</b><span className="admin-stat-foot">Visible to users</span></article><article><span className="admin-stat-icon amber"><EyeOff size={18} /></span><small>Inactive apps</small><b>{stats?.inactiveApps ?? inactiveApps}</b><span className="admin-stat-foot">Hidden from directory</span></article></div><section className="admin-panel"><header className="admin-panel-heading"><div><h3>Recently added</h3><p>Apps added most recently in this session.</p></div><button className="admin-text-button" onClick={() => navigate('/admin/apps')}>View all <ArrowDown size={14} /></button></header>{recent.length ? <div className="admin-recent-list">{recent.map(app => <div key={app.id}><BrandLogo app={app} /> <span><b>{app.name}</b><small>{departments.filter(department => app.departmentIds.includes(department.id)).map(item => item.name).join(' · ') || 'Unassigned'}</small></span><time>{app.addedAt ? new Date(app.addedAt).toLocaleDateString() : 'Seed catalogue'}</time></div>)}</div> : <div className="admin-empty">No app records yet.</div>}</section></>}
      {activeTab === 'apps' && <section className="admin-panel admin-table-panel"><header className="admin-panel-heading"><div><h3>App catalogue</h3><p>{apps.length} unique records across {departments.length} departments.</p></div><button className="admin-primary-button" onClick={() => setAppEditor({ app: null })}><Plus size={16} /> Add app</button></header><div className="admin-table-tools"><label className="admin-search"><Search size={16} /><input value={appSearch} onChange={event => setAppSearch(event.target.value)} placeholder="Search apps or departments" /></label><select value={appFilter} onChange={event => setAppFilter(event.target.value)} aria-label="Filter apps"><option value="all">All status</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="featured">Featured</option></select><span>{filteredApps.length} results</span></div><div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>App</th><th>Departments</th><th>Status</th><th>Featured</th><th>Official link</th><th>Actions</th></tr></thead><tbody>{filteredApps.map(app => <tr key={app.id}><td><div className="admin-app-cell"><BrandLogo app={app} /> <span><b>{app.name}</b><small>{app.description}</small></span></div></td><td><div className="admin-chip-list">{app.departmentIds.map(id => departments.find(department => department.id === id)?.name).filter(Boolean).map(name => <span key={name}>{name}</span>)}</div></td><td><button className={`admin-status ${app.active === false ? 'off' : 'on'}`} onClick={() => toggleApp(app)}>{app.active === false ? 'Inactive' : 'Active'}</button></td><td>{app.featured ? <span className="admin-featured">Featured</span> : <span className="admin-dash">—</span>}</td><td><a className="admin-external" href={app.websiteUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open ${app.name} website`}><ExternalLink size={15} /></a></td><td><div className="admin-row-actions"><button onClick={() => setAppEditor({ app })} aria-label={`Edit ${app.name}`}>Edit</button><button className="delete" onClick={() => deleteApp(app)} aria-label={`Delete ${app.name}`}><Trash2 size={15} /></button></div></td></tr>)}</tbody></table>{!filteredApps.length && <div className="admin-empty">No apps match this search and filter.</div>}</div></section>}
      {activeTab === 'departments' && <section className="admin-panel"><header className="admin-panel-heading"><div><h3>Departments</h3><p>Departments can be reordered, edited, and toggled. They are never deleted in this development dashboard.</p></div><button className="admin-primary-button" onClick={() => setDepartmentEditor({ department: null })}><Plus size={16} /> Add department</button></header><div className="admin-department-list">{[...departments].sort((a,b) => (a.sortOrder || 0) - (b.sortOrder || 0)).map((department,index) => { const Icon = departmentIcons[department.iconName] || department.icon; const assigned = apps.filter(app => app.departmentIds.includes(department.id)); return <article key={department.id}><span className={`admin-department-icon ${department.color}`}><Icon size={19} /></span><div className="admin-department-copy"><span className="admin-department-title"><b>{department.name}</b><small>{department.active === false ? 'Disabled' : 'Enabled'} · Order {department.sortOrder || index + 1} · {assigned.length} apps</small></span><p>{department.description}</p><div className="admin-chip-list">{assigned.slice(0,5).map(app => <span key={app.id}>{app.name}</span>)}{assigned.length > 5 && <span>+{assigned.length - 5}</span>}</div></div><div className="admin-department-actions"><button onClick={() => moveDepartment(department,-1)} disabled={index===0} aria-label={`Move ${department.name} up`}><ArrowUp size={15} /></button><button onClick={() => moveDepartment(department,1)} disabled={index===departments.length-1} aria-label={`Move ${department.name} down`}><ArrowDown size={15} /></button><button onClick={() => setDepartmentEditor({ department })}>Edit</button><button className={`admin-status ${department.active === false ? 'off' : 'on'}`} onClick={() => toggleDepartment(department)}>{department.active === false ? 'Disabled' : 'Enabled'}</button></div></article> })}</div></section>}
      </div>
    </section>
    {appEditor && <AppEditor app={appEditor.app} departments={departments} onClose={() => setAppEditor(null)} onSave={saveApp} />}
    {departmentEditor && <DepartmentEditor department={departmentEditor.department} departments={departments} onClose={() => setDepartmentEditor(null)} onSave={saveDepartment} />}
  </main>
}
