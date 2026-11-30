import { Bell, CircleHelp, Command, FileText, Heart, Info, LogOut, Moon, Settings2, Share2, Shield, Star, Sun, UserRound, WalletCards, X } from 'lucide-react'

const accountLinks = [
  { label: 'My Profile', path: '/profile', icon: UserRound },
  { label: 'My Account', path: '/account', icon: WalletCards },
  { label: 'About ONEHUB', path: '/about', icon: Info },
  { label: 'Help & Support', path: '/help', icon: CircleHelp },
  { label: 'Settings', path: '/settings', icon: Settings2 },
  { label: 'Notifications', path: '/notifications', icon: Bell },
]

const legalLinks = [
  { label: 'Privacy Policy', path: '/privacy', icon: Shield },
  { label: 'Terms & Conditions', path: '/terms', icon: FileText },
]

function Avatar({ user, name }) {
  return user?.picture
    ? <img className="avatar profile-avatar" src={user.picture} alt="" referrerPolicy="no-referrer" />
    : <div className="avatar profile-avatar">{(name || 'G').trim().charAt(0).toUpperCase()}</div>
}

export default function Sidebar({ open, user, name, pathname, dark, onToggleTheme, onNavigate, onLogout, onShare, onRate }) {
  const guest = user?.accountType === 'Guest'
  const loginStatus = guest ? 'Guest · not signed in' : `${user?.accountType || 'Account'} account`
  return <>
    {open && <button className="scrim" onClick={() => onNavigate(pathname)} aria-label="Close menu" />}
    <aside className={`sidebar ${open ? 'visible' : ''}`} aria-label="ONEHUB sidebar">
      <div className="brand"><div className="brand-mark"><Command size={18} strokeWidth={2.3} /></div><span>ONE<span className="brand-light">HUB</span></span><button className="close-sidebar" onClick={() => onNavigate(pathname)} aria-label="Close menu"><X size={18} /></button></div>
      <div className="sidebar-user"><Avatar user={user} name={name} /><div className="sidebar-user-copy"><b>{guest ? 'Guest User' : name}</b><small>{loginStatus}</small></div>{guest && <button className="sidebar-signin" onClick={onLogout}>Sign in</button>}</div>

      <div className="workspace-label">ACCOUNT</div>
      <nav className="sidebar-menu">{accountLinks.map(({ label, path, icon: Icon }) => <button key={path} className={`menu-item ${pathname === path ? 'active' : ''}`} onClick={() => onNavigate(path)}><Icon size={17} /><span>{label}</span></button>)}</nav>

      <div className="side-divider" />
      <div className="workspace-label">APPEARANCE</div>
      <div className="sidebar-menu theme-menu"><button className={`menu-item ${!dark ? 'active' : ''}`} onClick={() => onToggleTheme(false)}><Sun size={17} /><span>Light Mode</span></button><button className={`menu-item ${dark ? 'active' : ''}`} onClick={() => onToggleTheme(true)}><Moon size={17} /><span>Dark Mode</span></button></div>

      <div className="side-divider" />
      <div className="workspace-label">INFORMATION</div>
      <nav className="sidebar-menu">{legalLinks.map(({ label, path, icon: Icon }) => <button key={path} className={`menu-item ${pathname === path ? 'active' : ''}`} onClick={() => onNavigate(path)}><Icon size={17} /><span>{label}</span></button>)}<button className="menu-item" onClick={onShare}><Share2 size={17} /><span>Share ONEHUB</span></button><button className="menu-item" onClick={onRate}><Star size={17} /><span>Rate ONEHUB</span></button></nav>

      <div className="sidebar-bottom"><button className="menu-item logout-item" onClick={onLogout}><LogOut size={17} /><span>Logout</span></button><div className="sidebar-brand-note"><div className="brand-mark"><Command size={14} /></div><span>ONEHUB <small>Your Daily Apps. One Place.</small></span></div></div>
    </aside>
  </>
}
