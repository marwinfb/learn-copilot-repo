import { Heading } from '../catalyst/js/heading'
import { Text } from '../catalyst/js/text'

// Layout components require a full page — show a simplified preview
export default function Example() {
  return (
    <div className="p-8 max-w-lg">
      <Heading>Stacked Layout</Heading>
      <Text className="mt-2">
        The <strong>StackedLayout</strong> places a top <code>Navbar</code> above the main content area.
        Ideal for applications that prefer horizontal top navigation over a sidebar.
      </Text>
      <div className="mt-4 rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
        <div className="bg-zinc-900 px-4 py-2 flex items-center gap-4 text-xs text-zinc-300">
          <span className="font-semibold">Acme</span>
          <span className="text-zinc-500">|</span>
          <span className="text-white">Dashboard</span>
          <span className="text-zinc-500">Events</span>
          <span className="text-zinc-500">Orders</span>
        </div>
        <div className="p-4 text-xs text-zinc-400">Main content area</div>
      </div>
    </div>
  )
}
