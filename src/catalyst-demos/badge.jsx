import { Badge } from '../catalyst/js/badge'

export default function Example() {
  return (
    <div className="flex flex-wrap gap-4 p-8">
      <Badge>Default</Badge>
      <Badge color="blue">Blue</Badge>
      <Badge color="red">Red</Badge>
      <Badge color="green">Green</Badge>
      <Badge color="yellow">Yellow</Badge>
      <Badge color="purple">Purple</Badge>
      <Badge color="pink">Pink</Badge>
      <Badge color="orange">Orange</Badge>
    </div>
  )
}
