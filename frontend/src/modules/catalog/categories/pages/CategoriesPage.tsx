import Container from "@/shared/components/container/Container";
import { useCategories } from "../hooks/useCategories";
import type { Category } from "../types/category";
import { useConfirmDelete } from "@/shared/hooks/useConfirmDelete";
import CategoryCard from "../components/CategoryCard";
import { showErrorToast, showSuccessToast } from "@/shared/utils/toast.utils";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import PageTitle from "@/shared/components/page/PageTitle";
import { Button } from "@/shared/components/button/Button";
import LoadMoreButton from "@/shared/components/button/LoadMoreButton";
import { Plus } from "lucide-react";
import type { ApiError } from "@/shared/types/api";
import { useCan } from "@/modules/auth/hooks/useCan";
import { getCategoryErrorMessage } from "../utils/categoryError.utils";

const CategoriesPage = () => {
  const { t } = useTranslation("categories");
  const navigate = useNavigate();
  const confirmDelete = useConfirmDelete();
  const canManage = useCan("categories:manage");
  const { useInfiniteList, useRemove } = useCategories({
    onRemoveSuccess: () => {
      showSuccessToast(t("form.toast.success.remove"));
    },
    onError: (error: ApiError) => {
      showErrorToast(getCategoryErrorMessage(t, error));
    },
  });

  const { items, hasNextPage, isFetching, fetchNextPage } = useInfiniteList();
  const { mutate: removeCategory } = useRemove();

  const onRemoveCategory = async ({ id, name }: Category) => {
    if (await confirmDelete(t("remove.warning", { name }))) removeCategory(id);
  };

  const onEditCategory = (id: number) => {
    navigate(`update/${id}`);
  };

  return (
    <Container className="gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle title={t("page.title")} />
        {canManage && (
          <Button
            startIcon={<Plus className="size-4" />}
            onClick={() => navigate("/categories/create")}
          >
            {t("page.button.create")}
          </Button>
        )}
      </div>
      <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
        {items?.map((category) => (
          <li key={category.id}>
            <CategoryCard
              canManage={canManage}
              category={category}
              onRemoveCategory={onRemoveCategory}
              onEditCategory={onEditCategory}
            />
          </li>
        ))}
      </ul>
      <LoadMoreButton
        hasNextPage={hasNextPage}
        isFetching={isFetching}
        onClick={() => void fetchNextPage()}
      />
    </Container>
  );
};

export default CategoriesPage;
