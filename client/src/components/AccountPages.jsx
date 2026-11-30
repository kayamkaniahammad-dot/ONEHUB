import { useState } from 'react'
import { ArrowRight, Bell, Check, ExternalLink, Moon, Shield, Sun, UserRound } from 'lucide-react'

function PageHeader({ eyebrow, title, description }) {
  return <section className="account-page-header"><div className="eyebrow muted">{eyebrow}</div><h1>{title}</h1><p>{description}</p></section>
}

function ProfilePage({ user, displayName, onSaveProfile, onLogout, onSwitchAccount }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(user.displayName || displayName)
  const [username, setUsername] = useState(user.username || '')
  const [saving, setSaving] = useState('')
  const [formError, setFormError] = useState('')
  const guest = user.accountType === 'Guest'
  const saveField = async (event, field, value) => {
    event.preventDefault()
    setSaving(field)
    setFormError('')
    try { await onSaveProfile(field, value); setSaving('') }
    catch (error) { setFormError(error.message); setSaving('') }
  }
  return <>
    <PageHeader eyebrow="YOUR ONEHUB PROFILE" title="My Profile" description="Review the account details available to ONEHUB. You can browse without an account at any time." />
    <section className="profile-summary-card">
      <div className="profile-summary-top"><div className="profile-avatar-large">{user.picture ? <img src={user.picture} alt="" referrerPolicy="no-referrer" /> : <span>{displayName.trim().charAt(0).toUpperCase() || 'G'}</span>}</div><div className="profile-summary-name"><span className="profile-type-pill">{guest ? 'Guest' : `${user.accountType} account`}</span><h2>{displayName}</h2><p>{guest ? 'Browsing as a guest on this device.' : 'Signed in to ONEHUB.'}</p></div><button className="secondary-action" onClick={() => { setName(displayName); setEditing(!editing) }}>{editing ? 'Cancel edit' : 'Edit profile'}</button></div>
      {editing && <div className="profile-edit-form">
        <form onSubmit={event => saveField(event, 'displayName', name)}><label htmlFor="profile-display-name">ONEHUB display name</label><div><input id="profile-display-name" value={name} onChange={event => setName(event.target.value)} maxLength={60} required /><button className="primary-action compact-action" type="submit" disabled={saving === 'displayName'}>{saving === 'displayName' ? 'Saving…' : 'Save display name'}</button></div><small>{guest ? 'This guest name is saved in this browser.' : 'This name is shown across ONEHUB and is separate from your Google name.'}</small></form>
        {!guest && <form onSubmit={event => saveField(event, 'username', username)}><label htmlFor="profile-username">ONEHUB username</label><div><input id="profile-username" value={username} onChange={event => setUsername(event.target.value)} minLength={3} maxLength={30} pattern="[A-Za-z0-9](?:[A-Za-z0-9._-]{1,28}[A-Za-z0-9])" autoComplete="username" required /><button className="primary-action compact-action" type="submit" disabled={saving === 'username'}>{saving === 'username' ? 'Saving…' : 'Save username'}</button></div><small>3–30 characters; letters, numbers, dots, underscores, or hyphens.</small></form>}
        {formError && <p className="notice" role="alert">{formError}</p>}
      </div>}
      <dl className="profile-details"><div><dt>ONEHUB display name</dt><dd>{displayName}</dd></div>{!guest && <><div><dt>ONEHUB username</dt><dd>{user.username ? `@${user.username}` : 'Not set'}</dd></div><div><dt>Google account name</dt><dd>{user.googleName || 'Not linked'}</dd></div></>}<div><dt>Email address</dt><dd>{user.email || 'Not provided'}</dd>{user.email && user.accountType === 'Google' && <small>Verified by Google</small>}</div><div><dt>Mobile number on file</dt><dd>{user.phone || 'Not provided'}</dd></div><div><dt>Account type</dt><dd>{user.accountType}</dd></div></dl>
      <div className="profile-actions">{guest && <button className="primary-action" onClick={onSwitchAccount}>Sign in to ONEHUB <ArrowRight size={16} /></button>}<button className="text-link danger-link" onClick={onLogout}>Logout</button></div>
    </section>
  </>
}

