const jsModules = import.meta.glob('../catalyst/js/*.jsx', { query: '?raw', import: 'default' })
const tsModules = import.meta.glob('../catalyst/ts/*.tsx', { query: '?raw', import: 'default' })
const demoModules = import.meta.glob('../catalyst-demos/*.jsx')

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
    const demoPath = `../catalyst-demos/${name}.jsx`
    components.push({
      name,
      label: formatCatalystLabel(name),
      jsLoader: jsModules[path],
      tsLoader: tsModules[tsPath],
      demoLoader: demoModules[demoPath] ?? null,
    })
  }
  return components
}

export const catalystComponents = buildCatalystCatalog()
