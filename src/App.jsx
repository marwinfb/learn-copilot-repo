import { useEffect, useState } from 'react'

const C = {
  black:        '#09090f',
  stone:        '#14141b',
  gold:         '#c9a84c',
  goldLight:    '#e2c47a',
  goldDim:      '#6b5520',
  goldDimmer:   '#3a2e12',
  crimson:      '#7a1c1c',
  crimsonLight: '#a02828',
  mist:         '#a8a8b8',
  ash:          '#5c5c6a',
}

/* ── Crown SVG ── */
function Crown() {
  return (
    <svg width="80" height="68" viewBox="0 0 80 68" fill="none" aria-hidden="true">
      <path
        d="M6 54 L6 26 L20 38 L40 6 L60 38 L74 26 L74 54 Z"
        stroke={C.gold} strokeWidth="1.5" fill={`${C.gold}0d`} strokeLinejoin="miter"
      />
      <rect x="6" y="54" width="68" height="10" rx="1.5"
        stroke={C.gold} strokeWidth="1.5" fill={`${C.gold}0d`}
      />
      {/* Top jewel */}
      <path d="M40 6 L44 12 L40 18 L36 12 Z" fill={C.gold} />
      {/* Side gems */}
      <circle cx="20" cy="38" r="2.5" fill={C.gold} opacity="0.75" />
      <circle cx="60" cy="38" r="2.5" fill={C.gold} opacity="0.75" />
      {/* Base diamonds */}
      <path d="M28 54 L32 50 L36 54 L32 58 Z" fill={C.gold} opacity="0.45" />
      <path d="M40 54 L44 50 L48 54 L44 58 Z" fill={C.gold} opacity="0.65" />
      <path d="M52 54 L56 50 L60 54 L56 58 Z" fill={C.gold} opacity="0.45" />
    </svg>
  )
}

/* ── Heraldic divider ── */
function HeraldRule() {
  return (
    <div className="flex items-center gap-3 w-full max-w-xs" aria-hidden="true">
      <div className="flex-1 h-px" style={{ background: `linear-gradient(to right, transparent, ${C.goldDim})` }} />
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
        <path d="M11 2 L20 11 L11 20 L2 11 Z" stroke={C.gold} strokeWidth="1" fill={`${C.gold}1a`} />
        <circle cx="11" cy="11" r="2" fill={C.gold} opacity="0.75" />
      </svg>
      <div className="flex-1 h-px" style={{ background: `linear-gradient(to left, transparent, ${C.goldDim})` }} />
    </div>
  )
}

/* ── Corner bracket ornaments ── */
function CornerOrnament({ top, left }) {
  const rot = !left && !top ? 90 : left && !top ? 180 : !left && top ? 0 : 270
  return (
    <div
      className="fixed pointer-events-none select-none"
      style={{
        top:    top  ? 20 : undefined,
        bottom: !top ? 20 : undefined,
        left:   left ? 20 : undefined,
        right:  !left ? 20 : undefined,
        transform: `rotate(${rot}deg)`,
        opacity: 0.35,
      }}
      aria-hidden="true"
    >
      <svg width="52" height="52" viewBox="0 0 52 52" fill="none">
        <path d="M4 48 L4 4 L48 4" stroke={C.gold} strokeWidth="1" strokeLinecap="square" />
        <path d="M4 18 L14 18" stroke={C.gold} strokeWidth="1" strokeLinecap="square" />
        <path d="M18 4 L18 14" stroke={C.gold} strokeWidth="1" strokeLinecap="square" />
        <circle cx="4" cy="4" r="2.5" fill={C.gold} opacity="0.6" />
      </svg>
    </div>
  )
}

