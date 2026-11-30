import { Heading, Subheading } from '../catalyst/js/heading'
import { Divider } from '../catalyst/js/divider'

export default function Example() {
  return (
    <div className="p-8 max-w-lg space-y-4">
      <Heading level={1}>Heading 1</Heading>
      <Heading level={2}>Heading 2</Heading>
      <Heading level={3}>Heading 3</Heading>
      <Divider />
      <Subheading level={2}>Subheading 2</Subheading>
      <Subheading level={3}>Subheading 3</Subheading>
    </div>
  )
}
