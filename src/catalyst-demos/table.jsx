import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../catalyst/js/table'

const people = [
  { name: 'Alice', role: 'Designer', email: 'alice@example.com', status: 'Active' },
  { name: 'Bob', role: 'Engineer', email: 'bob@example.com', status: 'Active' },
  { name: 'Carol', role: 'Manager', email: 'carol@example.com', status: 'On leave' },
]

export default function Example() {
  return (
    <div className="p-8">
      <Table>
        <TableHead>
          <TableRow>
            <TableHeader>Name</TableHeader>
            <TableHeader>Role</TableHeader>
            <TableHeader>Email</TableHeader>
            <TableHeader>Status</TableHeader>
          </TableRow>
        </TableHead>
        <TableBody>
          {people.map((p) => (
            <TableRow key={p.email}>
              <TableCell className="font-medium">{p.name}</TableCell>
              <TableCell>{p.role}</TableCell>
              <TableCell>{p.email}</TableCell>
              <TableCell>{p.status}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
