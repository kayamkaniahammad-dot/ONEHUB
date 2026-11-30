export function assertSameOrigin(req, res, next) {
  const origin = req.get('origin')
  if (!origin) {
    if (process.env.NODE_ENV === 'production') return res.status(403).json({ error: 'A same-origin request is required.' })
    return next()
  }
  const permittedOrigins = process.env.WEB_ORIGIN?.split(',').map(value => value.trim()).filter(Boolean)
  const permitted = permittedOrigins?.length
    ? permittedOrigins.includes(origin)
    : ['http://localhost:5173', 'http://127.0.0.1:5173'].includes(origin)
  if (!permitted) return res.status(403).json({ error: 'Request origin is not allowed.' })
  next()
}
