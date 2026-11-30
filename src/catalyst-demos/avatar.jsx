import { Avatar, AvatarButton } from '../catalyst/js/avatar'

export default function Example() {
  return (
    <div className="flex flex-wrap items-center gap-6 p-8">
      <Avatar src="https://i.pravatar.cc/128?img=1" alt="Alice" />
      <Avatar src="https://i.pravatar.cc/128?img=2" alt="Bob" />
      <Avatar initials="JD" className="bg-zinc-800 text-white" />
      <Avatar initials="AB" className="bg-blue-500 text-white" />
      <Avatar src="https://i.pravatar.cc/128?img=5" square alt="Square" />
      <Avatar initials="MK" square className="bg-purple-500 text-white" />
    </div>
  )
}
