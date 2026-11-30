import { Checkbox, CheckboxField, CheckboxGroup } from '../catalyst/js/checkbox'
import { Fieldset, Label, Description } from '../catalyst/js/fieldset'

export default function Example() {
  return (
    <div className="p-8 max-w-sm space-y-6">
      <Fieldset>
        <Label>Notifications</Label>
        <CheckboxGroup>
          <CheckboxField>
            <Checkbox defaultChecked name="email" />
            <Label>Email notifications</Label>
          </CheckboxField>
          <CheckboxField>
            <Checkbox name="sms" />
            <Label>SMS alerts</Label>
            <Description>Message rates may apply</Description>
          </CheckboxField>
          <CheckboxField>
            <Checkbox name="push" />
            <Label>Push notifications</Label>
          </CheckboxField>
        </CheckboxGroup>
      </Fieldset>
    </div>
  )
}
