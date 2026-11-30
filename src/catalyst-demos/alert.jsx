import { Alert } from '../catalyst/js/alert'
import { Button } from '../catalyst/js/button'
import { Text } from '../catalyst/js/text'
import { useState } from 'react'

export default function Example() {
  const [open, setOpen] = useState(false)
  return (
    <div className="p-8 space-y-4">
      <Button onClick={() => setOpen(true)}>Open Alert Dialog</Button>
      <Alert open={open} onClose={() => setOpen(false)}>
        <p className="text-base/8 font-semibold text-zinc-950 dark:text-white sm:text-sm/6">Are you sure?</p>
        <Text className="mt-2">This action cannot be undone.</Text>
        <div className="mt-4 flex gap-3 sm:justify-end">
          <Button plain onClick={() => setOpen(false)}>Cancel</Button>
          <Button color="red" onClick={() => setOpen(false)}>Delete</Button>
        </div>
      </Alert>
    </div>
  )
}
