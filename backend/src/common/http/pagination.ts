export type PaginationQuery = {
  page: number;
  pageSize: number;
};

export type PaginationMeta = PaginationQuery & {
  pageCount: number;
  total: number;
};

/** One page of rows plus how many rows match in all, as a repository returns it. */
export type Page<T> = {
  items: T[];
  total: number;
};

export type Paginated<T> = {
  data: T[];
  meta: PaginationMeta;
};

export const toSkipTake = ({ page, pageSize }: PaginationQuery) => ({
  skip: (page - 1) * pageSize,
  take: pageSize,
});

export const buildPaginationMeta = (
  { page, pageSize }: PaginationQuery,
  total: number,
): PaginationMeta => ({
  page,
  pageSize,
  pageCount: Math.ceil(total / pageSize),
  total,
});

/** The `{ data, meta }` envelope every list answers with. */
export const paginate = <T>(
  query: PaginationQuery,
  { items, total }: Page<T>,
): Paginated<T> => ({
  data: items,
  meta: buildPaginationMeta(query, total),
});
