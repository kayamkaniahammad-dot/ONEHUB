import { useState } from 'react'
import { ArrowUpRight, Heart } from 'lucide-react'

export function BrandLogo({ app, className = 'app-icon' }) {
  const [failed, setFailed] = useState(false)
  const [faviconFallback, setFaviconFallback] = useState(false)
  if (!app.logo || failed) return <span className={`${className} app-icon-fallback`} aria-hidden="true">{app.name.slice(0, 1).toUpperCase()}</span>
  const fallback = `https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(app.websiteUrl)}&sz=128`
  return <img className={className} src={faviconFallback ? fallback : app.logo} alt={`${app.name} logo`} loading="lazy" onError={() => faviconFallback ? setFailed(true) : setFaviconFallback(true)} />
}

export default function AppCard({ app, favorite, onFavorite, onLaunch }) {
  return <article className="app-card">
    <a className="card-main" href={app.websiteUrl} target="_blank" rel="noopener noreferrer" onClick={() => onLaunch(app)} aria-label={`Open ${app.name} official website`}>
      <BrandLogo app={app} />
      <span className="app-copy"><strong>{app.name}</strong><small>{app.description}</small><span className="official-link">{app.webAvailability || 'Official website · web availability varies'} <ArrowUpRight size={12} /></span></span>
    </a>
    <button className={`favorite-btn ${favorite ? 'selected' : ''}`} onClick={() => onFavorite(app.id)} aria-label={`${favorite ? 'Remove' : 'Add'} ${app.name} ${favorite ? 'from' : 'to'} favourites`}><Heart size={16} fill={favorite ? 'currentColor' : 'none'} /></button>
  </article>
}
