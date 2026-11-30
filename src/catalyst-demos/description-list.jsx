import { DescriptionList, DescriptionTerm, DescriptionDetails } from '../catalyst/js/description-list'

export default function Example() {
  return (
    <div className="p-8 max-w-md">
      <DescriptionList>
        <DescriptionTerm>Name</DescriptionTerm>
        <DescriptionDetails>Jane Smith</DescriptionDetails>
        <DescriptionTerm>Email</DescriptionTerm>
        <DescriptionDetails>jane@example.com</DescriptionDetails>
        <DescriptionTerm>Role</DescriptionTerm>
        <DescriptionDetails>Administrator</DescriptionDetails>
        <DescriptionTerm>Member since</DescriptionTerm>
        <DescriptionDetails>January 2024</DescriptionDetails>
      </DescriptionList>
    </div>
  )
}
