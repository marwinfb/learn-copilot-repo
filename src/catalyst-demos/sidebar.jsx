import {
  Sidebar,
  SidebarBody,
  SidebarFooter,
  SidebarHeader,
  SidebarItem,
  SidebarLabel,
  SidebarSection,
  SidebarSpacer,
} from '../catalyst/js/sidebar'
import { Avatar } from '../catalyst/js/avatar'

export default function Example() {
  return (
    <div className="h-96 w-64 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700">
      <Sidebar>
        <SidebarHeader>
          <SidebarItem>
            <Avatar src="https://i.pravatar.cc/32?img=1" className="size-5" />
            <SidebarLabel>Acme Inc.</SidebarLabel>
          </SidebarItem>
        </SidebarHeader>
        <SidebarBody>
          <SidebarSection>
            <SidebarItem href="#" current>Dashboard</SidebarItem>
            <SidebarItem href="#">Events</SidebarItem>
            <SidebarItem href="#">Orders</SidebarItem>
            <SidebarItem href="#">Broadcasts</SidebarItem>
          </SidebarSection>
          <SidebarSpacer />
          <SidebarSection>
            <SidebarItem href="#">Support</SidebarItem>
            <SidebarItem href="#">Settings</SidebarItem>
          </SidebarSection>
        </SidebarBody>
        <SidebarFooter>
          <SidebarItem>
            <Avatar src="https://i.pravatar.cc/32?img=5" className="size-5" />
            <SidebarLabel>Jane Smith</SidebarLabel>
          </SidebarItem>
        </SidebarFooter>
      </Sidebar>
    </div>
  )
}