function SettingsPage({ dark, onToggleTheme, notifications, onToggleNotification, showRecent, onToggleRecent, onNavigate }) {
  return <>
    <PageHeader eyebrow="PREFERENCES" title="Settings" description="Choose how ONEHUB looks and what it keeps on this browser." />
    <section className="settings-list">
      <div className="settings-group"><div className="settings-group-heading"><span className="settings-icon"><Sun size={18} /></span><div><b>Appearance</b><small>Theme changes apply immediately and are saved on this device.</small></div></div><div className="theme-options"><button className={`theme-option ${!dark ? 'selected' : ''}`} onClick={() => onToggleTheme(false)}><Sun size={17} /> Light mode { !dark && <Check size={15} />}</button><button className={`theme-option ${dark ? 'selected' : ''}`} onClick={() => onToggleTheme(true)}><Moon size={17} /> Dark mode { dark && <Check size={15} />}</button></div></div>
      <div className="settings-group"><div className="settings-group-heading"><span className="settings-icon"><Bell size={18} /></span><div><b>Notification preferences</b><small>These are saved preferences only; push or email notifications are not configured.</small></div></div><PreferenceToggle label="Product updates" description="Show product update notices in ONEHUB." checked={notifications.productUpdates} onChange={() => onToggleNotification('productUpdates')} /><PreferenceToggle label="New app announcements" description="Show notices when the directory adds apps." checked={notifications.appAnnouncements} onChange={() => onToggleNotification('appAnnouncements')} /></div>
      <div className="settings-group"><div className="settings-group-heading"><span className="settings-icon"><UserRound size={18} /></span><div><b>Account settings</b><small>View the current account type and available identity details.</small></div></div><button className="settings-link" onClick={() => onNavigate('/account')}>Open My Account <ArrowRight size={16} /></button></div>
      <div className="settings-group"><div className="settings-group-heading"><span className="settings-icon"><Shield size={18} /></span><div><b>Privacy settings</b><small>Favourites, recent apps, theme, and these preferences are stored in browser storage.</small></div></div><button className="settings-link" onClick={() => onNavigate('/privacy')}>Read privacy overview <ArrowRight size={16} /></button></div>
      <div className="settings-group"><div className="settings-group-heading"><span className="settings-icon"><ExternalLink size={18} /></span><div><b>App preferences</b><small>Control which home sections are shown.</small></div></div><PreferenceToggle label="Recently opened apps" description="Show recent app activity on the home page." checked={showRecent} onChange={onToggleRecent} /></div>
    </section>
  </>
}

function PreferenceToggle({ label, description, checked, onChange }) {
  return <label className="preference-row"><span><b>{label}</b><small>{description}</small></span><input type="checkbox" checked={checked} onChange={onChange} /><span className="toggle-track" aria-hidden="true"><i /></span></label>
}

function NotificationsPage({ notifications, onToggleNotification }) {
  return <><PageHeader eyebrow="YOUR PREFERENCES" title="Notifications" description="Manage the notices you would like ONEHUB to show." /><section className="settings-list"><div className="settings-group"><PreferenceToggle label="Product updates" description="Show product update notices in ONEHUB." checked={notifications.productUpdates} onChange={() => onToggleNotification('productUpdates')} /><PreferenceToggle label="New app announcements" description="Show notices when the directory adds apps." checked={notifications.appAnnouncements} onChange={() => onToggleNotification('appAnnouncements')} /><p className="settings-footnote">ONEHUB does not currently send push or email notifications.</p></div></section></>
}

