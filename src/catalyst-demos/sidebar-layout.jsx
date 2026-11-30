import { Heading } from '../catalyst/js/heading'
import { Text } from '../catalyst/js/text'
import { Button } from '../catalyst/js/button'

// Layout components require a full page — show a simplified preview
export default function Example() {
  return (
    <div className="p-8 max-w-lg">
      <Heading>Sidebar Layout</Heading>
      <Text className="mt-2">
        The <strong>SidebarLayout</strong> wraps a <code>Sidebar</code> (see the Sidebar component)
        with a main content area. It collapses to a mobile drawer on small screens.
      </Text>
      <div className="mt-4 rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
        <div className="flex">
          <div className="w-48 bg-zinc-50 dark:bg-zinc-900 p-3 border-r border-zinc-200 dark:border-zinc-700 text-xs space-y-1">
            <div className="font-semibold text-zinc-500 uppercase tracking-wide mb-2 text-[10px]">Sidebar</div>
            <div className="rounded px-2 py-1 bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-300">Dashboard</div>
            <div className="rounded px-2 py-1 text-zinc-500">Events</div>
            <div className="rounded px-2 py-1 text-zinc-500">Orders</div>
          </div>
          <div className="flex-1 p-4 text-xs text-zinc-400">Main content area</div>
        </div>
      </div>
    </div>
  )
}
