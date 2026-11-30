import { Listbox, ListboxLabel, ListboxOption } from '../catalyst/js/listbox'
import { Field, Label } from '../catalyst/js/fieldset'

const countries = [
  { code: 'us', name: 'United States' },
  { code: 'ca', name: 'Canada' },
  { code: 'gb', name: 'United Kingdom' },
  { code: 'au', name: 'Australia' },
]

export default function Example() {
  return (
    <div className="p-8 max-w-sm">
      <Field>
        <Label>Country</Label>
        <Listbox defaultValue="us">
          {countries.map((c) => (
            <ListboxOption key={c.code} value={c.code}>
              <ListboxLabel>{c.name}</ListboxLabel>
            </ListboxOption>
          ))}
        </Listbox>
      </Field>
    </div>
  )
}