function InfoPage({ page, onNavigate }) {
  if (page === 'about') return <><PageHeader eyebrow="ABOUT THE DIRECTORY" title="About ONEHUB" description="Your Daily Apps. One Place." /><section className="info-card"><h2>Everyday apps, thoughtfully organized</h2><p>ONEHUB is an independent web app launcher. It brings popular apps and websites together in one searchable directory across 11 departments.</p><p>ONEHUB is not affiliated with the companies whose services are listed. App cards open their official websites in a new browser tab; compatible devices may hand off through supported universal links.</p><button className="settings-link" onClick={() => onNavigate('/departments')}>Browse all departments <ArrowRight size={16} /></button></section></>

  if (page === 'help') {
  return <><PageHeader eyebrow="HOW CAN WE HELP?" title="Help & Support" description="Answers about the ONEHUB directory and how to use it." /><section className="faq-list"><details open><summary>Can I use ONEHUB without signing in?</summary><p>Yes. Choose Continue as Guest to use all departments and app links. Guest favourites and recent apps stay in this browser.</p></details><details><summary>How do I open an app?</summary><p>Select an app card to open its official website in a new tab. If the website supports app links, your device may open its installed app.</p></details><details><summary>Where are my favourites and recent apps stored?</summary><p>They are stored locally in this browser. They are not synced between devices.</p></details><details><summary>How do I sign in?</summary><p>Continue with Google becomes available after Google OAuth credentials are configured on the ONEHUB auth API.</p></details></section><section className="support-card"><div><b>Portfolio project</b><p>Support contact details are not configured in this local demo.</p></div></section></>
  }

  if (page === 'privacy') return <><PageHeader eyebrow="PRIVACY" title="Privacy Policy" description="Privacy overview for this ONEHUB website preview." /><section className="legal-notice">This is a product privacy overview, not a reviewed or legally approved privacy policy.</section><section className="info-card legal-copy"><h2>Information used by this preview</h2><p>Guest favourites, recent apps, theme, notification preferences, and guest display-name edits are kept in this browser’s storage. Signed-in ONEHUB display names and usernames are saved with the account in MySQL.</p><p>When Google sign-in is configured, the auth API verifies the Google credential and keeps a short-lived signed session in an HttpOnly cookie.</p><p>Opening an app card navigates to that service’s official website. That destination applies its own privacy terms.</p><p>A complete privacy policy should be reviewed and published before ONEHUB launches publicly.</p></section></>

  return <><PageHeader eyebrow="TERMS" title="Terms & Conditions" description="Terms information for the ONEHUB website preview." /><section className="legal-notice">This page is a placeholder and does not represent reviewed legal terms.</section><section className="info-card legal-copy"><h2>Using this directory</h2><p>ONEHUB is a directory that links to third-party apps and websites. Those services are operated independently and have their own terms, availability, and policies.</p><p>Directory listings and links are provided for convenience. ONEHUB does not provide the underlying third-party services.</p><p>Legal terms have not been reviewed. Final terms should be prepared and reviewed before public launch.</p></section></>
}

export default function AccountPages({ page, user, displayName, onSaveProfile, onLogout, onSwitchAccount, dark, onToggleTheme, notifications, onToggleNotification, showRecent, onToggleRecent, onNavigate }) {
  if (page === 'profile') return <ProfilePage user={user} displayName={displayName} onSaveProfile={onSaveProfile} onLogout={onLogout} onSwitchAccount={onSwitchAccount} />
  if (page === 'account') return <><PageHeader eyebrow="ACCOUNT DETAILS" title="My Account" description="Your current ONEHUB sign-in status and account details." /><section className="info-card"><div className="account-status-row"><span className="profile-type-pill">{user.accountType} account</span><b>{displayName}</b></div><dl className="profile-details">{user.accountType !== 'Guest' && <><div><dt>Google account name</dt><dd>{user.googleName || 'Not linked'}</dd></div><div><dt>ONEHUB display name</dt><dd>{user.displayName || displayName}</dd></div><div><dt>ONEHUB username</dt><dd>{user.username ? `@${user.username}` : 'Not set'}</dd></div></>}<div><dt>Email address</dt><dd>{user.email || 'Not provided'}</dd></div><div><dt>Mobile number on file</dt><dd>{user.phone || 'Not provided'}</dd></div><div><dt>Session</dt><dd>{user.accountType === 'Guest' ? 'This browser tab' : 'Secure HttpOnly session cookie'}</dd></div></dl>{user.accountType === 'Guest' && <button className="primary-action" onClick={onSwitchAccount}>Sign in to ONEHUB <ArrowRight size={16} /></button>}</section></>
  if (page === 'settings') return <SettingsPage dark={dark} onToggleTheme={onToggleTheme} notifications={notifications} onToggleNotification={onToggleNotification} showRecent={showRecent} onToggleRecent={onToggleRecent} onNavigate={onNavigate} />
  if (page === 'notifications') return <NotificationsPage notifications={notifications} onToggleNotification={onToggleNotification} />
  return <InfoPage page={page} onNavigate={onNavigate} />
}
