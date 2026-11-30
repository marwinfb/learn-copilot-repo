import { Switch, SwitchField, SwitchGroup } from '../catalyst/js/switch'
import { Label, Description } from '../catalyst/js/fieldset'

export default function Example() {
  return (
    <div className="p-8 max-w-sm">
      <SwitchGroup>
        <SwitchField>
          <Switch defaultChecked />
          <Label>Email notifications</Label>
        </SwitchField>
        <SwitchField>
          <Switch />
          <Label>Push notifications</Label>
          <Description>Receive alerts on your device</Description>
        </SwitchField>
        <SwitchField>
          <Switch disabled />
          <Label>Disabled option</Label>
        </SwitchField>
      </SwitchGroup>
    </div>
  )
}
