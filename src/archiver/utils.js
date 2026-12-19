export const uid = () => crypto.randomUUID()

export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

export const clamp = (n, min, max) => Math.min(Math.max(n, min), max)