/* ── Main App ── */
export default function App() {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setVisible(true))
    return () => cancelAnimationFrame(id)
  }, [])

  return (
    <div
      className="min-h-screen relative overflow-x-hidden"
      style={{ background: C.black, color: C.mist, fontFamily: "'Crimson Text', Georgia, serif" }}
    >
      {/* ── Atmospheric layer ── */}
      <div className="fixed inset-0 pointer-events-none" aria-hidden="true">
        <div style={{
          position: 'absolute', inset: 0,
          background: `radial-gradient(ellipse 70% 55% at 50% -5%, rgba(201,168,76,0.17) 0%, transparent 68%)`,
        }} />
        <div style={{
          position: 'absolute', inset: 0,
          background: `radial-gradient(ellipse 80% 28% at 50% 108%, rgba(122,28,28,0.14) 0%, transparent 70%)`,
        }} />
        <div style={{
          position: 'absolute', inset: 0,
          background: 'radial-gradient(ellipse 85% 75% at 50% 50%, transparent 45%, rgba(0,0,0,0.55) 100%)',
        }} />
      </div>

      {/* ── Corner ornaments ── */}
      <CornerOrnament top left={false} />
      <CornerOrnament top={false} left={false} />
      <CornerOrnament top left />
      <CornerOrnament top={false} left />

      {/* ── Main stage ── */}
      <main
        className="relative flex flex-col items-center justify-center min-h-screen px-6 py-24 text-center"
        style={{
          transition: 'opacity 1s ease, transform 1s ease',
          opacity:   visible ? 1 : 0,
          transform: visible ? 'translateY(0)' : 'translateY(14px)',
        }}
      >
        <Crown />

        <div className="mt-7 mb-8">
          <HeraldRule />
        </div>

        <h1 style={{
          fontFamily:  "'Cinzel', Georgia, serif",
          fontSize:    'clamp(2rem, 5.5vw, 4rem)',
          fontWeight:  700,
          letterSpacing: '0.03em',
          lineHeight:  1.2,
          color:       C.gold,
          maxWidth:    '34rem',
          marginBottom: '1.5rem',
          textShadow:  `0 0 80px rgba(201,168,76,0.22), 0 2px 10px rgba(0,0,0,0.7)`,
        }}>
          React · Vite ·<br />Tailwind CSS
        </h1>

        <p style={{
          fontFamily:  "'Crimson Text', Georgia, serif",
          fontSize:    '1.25rem',
          fontStyle:   'italic',
          color:       C.mist,
          maxWidth:    '30rem',
          lineHeight:  1.75,
          marginBottom: '2.75rem',
        }}>
          A modern, lightning-fast development setup with Tailwind CSS&nbsp;v4 for styling.
        </p>

        {/* CTA row */}
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          <ScrollButton
            variant="gold"
            onClick={() => {}}
          >
            Begin the Quest
          </ScrollButton>
          <ScrollButton
            variant="crimson"
            onClick={() => {}}
          >
            Read the Lore
          </ScrollButton>
        </div>

        {/* Year mark */}
        <div style={{
          marginTop: '3.5rem',
          display: 'flex', alignItems: 'center', gap: '0.85rem',
          opacity: 0.38,
        }}>
          <div style={{ width: 48, height: 1, background: C.goldDim }} />
          <span style={{
            fontFamily: "'Cinzel', Georgia, serif",
            fontSize: '0.6rem',
            letterSpacing: '0.35em',
            color: C.gold,
          }}>
            MMXXIV
          </span>
          <div style={{ width: 48, height: 1, background: C.goldDim }} />
        </div>
      </main>
    </div>
  )
}

/* ── Scroll-shaped CTA button ── */
function ScrollButton({ variant, children, onClick }) {
  const [hover, setHover] = useState(false)
  const isGold = variant === 'gold'

  const base = {
    fontFamily:    "'Cinzel', Georgia, serif",
    fontSize:      '0.8rem',
    letterSpacing: '0.14em',
    fontWeight:    600,
    textTransform: 'uppercase',
    padding:       '0.8rem 2.2rem',
    border:        '1px solid',
    cursor:        'pointer',
    transition:    'filter 0.2s ease, background 0.2s ease, color 0.2s ease, transform 0.12s ease',
    clipPath:      'polygon(10px 0%, 100% 0%, calc(100% - 10px) 100%, 0% 100%)',
    display:       'inline-flex',
    alignItems:    'center',
    gap:           '0.5rem',
    transform:     hover ? 'translateY(-2px)' : 'none',
  }

  const gold = {
    ...base,
    background:  hover
      ? C.goldLight
      : `linear-gradient(135deg, ${C.goldLight}cc 0%, ${C.gold} 50%, ${C.goldDim} 100%)`,
    borderColor: C.gold,
    color:       C.black,
    filter:      hover ? 'brightness(1.08)' : 'none',
  }

  const crimson = {
    ...base,
    background:  hover ? C.crimson : 'transparent',
    borderColor: hover ? C.crimsonLight : C.crimson,
    color:       hover ? '#f0dada' : C.mist,
  }

  return (
    <button
      style={isGold ? gold : crimson}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

