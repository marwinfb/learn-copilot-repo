import { Pagination, PaginationGap, PaginationList, PaginationNext, PaginationPage, PaginationPrevious } from '../catalyst/js/pagination'

export default function Example() {
  return (
    <div className="p-8">
      <Pagination>
        <PaginationPrevious href="#" />
        <PaginationList>
          <PaginationPage href="#">1</PaginationPage>
          <PaginationPage href="#">2</PaginationPage>
          <PaginationPage href="#" current>3</PaginationPage>
          <PaginationGap />
          <PaginationPage href="#">8</PaginationPage>
          <PaginationPage href="#">9</PaginationPage>
        </PaginationList>
        <PaginationNext href="#" />
      </Pagination>
    </div>
  )
}
