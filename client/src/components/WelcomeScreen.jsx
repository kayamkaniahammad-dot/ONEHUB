import { useState } from 'react'
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google'
import { ArrowLeft, ArrowRight, CheckCircle2, Command, UserRound, X } from 'lucide-react'
import { signInWithGoogle } from '../lib/authApi.js'

function GoogleSetupCard({ apiAvailable }) {
  return <div className="auth-setup-card" role="status">
    <div className="setup-card-heading"><span className="setup-card-icon"><CheckCircle2 size={17} /></span><div><b>Google sign-in setup</b><small>{apiAvailable ? 'Google credentials are not configured.' : 'The authentication API is not running.'}</small></div></div>
    {!apiAvailable && <p>Start the ONEHUB auth API from the <code>server</code> folder first. Sign-in will be available after configuration.</p>}
    <ol>
      <li>Create an OAuth 2.0 Web application client in Google Cloud Console.</li>
      <li>Add this local website origin to Authorized JavaScript origins.</li>
      <li>Set the matching <code>VITE_GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_ID</code> values in the local environment files.</li>
      <li>Set a random <code>SESSION_SECRET</code> of at least 32 characters, then restart both servers.</li>
    </ol>
  </div>
}

export default function WelcomeScreen({ authConfig, apiAvailable, onGuest, onAuthenticated }) {
  const [screen, setScreen] = useState('welcome')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || ''
  const googleConfigured = Boolean(authConfig?.googleEnabled && clientId && authConfig.googleClientId === clientId)

  const changeScreen = next => { setMessage(''); setScreen(next) }
  const completeGoogleSignIn = async credential => {
    setMessage('')
    if (!googleConfigured || !credential) {
      setMessage('Google sign-in is not configured. Follow the setup steps below.')
      return
    }
    setBusy(true)
    try {
      const result = await signInWithGoogle(credential)
      if (!result?.authenticated || !result.user) throw new Error('The authentication service did not confirm your account.')
      onAuthenticated(result.user)
    } catch (error) { setMessage(error.message) } finally { setBusy(false) }
  }

  return <main className="welcome-screen">
    <div className="welcome-glow glow-left" /><div className="welcome-glow glow-right" />
    <header className="welcome-brand"><div className="brand-mark"><Command size={20} strokeWidth={2.3} /></div><span>ONE<span className="brand-light">HUB</span></span></header>
    <section className="welcome-card">
      {screen === 'welcome' ? <>
        <div className="welcome-badge"><span className="live-dot" /> YOUR DIGITAL HOME</div>
        <h1>Your Daily Apps.<br /><span>One Place.</span></h1>
        <p className="welcome-message">Welcome to ONEHUB. Find the apps you use every day, thoughtfully organized and ready when you need them.</p>
        <div className="welcome-choices">
          <button className="auth-choice google-choice" onClick={() => changeScreen('google')}><span className="google-g">G</span><span>Continue with Google</span><ArrowRight size={17} /></button>
          <button className="guest-choice" onClick={onGuest}><UserRound size={17} /><span>Continue as Guest</span></button>
        </div>
        <p className="guest-note">Guest access includes the full app directory. Favourites and recent apps stay on this browser.</p>
      </> : <>
        <button className="auth-back" onClick={() => changeScreen('welcome')}><ArrowLeft size={15} /> Back to welcome</button>
        <div className="auth-flow">
          <div className="auth-flow-icon google-g large">G</div><h1>Continue with Google</h1><p>Use your Google account to sign in to ONEHUB.</p>
          {googleConfigured ? <GoogleOAuthProvider clientId={clientId}><div className="google-login-wrap"><GoogleLogin onSuccess={response => completeGoogleSignIn(response.credential)} onError={() => setMessage('Google sign-in was cancelled or could not be completed.')} /></div></GoogleOAuthProvider> : <GoogleSetupCard apiAvailable={apiAvailable} />}
          {busy && <p role="status">Signing in securely…</p>}
        </div>
        {message && <div className="auth-error" role="alert"><X size={15} />{message}</div>}
      </>}
    </section>
    <footer className="welcome-footer"><span>© 2026 ONEHUB</span><span>Everyday apps, in one place.</span></footer>
  </main>
}
