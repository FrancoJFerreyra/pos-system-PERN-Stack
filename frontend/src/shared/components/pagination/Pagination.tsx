import { Pagination as ArkPagination } from "@ark-ui/react/pagination";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, Navigate } from "react-router";
import { usePageParam } from "@/shared/hooks/usePageParam";
import type { ListMeta } from "@/shared/types/api";
import { pagination } from "./Pagination.variants";

type Props = {
  /** Of the page on screen, as the list answered it. */
  meta: ListMeta;
  /** Keeps page changes out of the history, so going back leaves the screen. */
  replace?: boolean;
};

const styles = pagination();

/** Links to the pages of a list; the current one is `?page=` in the URL. */
const Pagination = ({ meta, replace = false }: Props) => {
  const { t } = useTranslation("common");
  const { page, toPage } = usePageParam();

  // While another page loads, `meta` still describes the previous one.
  const isLoaded = meta.page === page;
  if (isLoaded && meta.pageCount > 0 && page > meta.pageCount) {
    return <Navigate to={toPage(meta.pageCount)} replace />;
  }

  if (meta.pageCount <= 1) return null;

  const previousIcon = <ChevronLeft className="size-4" aria-hidden />;
  const nextIcon = <ChevronRight className="size-4" aria-hidden />;

  return (
    <ArkPagination.Root
      className={styles.root()}
      type="link"
      count={meta.total}
      pageSize={meta.pageSize}
      page={page}
      translations={{
        rootLabel: t("pagination.label"),
        prevTriggerLabel: t("pagination.previous"),
        nextTriggerLabel: t("pagination.next"),
        itemLabel: ({ page }) => t("pagination.page", { page }),
      }}
    >
      {page > 1 ? (
        <ArkPagination.PrevTrigger className={styles.item()} asChild>
          <Link to={toPage(page - 1)} replace={replace}>
            {previousIcon}
          </Link>
        </ArkPagination.PrevTrigger>
      ) : (
        <ArkPagination.PrevTrigger className={styles.item()} disabled>
          {previousIcon}
        </ArkPagination.PrevTrigger>
      )}
      <ArkPagination.Context>
        {({ pages }) =>
          pages.map((item, index) =>
            item.type === "page" ? (
              <ArkPagination.Item
                key={item.value}
                className={styles.item()}
                {...item}
                asChild
              >
                <Link to={toPage(item.value)} replace={replace}>
                  {item.value}
                </Link>
              </ArkPagination.Item>
            ) : (
              <ArkPagination.Ellipsis
                key={`ellipsis-${index}`}
                className={styles.ellipsis()}
                index={index}
              >
                &#8230;
              </ArkPagination.Ellipsis>
            ),
          )
        }
      </ArkPagination.Context>
      {page < meta.pageCount ? (
        <ArkPagination.NextTrigger className={styles.item()} asChild>
          <Link to={toPage(page + 1)} replace={replace}>
            {nextIcon}
          </Link>
        </ArkPagination.NextTrigger>
      ) : (
        <ArkPagination.NextTrigger className={styles.item()} disabled>
          {nextIcon}
        </ArkPagination.NextTrigger>
      )}
    </ArkPagination.Root>
  );
};

export default Pagination;
