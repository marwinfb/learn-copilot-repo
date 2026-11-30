import { Link } from '../catalyst/js/link'
import { Text } from '../catalyst/js/text'

export default function Example() {
  return (
    <div className="p-8 max-w-sm space-y-4">
      <Text>
        Visit our <Link href="#">documentation</Link> to get started.
      </Text>
      <Text>
        Read the <Link href="#">privacy policy</Link> and <Link href="#">terms of service</Link>.
      </Text>
    </div>
  )
}
