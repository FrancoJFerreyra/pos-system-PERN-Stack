import { useSearchParams } from "react-router";

export const PAGE_PARAM = "page";

/** Anything that is not a page number means the first page. */
const parsePage = (value: string | null) => {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
};

/**
 * The page of a list, which lives in the URL (`?page=2`) so that it can be
 * linked to and survives a reload. The first page leaves the param out.
 */
export const usePageParam = () => {
  const [searchParams] = useSearchParams();

  /** Where a page is, for a `Link`; the other params stay as they are. */
  const toPage = (page: number) => {
    const next = new URLSearchParams(searchParams);
    if (page > 1) next.set(PAGE_PARAM, String(page));
    else next.delete(PAGE_PARAM);
    const search = next.toString();
    return { search: search && `?${search}` };
  };

  return { page: parsePage(searchParams.get(PAGE_PARAM)), toPage };
};
