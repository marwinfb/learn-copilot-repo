import { Navbar, NavbarItem, NavbarSection, NavbarSpacer, NavbarLabel, NavbarDivider } from '../catalyst/js/navbar'
import { Avatar } from '../catalyst/js/avatar'

export default function Example() {
  return (
    <Navbar>
      <NavbarItem href="#" current>
        <Avatar src="https://i.pravatar.cc/32?img=1" className="size-5" />
        <NavbarLabel>Acme Inc.</NavbarLabel>
      </NavbarItem>
      <NavbarDivider />
      <NavbarSection>
        <NavbarItem href="#" current>Dashboard</NavbarItem>
        <NavbarItem href="#">Events</NavbarItem>
        <NavbarItem href="#">Orders</NavbarItem>
        <NavbarItem href="#">Settings</NavbarItem>
      </NavbarSection>
      <NavbarSpacer />
      <NavbarSection>
        <NavbarItem href="#">
          <Avatar src="https://i.pravatar.cc/32?img=5" className="size-6" />
        </NavbarItem>
      </NavbarSection>
    </Navbar>
  )
}
