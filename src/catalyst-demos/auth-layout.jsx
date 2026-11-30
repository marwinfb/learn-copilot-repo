import { Heading } from '../catalyst/js/heading'
import { Text } from '../catalyst/js/text'
import { Button } from '../catalyst/js/button'
import { Input } from '../catalyst/js/input'
import { Field, Label } from '../catalyst/js/fieldset'

export default function Example() {
  return (
    <div className="min-h-64 flex items-center justify-center bg-zinc-50 dark:bg-zinc-900 rounded-xl p-8">
      <div className="w-full max-w-sm space-y-6">
        <Heading>Sign in to your account</Heading>
        <div className="space-y-4">
          <Field>
            <Label>Email</Label>
            <Input type="email" placeholder="you@example.com" />
          </Field>
          <Field>
            <Label>Password</Label>
            <Input type="password" placeholder="••••••••" />
          </Field>
        </div>
        <Button className="w-full" color="indigo">Sign in</Button>
        <Text className="text-center">
          Don't have an account? <a href="#" className="text-blue-500 hover:underline">Sign up</a>
        </Text>
      </div>
    </div>
  )
}
