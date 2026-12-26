export const tutorialSections = [
  // ─── 1. Introduction ─────────────────────────────────────────────────────────
  {
    id: 'intro',
    title: 'Introduction to Tailwind v4',
    icon: '🚀',
    description: 'Tailwind CSS v4 is a ground-up rewrite with a new Rust-powered engine, CSS-first config, and dramatically faster builds.',
    lessons: [
      {
        id: 'whats-new',
        title: "What's New in v4",
        content: `Tailwind CSS v4 ships a brand-new **high-performance engine** called Oxide, written in Rust. Full builds are up to **10× faster** and incremental builds up to **100× faster** than v3.\n\nThe biggest conceptual change: configuration moves from \`tailwind.config.js\` to your **CSS file** using \`@theme\` blocks. There is no more JavaScript config file by default.\n\nOther headline additions: **built-in container queries**, **3D transforms**, **text shadows**, **P3-gamut OKLCH colors**, the \`in-*\` / \`not-*\` / \`starting:\` variants, and automatic content detection (no more \`content\` array).`,
        code: null,
        preview: false,
      },
      {
        id: 'installation',
        title: 'Installation & Vite Setup',
        content: `Install the v4 package and the official Vite plugin:\n\n\`npm install tailwindcss @tailwindcss/vite\`\n\nThen register the plugin in \`vite.config.js\`. The plugin replaces the old PostCSS setup and provides tighter HMR integration.`,
        code: `// vite.config.js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(), // replaces postcss plugin
  ],
})`,
        preview: false,
      },
      {
        id: 'css-entry',
        title: 'CSS Entry Point',
        content: `Replace the old \`@tailwind base/components/utilities\` directives with a **single import**. That's the entire setup — no more three-line boilerplate.\n\nTailwind v4 auto-detects your source files using the same heuristics as most build tools, so you no longer need to configure a \`content\` array.`,
        code: `/* src/index.css */
@import "tailwindcss";

/* Optional: custom theme tokens (CSS-only, no JS config) */
@theme {
  --color-brand: oklch(55% 0.2 250);
  --font-display: "Inter", sans-serif;
  --spacing-18: 4.5rem;
}`,
        preview: false,
      },
      {
        id: 'demo',
        title: 'Live Demo',
        content: `All standard utility classes work exactly the same as v3. Here's an interactive React component built purely with Tailwind classes to confirm everything is wired up correctly.`,
        code: `function IntroDemo() {
  const [count, setCount] = React.useState(0)
  const stats = [
    { label: 'Faster builds', value: '10x' },
    { label: 'CSS config', value: 'CSS' },
    { label: 'Wide gamut', value: 'P3' },
  ]
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center p-8">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full text-center space-y-6">
        <div className="w-16 h-16 bg-sky-500 rounded-2xl flex items-center justify-center mx-auto text-2xl">
          ⚡
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Tailwind CSS v4</h1>
          <p className="text-slate-500 text-sm mt-1">The new Oxide engine is here</p>
        </div>
        <div className="flex gap-3 items-center justify-center">
          <button
            onClick={() => setCount(c => c - 1)}
            className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 transition-colors"
          >−</button>
          <span className="text-4xl font-bold text-slate-900 w-16 text-center tabular-nums">{count}</span>
          <button
            onClick={() => setCount(c => c + 1)}
            className="w-10 h-10 rounded-xl bg-sky-500 hover:bg-sky-600 font-bold text-white transition-colors"
          >+</button>
        </div>
        <div className="grid grid-cols-3 gap-2 text-xs">
          {stats.map(s => (
            <div key={s.label} className="bg-slate-50 rounded-lg p-3">
              <div className="font-bold text-slate-800 text-base">{s.value}</div>
              <div className="text-slate-500 mt-0.5">{s.label}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}`,
        preview: true,
      },
    ],
  },

  // ─── 2. CSS-First Configuration ──────────────────────────────────────────────
  {
    id: 'css-config',
    title: 'CSS-First Configuration',
    icon: '🎨',
    description: 'No more tailwind.config.js — all theme customisation lives in CSS using @theme blocks.',
    lessons: [
      {
        id: 'overview',
        title: 'The @theme Block',
        content: `In v4 the entire design system is configured inside your CSS file using \`@theme { }\`. Every CSS custom property you define there automatically generates utility classes.\n\nFor example, defining \`--color-brand\` creates \`bg-brand\`, \`text-brand\`, \`border-brand\`, \`ring-brand\`, etc. — just like built-in Tailwind colors.\n\nThis means your design tokens and utility generation are co-located in one file, version-controllable as CSS, and easy to override with standard CSS cascade rules.`,
        code: `/* src/index.css */
@import "tailwindcss";

@theme {
  /* Creates: bg-brand, text-brand, border-brand, etc. */
  --color-brand: oklch(55% 0.2 250);
  --color-brand-light: oklch(75% 0.15 250);

  /* Custom spacing: p-18, m-18, gap-18, etc. */
  --spacing-18: 4.5rem;

  /* Custom font: font-display */
  --font-display: "Cal Sans", "Inter", sans-serif;

  /* Custom radius: rounded-2xl is now remapped */
  --radius-card: 1.25rem;

  /* Custom shadow */
  --shadow-card: 0 8px 32px -4px rgb(0 0 0 / 0.12);
}`,
        preview: false,
      },
      {
        id: 'inline-theme',
        title: '@theme inline — CSS Variable References',
        content: `Use \`@theme inline { }\` when you want a design token that **references** an existing CSS custom property instead of holding a raw value. This is perfect for semantic color aliases that follow the user's color scheme.\n\nWithout \`inline\`, Tailwind resolves the value at build time. With \`inline\`, it emits a \`var()\` reference in the generated CSS so the value stays dynamic at runtime.`,
        code: `/* Defining tokens that reference other variables */
@theme inline {
  --color-primary: var(--color-brand);
  --color-surface: var(--color-slate-50);
  --color-on-surface: var(--color-slate-900);
}

/* vs. plain @theme — value is resolved at build time */
@theme {
  --color-brand: oklch(55% 0.2 250); /* raw value */
}

/* Result: bg-primary will emit background-color: var(--color-brand)
   instead of background-color: oklch(55% 0.2 250) */`,
        preview: false,
      },
      {
        id: 'demo',
        title: 'Custom Theme in Action',
        content: `Here's a component that demonstrates custom theme tokens. Because the preview runs on the CDN, we use inline styles to simulate the \`@theme\` values — in a real project these would just be Tailwind classes like \`bg-brand\` and \`text-brand\`.`,
        code: `function CSSConfigDemo() {
  const tokens = [
    { name: '--color-brand', value: 'oklch(55% 0.2 250)', class: 'bg-brand', color: 'oklch(55% 0.2 250)' },
    { name: '--color-accent', value: 'oklch(68% 0.19 150)', class: 'bg-accent', color: 'oklch(68% 0.19 150)' },
    { name: '--color-warn', value: 'oklch(78% 0.18 70)',  class: 'bg-warn',  color: 'oklch(78% 0.18 70)' },
    { name: '--color-danger', value: 'oklch(60% 0.21 25)', class: 'bg-danger', color: 'oklch(60% 0.21 25)' },
  ]
  return (
    <div className="p-8 bg-slate-50 min-h-screen">
      <h2 className="text-xl font-bold text-slate-800 mb-2">Custom @theme Tokens</h2>
      <p className="text-sm text-slate-500 mb-6">Each token auto-generates bg-*, text-*, border-* utilities.</p>
      <div className="space-y-3">
        {tokens.map(t => (
          <div key={t.name} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl flex-shrink-0 shadow-sm" style={{ backgroundColor: t.color }} />
            <div className="flex-1 min-w-0">
              <div className="font-mono text-sm text-slate-800">{t.name}</div>
              <div className="text-xs text-slate-500 mt-0.5">{t.value}</div>
            </div>
            <div className="flex gap-2 text-xs font-mono">
              <span className="px-2 py-1 rounded bg-slate-100 text-slate-600">bg-brand</span>
              <span className="px-2 py-1 rounded bg-slate-100 text-slate-600">text-brand</span>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-6 bg-slate-800 rounded-xl p-4 font-mono text-xs text-slate-300 leading-6">
        <span className="text-sky-400">@theme</span> {"{"}
        {"  "}--color-brand: <span className="text-emerald-400">oklch(55% 0.2 250)</span>;<br />
        {"  "}--color-accent: <span className="text-emerald-400">oklch(68% 0.19 150)</span>;
        {"}"}
      </div>
    </div>
  )
}`,
        preview: true,
      },
    ],
  },

  // ─── 3. Colors ────────────────────────────────────────────────────────────────
  {
    id: 'colors',
    title: 'New Color System — OKLCH & P3',
    icon: '🌈',
    description: 'Tailwind v4 adopts the OKLCH color space and P3 wide-gamut colors by default for more perceptually uniform, vibrant palettes.',
    lessons: [
      {
        id: 'oklch',
        title: 'Why OKLCH?',
        content: `Tailwind v4 uses the **OKLCH color space** for its built-in palette. OKLCH stands for Lightness, Chroma, and Hue and operates perceptually — equal steps in numbers produce equal steps in perceived brightness.\n\nThis fixes a long-standing problem with HSL and hex colors: a blue at 50% lightness looks much darker than a yellow at 50% lightness. OKLCH makes gradients and hover states look more consistent across the entire palette.\n\nFor browsers that support the **P3 color gamut** (all modern mobile screens, and most laptops), Tailwind v4 automatically delivers wider, more vivid colors — especially in the blue-green and red-orange ranges.`,
        code: null,
        preview: false,
      },
      {
        id: 'opacity',
        title: 'Color Opacity with color-mix()',
        content: `In v4, the opacity modifier (e.g., \`bg-blue-500/50\`) now uses \`color-mix(in oklch, ...)\` instead of CSS custom property tricks. This means:\n\n1. You get better-looking opacity blends (no muddy midpoints).\n2. It works on **any** color value, including CSS variables.\n3. The output CSS is simpler and more readable.\n\nThe syntax is identical to v3 — only the generated CSS changes.`,
        code: `/* v3 generated CSS (custom property trick) */
.bg-blue-500\/50 {
  background-color: rgb(59 130 246 / 0.5);
}

/* v4 generated CSS (color-mix) */
.bg-blue-500\/50 {
  background-color: color-mix(in oklch, var(--color-blue-500) 50%, transparent);
}

/* You can also use CSS variables with opacity modifiers */
.my-element {
  /* bg-(--my-color)/50 in Tailwind v4 class syntax */
  background-color: color-mix(in oklch, var(--my-color) 50%, transparent);
}`,
        preview: false,
      },
      {
        id: 'swatches',
        title: 'Palette Demo',
        content: `The v4 palette uses OKLCH values internally but maps to the same class names (blue-500, red-700, etc.). Colors look slightly different from v3 — especially greens, teals, and blues are more vivid on P3 displays.`,
        code: `function ColorsDemo() {
  const palette = [
    { name: 'Slate',   classes: ['bg-slate-100','bg-slate-300','bg-slate-500','bg-slate-700','bg-slate-900'] },
    { name: 'Red',     classes: ['bg-red-100','bg-red-300','bg-red-500','bg-red-700','bg-red-900'] },
    { name: 'Orange',  classes: ['bg-orange-100','bg-orange-300','bg-orange-500','bg-orange-700','bg-orange-900'] },
    { name: 'Amber',   classes: ['bg-amber-100','bg-amber-300','bg-amber-500','bg-amber-700','bg-amber-900'] },
    { name: 'Emerald', classes: ['bg-emerald-100','bg-emerald-300','bg-emerald-500','bg-emerald-700','bg-emerald-900'] },
    { name: 'Sky',     classes: ['bg-sky-100','bg-sky-300','bg-sky-500','bg-sky-700','bg-sky-900'] },
    { name: 'Violet',  classes: ['bg-violet-100','bg-violet-300','bg-violet-500','bg-violet-700','bg-violet-900'] },
    { name: 'Rose',    classes: ['bg-rose-100','bg-rose-300','bg-rose-500','bg-rose-700','bg-rose-900'] },
  ]
  const opacities = ['bg-sky-500', 'bg-sky-500/75', 'bg-sky-500/50', 'bg-sky-500/25', 'bg-sky-500/10']
  return (
    <div className="p-8 bg-white min-h-screen">
      <h2 className="text-xl font-bold text-slate-900 mb-1">OKLCH Color Palette</h2>
      <p className="text-sm text-slate-500 mb-6">P3 wide-gamut on modern displays. Perceptually uniform across hues.</p>
      <div className="space-y-3 mb-10">
        {palette.map(row => (
          <div key={row.name} className="flex items-center gap-3">
            <span className="text-xs font-medium text-slate-500 w-14 text-right">{row.name}</span>
            <div className="flex gap-1 flex-1">
              {row.classes.map(c => (
                <div key={c} className={c + " flex-1 h-8 rounded"} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <h3 className="text-sm font-bold text-slate-700 mb-3">Opacity Modifier (uses color-mix in v4)</h3>
      <div className="flex gap-3 items-end">
        {opacities.map((c, i) => (
          <div key={c} className="text-center">
            <div className={c + " rounded-xl"} style={{ width: 48, height: 48 + (4 - i) * 8 }} />
            <div className="text-xs text-slate-400 mt-1 font-mono">{c.split('/')[1] ?? '100'}%</div>
          </div>
        ))}
      </div>
    </div>
  )
}`,
        preview: true,
      },
    ],
  },

  // ─── 4. New Utility Classes ───────────────────────────────────────────────────
  {
    id: 'new-utilities',
    title: 'New Utility Classes',
    icon: '✨',
    description: 'Tailwind v4 ships many new utilities built-in that previously required plugins or custom CSS.',
    lessons: [
      {
        id: 'text-shadow',
        title: 'Text Shadow Utilities',
        content: `Text shadows are finally **built-in** in v4 — no more plugins or \`@layer\` hacks.\n\nAvailable classes: \`text-shadow-none\`, \`text-shadow-xs\`, \`text-shadow-sm\`, \`text-shadow-md\`, \`text-shadow-lg\`, \`text-shadow-xl\`, \`text-shadow-2xl\`.\n\nYou can also change the shadow color with \`text-shadow-{color}\` modifiers, e.g., \`text-shadow-blue-500/50\`.`,
        code: `function TextShadowDemo() {
  const levels = [
    { cls: 'text-shadow-xs', label: 'xs' },
    { cls: 'text-shadow-sm', label: 'sm' },
    { cls: 'text-shadow-md', label: 'md' },
    { cls: 'text-shadow-lg', label: 'lg' },
    { cls: 'text-shadow-xl', label: 'xl' },
    { cls: 'text-shadow-2xl', label: '2xl' },
  ]
  return (
    <div className="p-8 bg-gradient-to-br from-indigo-950 to-slate-900 min-h-screen">
      <div className="space-y-5">
        {levels.map(({ cls, label }) => (
          <div key={cls} className="flex items-center gap-6">
            <span className="text-xs font-mono text-slate-500 w-24 text-right">{cls}</span>
            <span className={cls + " text-3xl font-bold text-white"}>
              The quick brown fox
            </span>
          </div>
        ))}
        <div className="mt-8 border-t border-white/10 pt-8">
          <span className="text-xs font-mono text-slate-500 block mb-3">text-shadow-blue-500/70</span>
          <span className="text-shadow-lg text-shadow-blue-400/80 text-4xl font-black text-white">
            Colored shadow
          </span>
        </div>
      </div>
    </div>
  )
}`,
        preview: true,
      },
      {
        id: 'field-sizing',
        title: 'field-sizing-content',
        content: `The \`field-sizing-content\` utility applies the CSS property \`field-sizing: content\`, which makes textareas and inputs **auto-resize** to fit their content without any JavaScript.\n\nThis is a native browser feature (Chrome 123+, Firefox 129+). No more \`autosize\` libraries or \`onInput\` handlers for growing textareas.`,
        code: `function FieldSizingDemo() {
  return (
    <div className="p-8 bg-slate-50 min-h-screen">
      <h2 className="text-xl font-bold text-slate-800 mb-6">field-sizing-content</h2>
      <div className="max-w-lg space-y-6">
        <div className="bg-white rounded-2xl shadow-sm p-6">
          <label className="block text-sm font-semibold text-slate-700 mb-3">
            Auto-growing textarea
          </label>
          <textarea
            className="field-sizing-content w-full border border-slate-200 rounded-xl p-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent resize-none"
            placeholder="Start typing and watch me grow..."
            rows={2}
          />
          <p className="text-xs text-slate-400 mt-2">No JavaScript required! Pure CSS with field-sizing: content</p>
        </div>
        <div className="bg-white rounded-2xl shadow-sm p-6">
          <label className="block text-sm font-semibold text-slate-700 mb-3">
            Auto-sizing input
          </label>
          <input
            type="text"
            className="field-sizing-content border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent min-w-32"
            placeholder="Type to resize..."
          />
          <p className="text-xs text-slate-400 mt-2">Input grows to fit typed content</p>
        </div>
      </div>
    </div>
  )
}`,
        preview: true,
      },
      {
        id: 'inset-shadow',
        title: 'Inset Shadows & Mask Utilities',
        content: `v4 adds \`inset-shadow-*\` utilities for inner shadows (like pressed buttons or sunken inputs). There are also new \`mask-*\` utilities for CSS masking, \`inset-ring-*\` for inset outlines, and \`forced-color-adjust-*\` for accessibility.\n\nInset shadows: \`inset-shadow-xs\` through \`inset-shadow-2xl\`, plus \`inset-ring\` and \`inset-ring-{color}\`.`,
        code: `function InsetShadowDemo() {
  const variants = [
    { cls: 'inset-shadow-sm bg-white', label: 'inset-shadow-sm' },
    { cls: 'inset-shadow-md bg-slate-50', label: 'inset-shadow-md' },
    { cls: 'inset-shadow-lg bg-slate-100', label: 'inset-shadow-lg' },
    { cls: 'inset-shadow-xl bg-slate-200', label: 'inset-shadow-xl' },
  ]
  return (
    <div className="p-8 bg-slate-300 min-h-screen">
      <h2 className="text-lg font-bold text-slate-800 mb-6">Inset Shadow Utilities</h2>
      <div className="grid grid-cols-2 gap-4">
        {variants.map(({ cls, label }) => (
          <div key={label} className={cls + " rounded-2xl p-6 flex items-center justify-center"}>
            <span className="text-xs font-mono text-slate-500">{label}</span>
          </div>
        ))}
      </div>
      <div className="mt-8">
        <h3 className="text-sm font-bold text-slate-700 mb-3">inset-ring Utilities</h3>
        <div className="flex gap-4">
          <div className="bg-white rounded-xl p-4 inset-ring inset-ring-sky-500 text-xs font-mono text-slate-600">inset-ring</div>
          <div className="bg-white rounded-xl p-4 inset-ring-2 inset-ring-indigo-500 text-xs font-mono text-slate-600">inset-ring-2</div>
          <div className="bg-white rounded-xl p-4 inset-ring-4 inset-ring-rose-500 text-xs font-mono text-slate-600">inset-ring-4</div>
        </div>
      </div>
    </div>
  )
}`,
        preview: true,
      },
    ],
  },

  // ─── 5. 3D Transforms ────────────────────────────────────────────────────────
  {
    id: '3d-transforms',
    title: '3D Transforms',
    icon: '🎲',
    description: 'Tailwind v4 adds first-class 3D transform utilities: rotate-x-*, rotate-y-*, perspective-*, transform-style-3d, and backface-hidden.',
    lessons: [
      {
        id: 'overview',
        title: '3D Transform Utilities',
        content: `Tailwind v4 ships a full suite of 3D CSS transform utilities:\n\n**Rotation:** \`rotate-x-{deg}\`, \`rotate-y-{deg}\`, \`rotate-z-{deg}\` — where deg can be 0, 1, 2, 3, 6, 12, 45, 90, 180.\n\n**Translation:** \`translate-z-{n}\` for depth positioning.\n\n**Perspective:** \`perspective-{n}\` on the parent element (dramatic, loose, normal, distant).\n\n**Transform style:** \`transform-style-3d\` (\`transform-style: preserve-3d\`) and \`transform-style-flat\`.\n\n**Backface:** \`backface-hidden\` (\`backface-visibility: hidden\`) and \`backface-visible\`.`,
        code: `/* All available 3D transform utilities in v4 */

/* Perspective on parent */
.perspective-dramatic { perspective: 100px; }
.perspective-near     { perspective: 300px; }
.perspective-normal   { perspective: 500px; }
.perspective-midrange { perspective: 800px; }
.perspective-distant  { perspective: 1200px; }

/* Rotation */
.rotate-x-45  { transform: rotateX(45deg); }
.rotate-x-90  { transform: rotateX(90deg); }
.rotate-y-45  { transform: rotateY(45deg); }
.rotate-y-180 { transform: rotateY(180deg); }

/* Transform context */
.transform-style-3d  { transform-style: preserve-3d; }
.backface-hidden     { backface-visibility: hidden; }

/* Z-translation */
.translate-z-4  { transform: translateZ(1rem); }
.translate-z-16 { transform: translateZ(4rem); }`,
        preview: false,
      },
      {
        id: 'card-flip',
        title: '3D Card Flip Demo',
        content: `Click the card below to see a 3D flip animation. This uses \`perspective\` on the parent, \`transform-style: preserve-3d\` on the card, and \`backface-visibility: hidden\` on each face. In Tailwind v4 these are all built-in utility classes.`,
        code: `function CardFlipDemo() {
  const [flipped, setFlipped] = React.useState(false)
  return (
    <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center gap-8 p-8">
      <div style={{ perspective: '800px' }}>
        <div
          onClick={() => setFlipped(f => !f)}
          className="relative cursor-pointer"
          style={{
            width: 220,
            height: 300,
            transformStyle: 'preserve-3d',
            transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
            transition: 'transform 0.6s cubic-bezier(0.4,0,0.2,1)',
          }}
        >
          <div
            className="absolute inset-0 bg-gradient-to-br from-sky-400 to-blue-600 rounded-2xl flex flex-col items-center justify-center shadow-2xl"
            style={{ backfaceVisibility: 'hidden' }}
          >
            <div className="text-5xl mb-3">🃏</div>
            <div className="text-white text-lg font-bold">Front Face</div>
            <div className="text-sky-200 text-sm mt-1">Click to flip</div>
          </div>
          <div
            className="absolute inset-0 bg-gradient-to-br from-indigo-500 to-purple-700 rounded-2xl flex flex-col items-center justify-center shadow-2xl"
            style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
          >
            <div className="text-5xl mb-3">🌟</div>
            <div className="text-white text-lg font-bold">Back Face</div>
            <div className="text-indigo-200 text-sm mt-1">Click to flip back</div>
          </div>
        </div>
      </div>
      <div className="text-center">
        <p className="text-sm font-medium text-slate-600">perspective: 800px + preserve-3d + backface-hidden</p>
        <p className="text-xs text-slate-400 mt-1 font-mono">
          {flipped ? 'rotateY(180deg)' : 'rotateY(0deg)'}
        </p>
      </div>
    </div>
  )
}`,
        preview: true,
      },
      {
        id: 'depth-scene',
        title: 'Layered Depth Scene',
        content: `Combine \`perspective\` on a parent with \`translate-z-*\` on children to create true 3D layered scenes. Elements closer to the viewer appear larger due to perspective projection.`,
        code: `function DepthSceneDemo() {
  const layers = [
    { z: -60, label: 'Background', bg: 'bg-slate-200', scale: '' },
    { z: 0,   label: 'Middle',     bg: 'bg-sky-200',   scale: '' },
    { z: 60,  label: 'Foreground', bg: 'bg-indigo-300', scale: '' },
  ]
  const [angle, setAngle] = React.useState(0)
  return (
    <div className="p-8 bg-slate-800 min-h-screen flex flex-col items-center gap-6">
      <div>
        <label className="text-sm text-slate-300 block mb-2 text-center">
          Rotate Y: {angle}deg
        </label>
        <input
          type="range" min="-45" max="45" value={angle}
          onChange={e => setAngle(Number(e.target.value))}
          className="w-64"
        />
      </div>
      <div style={{ perspective: '600px', perspectiveOrigin: '50% 50%' }}>
        <div
          style={{
            width: 300,
            height: 200,
            transformStyle: 'preserve-3d',
            transform: "rotateY(" + angle + "deg)",
            transition: 'transform 0.1s',
            position: 'relative',
          }}
        >
          {layers.map(l => (
            <div
              key={l.label}
              className={"absolute inset-0 " + l.bg + " rounded-2xl flex items-center justify-center opacity-85"}
              style={{ transform: "translateZ(" + l.z + "px)" }}
            >
              <span className="font-bold text-slate-700 text-sm">{l.label}</span>
            </div>
          ))}
        </div>
      </div>
      <p className="text-xs text-slate-400">Drag slider to see 3D depth</p>
    </div>
  )
}`,
        preview: true,
      },
    ],
  },

  // ─── 6. Dynamic & Arbitrary Values ───────────────────────────────────────────
  {
    id: 'dynamic-values',
    title: 'Dynamic & Arbitrary Values',
    icon: '⚙️',
    description: 'Tailwind v4 makes arbitrary values more powerful: CSS variables as utilities, any property anywhere, and no more safelist.',
    lessons: [
      {
        id: 'arbitrary',
        title: 'Arbitrary Values & Properties',
        content: `Arbitrary values work the same as v3 — wrap any value in brackets: \`w-[42px]\`, \`grid-cols-[repeat(auto-fill,minmax(200px,1fr))]\`.\n\nv4 also supports **arbitrary properties**: \`[mask-type:alpha]\`, \`[scroll-timeline:--hero]\`. Any CSS property can be applied this way without touching configuration.\n\nThere's no \`safelist\` or \`purge\` config needed — v4's new engine scans source files in real-time and generates only what's used. Even dynamically constructed class strings work if they appear as complete class names in source.`,
        code: `<!-- No config needed — just use it -->
<div class="grid gap-4 grid-cols-[repeat(auto-fill,minmax(200px,1fr))]">
  ...
</div>

<!-- Arbitrary CSS property -->
<div class="[clip-path:polygon(0_0,100%_0,100%_80%,0_100%)]">
  ...
</div>

<!-- Data attribute variants with arbitrary values -->
<div class="data-[state=open]:opacity-100">
  ...
</div>

<!-- Arbitrary media queries -->
<div class="[@media(width>=1400px)]:grid-cols-5">
  ...
</div>`,
        preview: false,
      },
      {
        id: 'css-vars',
        title: 'CSS Variables as Utility Values',
        content: `In v4, you can use CSS custom properties as utility values without the \`var()\` wrapper:\n\n- v3: \`bg-[var(--my-color)]\`\n- v4: \`bg-(--my-color)\` ← shorter, cleaner!\n\nThis works for any utility: \`text-(--font-size)\`, \`p-(--spacing-md)\`, \`w-(--sidebar-width)\`. The parenthesis syntax is Tailwind v4 shorthand for \`var()\`.`,
        code: `/* Define CSS variables anywhere — component, :root, wherever */
.my-card {
  --card-padding: 1.5rem;
  --card-radius: 1rem;
  --card-shadow: 0 4px 24px -4px rgb(0 0 0 / .12);
}

/* Reference them in JSX with the new () syntax */
/* <div className="p-(--card-padding) rounded-(--card-radius) shadow-(--card-shadow)"> */

/* Or in the same CSS file: */
.my-card-inner {
  padding: var(--card-padding);     /* plain CSS */
}
/* bg-(--card-bg) in Tailwind = background-color: var(--card-bg) */`,
        preview: false,
      },
      {
        id: 'demo',
        title: 'Arbitrary Values in Action',
        content: `Here's a grid that uses an arbitrary \`grid-cols\` value and a card that uses CSS custom properties for theming. The slider lets you change the grid minimum column width dynamically.`,
        code: `function DynamicValuesDemo() {
  const [minWidth, setMinWidth] = React.useState(160)
  const items = Array.from({ length: 9 }, (_, i) => ({
    id: i + 1,
    color: ['bg-sky-500','bg-indigo-500','bg-emerald-500','bg-rose-500','bg-amber-500','bg-violet-500','bg-teal-500','bg-orange-500','bg-pink-500'][i],
  }))
  return (
    <div className="p-8 bg-slate-50 min-h-screen">
      <h2 className="text-xl font-bold text-slate-800 mb-2">Arbitrary Grid Columns</h2>
      <div className="flex items-center gap-4 mb-6">
        <label className="text-sm text-slate-600">Min column: {minWidth}px</label>
        <input type="range" min="80" max="280" value={minWidth}
          onChange={e => setMinWidth(Number(e.target.value))}
          className="flex-1"
        />
      </div>
      <div
        className="gap-3"
        style={{
          display: 'grid',
          gridTemplateColumns: "repeat(auto-fill, minmax(" + minWidth + "px, 1fr))",
        }}
      >
        {items.map(item => (
          <div key={item.id} className={"rounded-xl " + item.color + " flex items-center justify-center text-white font-bold text-lg"} style={{ height: minWidth * 0.75 }}>
            {item.id}
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-slate-400 font-mono">
        grid-cols-[repeat(auto-fill,minmax({minWidth}px,1fr))]
      </p>
    </div>
  )
}`,
        preview: true,
      },
    ],
  },

  // ─── 7. Container Queries ─────────────────────────────────────────────────────
  {
    id: 'container-queries',
    title: 'Container Queries',
    icon: '📦',
    description: 'Container queries are built-in in v4 — no plugin needed. Style elements based on their parent container\'s size, not the viewport.',
    lessons: [
      {
        id: 'overview',
        title: 'Built-in Container Queries',
        content: `In v3, container queries required the \`@tailwindcss/container-queries\` plugin. **In v4 they're built-in** — just use them.\n\nMark a parent with \`@container\` (applies \`container-type: inline-size\`), then style children with \`@sm:\`, \`@md:\`, \`@lg:\`, \`@xl:\`, \`@2xl:\` variants.\n\nContainer queries are **more powerful than media queries** for components: a card can switch from a stacked layout to a horizontal layout based on how much space it has in the sidebar vs. the main area — independent of the viewport size.`,
        code: `<!-- Parent: mark as container -->
<div class="@container rounded-xl bg-white p-4">

  <!-- Child: respond to container width -->
  <div class="flex flex-col @sm:flex-row gap-4">

    <!-- Image: full-width in small container, fixed in large -->
    <img class="w-full @sm:w-32 @md:w-48 rounded-lg" ... />

    <!-- Text: always visible but layout changes -->
    <div class="flex-1">
      <h3 class="text-sm @md:text-base font-bold">...</h3>
      <p class="text-xs @md:text-sm text-gray-500 @sm:block hidden">...</p>
    </div>

  </div>
</div>`,
        preview: false,
      },
      {
        id: 'named',
        title: 'Named Containers',
        content: `When containers are nested, use **named containers** to query a specific ancestor.\n\nName a container with \`@container/sidebar\`, then target it in children with \`@lg/sidebar:grid-cols-1\`. This prevents ambiguity when multiple \`@container\` ancestors exist in the tree.`,
        code: `<!-- Named container -->
<aside class="@container/sidebar w-72">
  <nav class="@container/nav p-4">

    <!-- This responds to sidebar width -->
    <div class="@lg/sidebar:hidden @sm/sidebar:block">
      Only visible in a wider sidebar
    </div>

    <!-- This responds to nav width -->
    <ul class="grid grid-cols-1 @sm/nav:grid-cols-2">
      ...
    </ul>

  </nav>
</aside>

<!-- Custom container breakpoints -->
<div class="@container">
  <div class="@[400px]:flex-row flex-col flex">
    <!-- switches at exactly 400px container width -->
  </div>
</div>`,
        preview: false,
      },
      {
        id: 'demo',
        title: 'Responsive Card Demo',
        content: `Drag the slider to change the container width. The card switches from a stacked layout (image on top) to a horizontal layout (image on the left) — just like it would with real \`@container\` queries. The container query responds to the card's available width, not the viewport.`,
        code: `function ContainerQueriesDemo() {
  const [width, setWidth] = React.useState(480)
  const isWide = width >= 420
  return (
    <div className="p-8 bg-slate-100 min-h-screen">
      <div className="mb-6">
        <label className="text-sm font-medium text-slate-600 block mb-2">
          Container width: {width}px — Layout: <span className="font-bold text-sky-600">{isWide ? 'Horizontal (@sm:flex-row)' : 'Stacked (flex-col)'}</span>
        </label>
        <input type="range" min="200" max="680" value={width}
          onChange={e => setWidth(Number(e.target.value))}
          className="w-full max-w-md"
        />
      </div>

      <div
        style={{ width: Math.min(width, 680), maxWidth: '100%', transition: 'width 0.1s' }}
        className="overflow-hidden"
      >
        <div className={
          "bg-white rounded-2xl shadow-sm overflow-hidden flex " +
          (isWide ? "flex-row" : "flex-col")
        }>
          <div className={
            "bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center flex-shrink-0 " +
            (isWide ? "w-40 h-auto" : "w-full h-32")
          }>
            <span className="text-4xl">🌊</span>
          </div>
          <div className="p-5 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className={"font-bold text-slate-900 " + (isWide ? "text-lg" : "text-base")}>
                  Ocean Retreat
                </h3>
                <p className={"text-slate-500 mt-1 " + (isWide ? "text-sm" : "text-xs")}>
                  Malibu, California · 3 nights
                </p>
              </div>
              <div className="text-right flex-shrink-0">
                <div className="font-bold text-slate-900">$180</div>
                <div className="text-xs text-slate-400">per night</div>
              </div>
            </div>
            {isWide && (
              <p className="text-sm text-slate-600 mt-3 leading-relaxed">
                Breathtaking ocean views from every room. Steps from the beach with a private deck.
              </p>
            )}
            <div className="flex gap-2 mt-3">
              <span className="px-2 py-0.5 bg-sky-100 text-sky-700 rounded-full text-xs font-medium">Beach</span>
              <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full text-xs font-medium">WiFi</span>
              {isWide && <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full text-xs font-medium">Pool</span>}
            </div>
          </div>
        </div>
      </div>

      <p className="mt-4 text-xs font-mono text-slate-400">
        @container &#123;@sm:flex-row&#125; breakpoint: 420px
      </p>
    </div>
  )
}`,
        preview: true,
      },
    ],
  },

  // ─── 8. New Variants ─────────────────────────────────────────────────────────
  {
    id: 'new-variants',
    title: 'New Variants',
    icon: '🔀',
    description: 'Tailwind v4 introduces in-*, not-*, starting:, and improvements to has-*, open:, and more.',
    lessons: [
      {
        id: 'in-variant',
        title: 'The in-* Variant',
        content: `The \`in-*\` variant lets you style an element based on a **named ancestor**. It generates a descendant CSS selector targeting a named ancestor class.\n\n\`in-[.dark]:text-white\` → \`.dark .in-\\[.dark\\]:text-white { color: white }\`\n\nThis is similar to \`group-*\` but doesn't require adding \`group\` to the ancestor — it uses any matching class already on the ancestor. Great for theme-switching and layout context.\n\nExamples:\n- \`in-[.sidebar]:text-sm\` — smaller text inside the sidebar\n- \`in-[.modal]:border-none\` — remove border inside modals\n- \`in-[.dark]:bg-slate-800\` — dark background in dark-mode context`,
        code: `<!-- No need to add "group" class to ancestors! -->

<!-- Theme context via class -->
<body class="dark">
  <nav>
    <!-- Responds to ancestor .dark class -->
    <a class="text-slate-700 in-[.dark]:text-slate-200 hover:text-sky-600">
      Home
    </a>
  </nav>
</body>

<!-- Layout context -->
<aside class="sidebar w-64">
  <div class="text-base in-[.sidebar]:text-sm in-[.sidebar]:font-medium">
    Smaller text in sidebar context
  </div>
</aside>

<!-- Data attribute context -->
<div data-state="active">
  <span class="opacity-50 in-data-[state=active]:opacity-100">
    Visible when parent is active
  </span>
</div>`,
        preview: false,
      },
      {
        id: 'not-variant',
        title: 'The not-* Variant (Negation)',
        content: `The \`not-*\` variant applies a style when a condition is **not** true. It wraps the selector in \`:not()\`.\n\n- \`not-hover:opacity-50\` → \`a:not(:hover) { opacity: 0.5 }\`\n- \`not-focus:border-transparent\` → border disappears when not focused\n- \`not-disabled:cursor-pointer\` → pointer cursor only when enabled\n\nThis is useful for "dim everything that isn't active" patterns without needing a parent group.`,
        code: `<!-- Dim non-hovered siblings -->
<nav class="flex gap-2">
  <a class="not-hover:opacity-50 hover:opacity-100 transition-opacity px-3 py-2">Home</a>
  <a class="not-hover:opacity-50 hover:opacity-100 transition-opacity px-3 py-2">About</a>
  <a class="not-hover:opacity-50 hover:opacity-100 transition-opacity px-3 py-2">Work</a>
</nav>

<!-- Remove border when focused (using focus ring instead) -->
<input class="border border-slate-300 not-focus:border-slate-200
              focus:ring-2 focus:ring-sky-500 focus:border-transparent
              rounded-lg px-3 py-2" />

<!-- Disable pointer on disabled elements -->
<button class="not-disabled:cursor-pointer disabled:cursor-not-allowed
               not-disabled:hover:bg-sky-600 bg-sky-500 text-white rounded-lg px-4 py-2">
  Submit
</button>`,
        preview: false,
      },
      {
        id: 'starting-has',
        title: 'starting:, has-*, and open: Demos',
        content: `**has-*:** applies a style when any descendant matches a selector — great for "if this form has an error" patterns.\n\n**open:** targets \`<details>\` and \`<dialog>\` when in the open state.\n\n**starting:** maps to \`@starting-style\` — the CSS rule that defines the initial render state for entry animations. When an element transitions from \`display: none\` to visible, browsers use \`@starting-style\` to know the start values. This enables pure-CSS enter animations.`,
        code: `function VariantsDemo() {
  return (
    <div className="p-8 bg-slate-50 min-h-screen space-y-8">

      {/* has-[:checked] */}
      <div className="bg-white rounded-2xl p-6 shadow-sm">
        <h3 className="text-sm font-bold text-slate-700 mb-4">has-[:checked] — parent reacts to child state</h3>
        <div className="space-y-3">
          {['Receive newsletter', 'Enable notifications', 'Share analytics'].map((label, i) => (
            <label key={i} className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 has-[:checked]:bg-sky-50 has-[:checked]:border-sky-300 cursor-pointer transition-colors">
              <input type="checkbox" className="w-4 h-4 rounded accent-sky-500" />
              <span className="text-sm text-slate-700 has-[:checked]:text-sky-700">{label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* open: variant */}
      <div className="bg-white rounded-2xl p-6 shadow-sm">
        <h3 className="text-sm font-bold text-slate-700 mb-4">open: variant — targets open details/dialog</h3>
        <div className="space-y-2">
          {['What is Tailwind v4?', 'Is it production ready?', 'How do I migrate?'].map((q, i) => (
            <details key={i} className="border border-slate-200 rounded-xl overflow-hidden group">
              <summary className="px-4 py-3 font-medium text-slate-700 cursor-pointer hover:bg-slate-50 open:bg-sky-50 open:text-sky-700 transition-colors list-none flex justify-between items-center select-none">
                <span>{q}</span>
                <span className="text-slate-400 open:text-sky-500 open:rotate-180 transition-transform inline-block">▼</span>
              </summary>
              <div className="px-4 py-3 text-sm text-slate-600 bg-slate-50 border-t border-slate-100">
                Yes! Tailwind v4 is stable and ships production-ready utilities, improved performance, and better DX.
              </div>
            </details>
          ))}
        </div>
      </div>
    </div>
  )
}`,
        preview: true,
      },
    ],
  },

  // ─── 9. CSS Variables & Theming ───────────────────────────────────────────────
  {
    id: 'theming',
    title: 'CSS Variables & Theming',
    icon: '🎭',
    description: 'Build flexible, themeable design systems using @theme tokens, dark mode, and @layer components.',
    lessons: [
      {
        id: 'tokens',
        title: 'Design Tokens with @theme',
        content: `Define your complete design system inside \`@theme\`. Every token you define becomes a utility class:\n\n- \`--color-*\` → \`bg-*\`, \`text-*\`, \`border-*\`, \`ring-*\`, \`shadow-*\`, \`fill-*\`, \`stroke-*\`\n- \`--spacing-*\` → \`p-*\`, \`m-*\`, \`w-*\`, \`h-*\`, \`gap-*\`, \`inset-*\`\n- \`--font-*\` → \`font-*\` (font-family)\n- \`--text-*\` → \`text-*\` (font-size + line-height)\n- \`--font-weight-*\` → \`font-*\` (font-weight)\n- \`--radius-*\` → \`rounded-*\`\n- \`--shadow-*\` → \`shadow-*\`\n- \`--breakpoint-*\` → responsive breakpoints`,
        code: `/* Full design system in one @theme block */
@theme {
  /* Brand colors */
  --color-primary: oklch(55% 0.2 250);
  --color-primary-light: oklch(75% 0.15 250);
  --color-primary-dark: oklch(40% 0.2 250);

  /* Semantic tokens */
  --color-surface: oklch(98% 0 0);
  --color-on-surface: oklch(15% 0 0);
  --color-muted: oklch(55% 0 0);

  /* Typography scale */
  --text-display: 3rem / 1.1;
  --text-heading: 1.75rem / 1.2;
  --text-body: 1rem / 1.6;
  --font-weight-display: 800;

  /* Spacing */
  --spacing-section: 6rem;
  --spacing-card: 1.5rem;

  /* Radius */
  --radius-card: 1.25rem;
  --radius-pill: 9999px;

  /* Shadows */
  --shadow-card: 0 4px 24px -4px oklch(0% 0 0 / 0.1);
  --shadow-elevated: 0 16px 48px -8px oklch(0% 0 0 / 0.2);
}`,
        preview: false,
      },
      {
        id: 'dark-mode',
        title: 'Dark Mode in v4',
        content: `Dark mode in v4 works with the same \`dark:\` variant as v3. Configure the strategy in CSS:\n\n- **Media-based (default):** \`@variant dark (&:where(.dark, .dark *))\` — class-based\n- **Automatic:** responds to \`prefers-color-scheme: dark\`\n\nYou can also define a separate \`@theme\` block for dark-mode token overrides using \`@media (prefers-color-scheme: dark)\`.`,
        code: `/* Class-based dark mode (default in v4) */
@import "tailwindcss";

/* Override tokens for dark mode */
@media (prefers-color-scheme: dark) {
  @theme {
    --color-surface: oklch(15% 0 0);
    --color-on-surface: oklch(95% 0 0);
  }
}

/* Or use a custom .dark class strategy */
@variant dark (&:where(.dark, .dark *));

/* Then in HTML: */
/* <html class="dark"> applies dark: variants */

/* Component layer customization */
@layer components {
  .btn-primary {
    @apply bg-primary text-white px-4 py-2 rounded-pill
           hover:bg-primary-dark transition-colors;
  }
}`,
        preview: false,
      },
      {
        id: 'demo',
        title: 'Themed App Demo',
        content: `Click the toggle to switch between light and dark themes. This uses the standard \`dark:\` variant with a \`dark\` class on the root element — the same approach as v3 but powered by OKLCH colors.`,
        code: `function ThemingDemo() {
  const [dark, setDark] = React.useState(false)
  const cards = [
    { icon: '🎨', title: '@theme Tokens', desc: 'Define colors, spacing, fonts in CSS' },
    { icon: '🌙', title: 'Dark Mode', desc: 'dark: variant with class strategy' },
    { icon: '📐', title: 'Design System', desc: 'Semantic tokens for consistency' },
    { icon: '⚡', title: 'Zero Runtime', desc: 'All CSS, no JavaScript overhead' },
  ]
  return (
    <div className={dark ? 'dark' : ''}>
      <div className="bg-white dark:bg-slate-950 min-h-screen transition-colors duration-300 p-8">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                Design System
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Tailwind v4 theming with OKLCH
              </p>
            </div>
            <button
              onClick={() => setDark(d => !d)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              <span>{dark ? '☀️' : '🌙'}</span>
              <span>{dark ? 'Light' : 'Dark'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {cards.map(card => (
              <div
                key={card.title}
                className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 hover:shadow-lg transition-shadow"
              >
                <div className="text-3xl mb-3">{card.icon}</div>
                <h3 className="font-bold text-slate-900 dark:text-white text-sm mb-1">{card.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{card.desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 p-4 bg-sky-50 dark:bg-sky-950 rounded-xl border border-sky-200 dark:border-sky-900">
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-sky-500 animate-pulse" />
              <p className="text-sm text-sky-700 dark:text-sky-300 font-medium">
                Mode: <span className="font-bold">{dark ? 'Dark' : 'Light'}</span> — toggle above to switch
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}`,
        preview: true,
      },
    ],
  },

  // ─── 10. Migration from v3 ────────────────────────────────────────────────────
  {
    id: 'migration',
    title: 'Migration from v3',
    icon: '🔄',
    description: 'Key breaking changes, the upgrade codemod, and a side-by-side v3 → v4 comparison.',
    lessons: [
      {
        id: 'breaking',
        title: 'Key Breaking Changes',
        content: `Most v3 projects work with minimal changes, but here's what to watch for:\n\n**Config:** \`tailwind.config.js\` is replaced by \`@theme\` in CSS. Run the codemod — it converts the config automatically.\n\n**Utilities renamed:** \`shadow\` default changed (\`shadow-sm\` is now what \`shadow\` was). \`ring\` now defaults to 1px (was 3px in v3). \`blur\` scale shifted slightly.\n\n**hover on mobile:** \`hover:\` now only fires on devices that support hover (via \`@media (hover: hover)\`). Mobile tap no longer triggers hover styles.\n\n**Logical properties preferred:** \`ms-*\`, \`me-*\`, \`ps-*\`, \`pe-*\` are preferred over \`ml-*\`, \`mr-*\`, \`pl-*\`, \`pr-*\` for RTL-safe layouts. Both still work.\n\n**PostCSS plugin:** replaced by \`@tailwindcss/vite\` for Vite. Still available as \`@tailwindcss/postcss\`.`,
        code: null,
        preview: false,
      },
      {
        id: 'codemod',
        title: 'Upgrade Codemod',
        content: `Tailwind ships an official upgrade tool that handles most migration tasks automatically:\n\n\`npx @tailwindcss/upgrade\`\n\nIt will:\n1. Convert \`tailwind.config.js\` → \`@theme\` block in your CSS\n2. Update \`@tailwind base/components/utilities\` → \`@import "tailwindcss"\`\n3. Replace \`@apply\` with equivalent utilities where possible\n4. Update package.json dependencies\n5. Replace PostCSS config with Vite plugin if applicable\n\nMost simple projects migrate in one command. Complex projects with large config files may need manual review of the generated \`@theme\` block.`,
        code: `# Run the official upgrade tool
npx @tailwindcss/upgrade

# It will prompt you to review changes.
# Common automatic conversions:

# Before (tailwind.config.js)
# module.exports = {
#   theme: {
#     extend: {
#       colors: { brand: '#3b82f6' }
#     }
#   }
# }

# After (index.css)
# @import "tailwindcss";
# @theme {
#   --color-brand: #3b82f6;
# }

# Install v4 packages
npm install tailwindcss@latest @tailwindcss/vite`,
        preview: false,
      },
      {
        id: 'comparison',
        title: 'v3 vs v4 Side by Side',
        content: `Here's a visual comparison of the key configuration and class changes between v3 and v4. The class syntax is almost identical — the main difference is where configuration lives.`,
        code: `function MigrationDemo() {
  const changes = [
    {
      category: 'Installation',
      v3: 'npm install tailwindcss postcss autoprefixer\nnpx tailwindcss init',
      v4: 'npm install tailwindcss @tailwindcss/vite',
    },
    {
      category: 'CSS Entry',
      v3: '@tailwind base;\n@tailwind components;\n@tailwind utilities;',
      v4: '@import "tailwindcss";',
    },
    {
      category: 'Custom Color',
      v3: '// tailwind.config.js\ntheme: {\n  extend: {\n    colors: {\n      brand: "#3b82f6"\n    }\n  }\n}',
      v4: '/* index.css */\n@theme {\n  --color-brand: oklch(55% 0.2 250);\n}',
    },
    {
      category: 'Container Queries',
      v3: 'npm install @tailwindcss/container-queries\n// plugin: [require("@tailwindcss/container-queries")]',
      v4: '// Built-in! Just use @container class\n// and @sm:, @md:, @lg: variants',
    },
    {
      category: 'Text Shadows',
      v3: '// Not in core — required plugin or\n// custom CSS in @layer utilities {}',
      v4: '// Built-in!\n// text-shadow-sm, text-shadow-md, etc.',
    },
  ]

  return (
    <div className="bg-slate-50 min-h-screen p-6">
      <h2 className="text-xl font-bold text-slate-800 mb-6">v3 → v4 Migration Guide</h2>
      <div className="space-y-4">
        {changes.map(c => (
          <div key={c.category} className="bg-white rounded-2xl overflow-hidden shadow-sm border border-slate-200">
            <div className="px-4 py-2 bg-slate-800 text-xs font-bold text-slate-300 uppercase tracking-wide">
              {c.category}
            </div>
            <div className="grid grid-cols-2">
              <div className="p-4 border-r border-slate-100">
                <div className="text-xs font-bold text-red-500 mb-2">v3</div>
                <pre className="text-xs font-mono text-slate-600 whitespace-pre-wrap leading-5">{c.v3}</pre>
              </div>
              <div className="p-4">
                <div className="text-xs font-bold text-emerald-600 mb-2">v4</div>
                <pre className="text-xs font-mono text-slate-700 whitespace-pre-wrap leading-5">{c.v4}</pre>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}`,
        preview: true,
      },
    ],
  },
]

export const totalLessons = tutorialSections.reduce((sum, s) => sum + s.lessons.length, 0)
