import { Input } from '../catalyst/js/input'
import { Field, Label } from '../catalyst/js/fieldset'

export default function Example() {
  return (
    <div className="p-8 max-w-sm space-y-4">
      <Field>
        <Label>Default input</Label>
        <Input type="text" placeholder="Enter text…" />
      </Field>
      <Field>
        <Label>Email</Label>
        <Input type="email" placeholder="you@example.com" />
      </Field>
      <Field>
        <Label>Password</Label>
        <Input type="password" placeholder="••••••••" />
      </Field>
      <Field>
        <Label>Disabled</Label>
        <Input type="text" placeholder="Disabled" disabled />
      </Field>
      <Field>
        <Label>Invalid</Label>
        <Input type="text" value="bad input" invalid readOnly />
      </Field>
    </div>
  )
}
