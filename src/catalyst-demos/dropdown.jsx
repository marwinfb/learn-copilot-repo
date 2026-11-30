import { Dropdown, DropdownButton, DropdownItem, DropdownMenu, DropdownDivider } from '../catalyst/js/dropdown'
import { Button } from '../catalyst/js/button'

export default function Example() {
  return (
    <div className="p-8">
      <Dropdown>
        <DropdownButton as={Button}>Options</DropdownButton>
        <DropdownMenu>
          <DropdownItem>Edit profile</DropdownItem>
          <DropdownItem>Preferences</DropdownItem>
          <DropdownDivider />
          <DropdownItem>Sign out</DropdownItem>
        </DropdownMenu>
      </Dropdown>
    </div>
  )
}
