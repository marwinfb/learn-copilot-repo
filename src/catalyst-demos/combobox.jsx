import { Combobox, ComboboxOption, ComboboxLabel } from '../catalyst/js/combobox'
import { Field, Label } from '../catalyst/js/fieldset'

const people = ['Alice Johnson', 'Bob Smith', 'Carol Williams', 'David Brown', 'Eve Davis']

export default function Example() {
  return (
    <div className="p-8 max-w-sm">
      <Field>
        <Label>Assign to</Label>
        <Combobox defaultValue="Alice Johnson" onChange={() => {}}>
          {people.map((p) => (
            <ComboboxOption key={p} value={p}>
              <ComboboxLabel>{p}</ComboboxLabel>
            </ComboboxOption>
          ))}
        </Combobox>
      </Field>
    </div>
  )
}
