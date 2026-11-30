import { Textarea } from '../catalyst/js/textarea'
import { Field, Label } from '../catalyst/js/fieldset'

export default function Example() {
  return (
    <div className="p-8 max-w-sm space-y-4">
      <Field>
        <Label>Message</Label>
        <Textarea placeholder="Write your message…" rows={4} />
      </Field>
      <Field>
        <Label>Resizable</Label>
        <Textarea placeholder="Resizable textarea…" rows={3} />
      </Field>
    </div>
  )
}
