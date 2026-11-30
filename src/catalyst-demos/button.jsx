import { Button } from '../catalyst/js/button'

export default function Example() {
  return (
    <div className="flex flex-wrap gap-4 p-8">
      <Button>Default</Button>
      <Button color="blue">Blue</Button>
      <Button color="red">Red</Button>
      <Button color="green">Green</Button>
      <Button color="indigo">Indigo</Button>
      <Button outline>Outline</Button>
      <Button plain>Plain</Button>
      <Button disabled>Disabled</Button>
    </div>
  )
}
