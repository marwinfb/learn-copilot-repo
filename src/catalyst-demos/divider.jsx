import { Divider } from '../catalyst/js/divider'
import { Text } from '../catalyst/js/text'

export default function Example() {
  return (
    <div className="p-8 max-w-md space-y-6">
      <div>
        <Text>Content above</Text>
        <Divider className="my-4" />
        <Text>Content below</Text>
      </div>
      <div>
        <Text>Soft divider</Text>
        <Divider soft className="my-4" />
        <Text>Softer appearance</Text>
      </div>
    </div>
  )
}
