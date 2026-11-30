import { Radio, RadioField, RadioGroup } from '../catalyst/js/radio'
import { Fieldset, Label, Description } from '../catalyst/js/fieldset'

export default function Example() {
  return (
    <div className="p-8 max-w-sm">
      <Fieldset>
        <Label>Plan</Label>
        <RadioGroup defaultValue="startup">
          <RadioField>
            <Radio value="hobby" />
            <Label>Hobby</Label>
            <Description>Free forever</Description>
          </RadioField>
          <RadioField>
            <Radio value="startup" />
            <Label>Startup</Label>
            <Description>$29/month</Description>
          </RadioField>
          <RadioField>
            <Radio value="enterprise" />
            <Label>Enterprise</Label>
            <Description>Custom pricing</Description>
          </RadioField>
        </RadioGroup>
      </Fieldset>
    </div>
  )
}
