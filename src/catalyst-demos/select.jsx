import { Select } from '../catalyst/js/select'
import { Field, Label } from '../catalyst/js/fieldset'

export default function Example() {
  return (
    <div className="p-8 max-w-sm space-y-4">
      <Field>
        <Label>Country</Label>
        <Select name="country">
          <option>United States</option>
          <option>Canada</option>
          <option>Mexico</option>
          <option>United Kingdom</option>
        </Select>
      </Field>
      <Field>
        <Label>Disabled</Label>
        <Select disabled>
          <option>Option 1</option>
        </Select>
      </Field>
    </div>
  )
}
