const componentModules = import.meta.glob('../components/**/*.jsx')
export const rawModules = import.meta.glob('../components/**/*.jsx', { query: '?raw', import: 'default' })
const htmlRawModules = import.meta.glob('../components-html/**/*.html', { query: '?raw', import: 'default' })
const vueRawModules = import.meta.glob('../components-vue/**/*.vue', { query: '?raw', import: 'default' })
const v3RawModules = import.meta.glob('../components-v3/**/*.jsx', { query: '?raw', import: 'default' })

export function formatLabel(slug) {
  return slug
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bUi\b/g, 'UI')
    .replace(/\bCta\b/g, 'CTA')
    .replace(/\bFaq\b/g, 'FAQ')
}

function buildCatalog() {
  const sections = {}

  for (const path of Object.keys(componentModules)) {
    // path: ../components/section/group/type/name.jsx
    const relative = path.replace('../components/', '').replace('.jsx', '')
    const parts = relative.split('/')
    if (parts.length !== 4) continue

    const [section, group, type, name] = parts

    if (!sections[section]) sections[section] = {}
    if (!sections[section][group]) sections[section][group] = {}
    if (!sections[section][group][type]) sections[section][group][type] = []

    sections[section][group][type].push({
      name,
      label: formatLabel(name),
      path,
      loader: componentModules[path],
      rawLoader: rawModules[path],
      htmlRawLoader: htmlRawModules[`../components-html/${relative}.html`],
      vueRawLoader: vueRawModules[`../components-vue/${relative}.vue`],
      v3RawLoader: v3RawModules[`../components-v3/${relative}.jsx`],
    })
  }

  // Sort everything alphabetically
  const sorted = {}
  for (const section of Object.keys(sections).sort()) {
    sorted[section] = {}
    for (const group of Object.keys(sections[section]).sort()) {
      sorted[section][group] = {}
      for (const type of Object.keys(sections[section][group]).sort()) {
        sorted[section][group][type] = [...sections[section][group][type]].sort((a, b) =>
          a.name.localeCompare(b.name),
        )
      }
    }
  }

  return sorted
}

export const catalog = buildCatalog()

export function getCatalogStats() {
  let total = 0
  const bySection = {}
  for (const [section, groups] of Object.entries(catalog)) {
    bySection[section] = 0
    for (const types of Object.values(groups)) {
      for (const components of Object.values(types)) {
        total += components.length
        bySection[section] += components.length
      }
    }
  }
  return { total, bySection }
}

export function searchCatalog(query) {
  if (!query.trim()) return []
  const q = query.toLowerCase()
  const results = []

  for (const [section, groups] of Object.entries(catalog)) {
    for (const [group, types] of Object.entries(groups)) {
      for (const [type, components] of Object.entries(types)) {
        for (const component of components) {
          const searchText = `${section} ${group} ${type} ${component.name}`.toLowerCase().replace(/[-_]/g, ' ')
          if (searchText.includes(q)) {
            results.push({ section, group, type, component })
          }
        }
      }
    }
  }

  return results
}

export function getComponentByPath(path) {
  for (const [section, groups] of Object.entries(catalog)) {
    for (const [group, types] of Object.entries(groups)) {
      for (const [type, components] of Object.entries(types)) {
        const component = components.find((c) => c.path === path)
        if (component) return { section, group, type, component }
      }
    }
  }
  return null
}
