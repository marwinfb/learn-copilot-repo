import { Dialog, DialogActions, DialogBody, DialogDescription, DialogTitle } from '../catalyst/js/dialog'
import { Button } from '../catalyst/js/button'
import { useState } from 'react'

export default function Example() {
  const [open, setOpen] = useState(false)
  return (
    <div className="p-8">
      <Button onClick={() => setOpen(true)}>Open Dialog</Button>
      <Dialog open={open} onClose={() => setOpen(false)}>
        <DialogTitle>Deactivate account</DialogTitle>
        <DialogDescription>Are you sure you want to deactivate your account? All data will be permanently removed.</DialogDescription>
        <DialogBody>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">This action is irreversible.</p>
        </DialogBody>
        <DialogActions>
          <Button plain onClick={() => setOpen(false)}>Cancel</Button>
          <Button color="red" onClick={() => setOpen(false)}>Deactivate</Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}
