import { Fieldset, Label, Description, Field, ErrorMessage } from '../catalyst/js/fieldset'
import { Input } from '../catalyst/js/input'
import { Button } from '../catalyst/js/button'

export default function Example() {
  return (
    <div className="p-8 max-w-sm">
      <Fieldset>
        <Label>Contact information</Label>
        <Description>Used for account recovery only.</Description>
        <Field>
          <Label>Full name</Label>
          <Input type="text" placeholder="Jane Smith" />
        </Field>
        <Field>
          <Label>Email</Label>
          <Input type="email" placeholder="jane@example.com" />
          <Description>We'll never share your email.</Description>
        </Field>
        <Field>
          <Label>Invalid field</Label>
          <Input type="text" invalid />
          <ErrorMessage>This field is required.</ErrorMessage>
        </Field>
        <Button type="submit" className="mt-2">Save</Button>
      </Fieldset>
    </div>
  )
}
