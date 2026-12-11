import type { AsyncSelectOption } from "@/shared/components/form/FormAsyncSelect";
import { apiClient } from "@/shared/lib/apiClient";
import type { ListMeta } from "@/shared/types/api";
import type { Category } from "../types/category";

const PAGE_SIZE = 100;

/** The select offers every category, so it follows the pages to the last. */
export const loadCategoryOptions = async (
  filterText: string,
  signal?: AbortSignal,
): Promise<AsyncSelectOption[]> => {
  const options: AsyncSelectOption[] = [];
  let page = 1;
  let pageCount: number;

  do {
    const { data } = await apiClient.get<{ data: Category[]; meta: ListMeta }>(
      "/api/categories",
      {
        params: {
          ...(filterText && { name: filterText }),
          page,
          pageSize: PAGE_SIZE,
        },
        signal,
      },
    );
    options.push(
      ...data.data.map((category) => ({
        label: category.name,
        value: String(category.id),
      })),
    );
    pageCount = data.meta.pageCount;
    page += 1;
  } while (page <= pageCount);

  return options;
};
