const jsModules = import.meta.glob('../catalyst/js/*.jsx', { query: '?raw', import: 'default' })
const tsModules = import.meta.glob('../catalyst/ts/*.tsx', { query: '?raw', import: 'default' })

export function formatCatalystLabel(filename) {
  return filename
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

function buildCatalystCatalog() {
  const components = []
  for (const path of Object.keys(jsModules).sort()) {
    const name = path.replace('../catalyst/js/', '').replace('.jsx', '')
    const tsPath = `../catalyst/ts/${name}.tsx`
    components.push({
      name,
      label: formatCatalystLabel(name),
      jsLoader: jsModules[path],
      tsLoader: tsModules[tsPath],
    })
  }
  return components
}

export const catalystComponents = buildCatalystCatalog()
