import Container from "@/shared/components/container/Container";
import { useCategories } from "../hooks/useCategories";
import type { Category } from "../types/category";
import { useConfirmDelete } from "@/shared/hooks/useConfirmDelete";
import CategoryCard from "../components/CategoryCard";
import CatalogItems from "../../components/CatalogItems";
import RowActions from "../../components/RowActions";
import ViewModeToggle from "../../components/ViewModeToggle";
import { useViewMode } from "../../store/viewMode.store";
import { showErrorToast, showSuccessToast } from "@/shared/utils/toast.utils";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router";
import PageTitle from "@/shared/components/page/PageTitle";
import { Button } from "@/shared/components/button/Button";
import type { TableColumn } from "@/shared/components/table/Table";
import { usePageParam } from "@/shared/hooks/usePageParam";
import { Plus } from "lucide-react";
import type { ApiError } from "@/shared/types/api";
import { useCan } from "@/modules/auth/hooks/useCan";
import { getCategoryErrorMessage } from "../utils/categoryError.utils";

const CategoriesPage = () => {
  const { t } = useTranslation(["categories", "common"]);
  const navigate = useNavigate();
  const { search } = useLocation();
  const confirmDelete = useConfirmDelete();
  const canManage = useCan("categories:manage");
  const { usePage, useRemove } = useCategories({
    onRemoveSuccess: () => {
      showSuccessToast(t("form.toast.success.remove"));
    },
    onError: (error: ApiError) => {
      showErrorToast(getCategoryErrorMessage(t, error));
    },
  });

  const { page } = usePageParam();
  const { data, isPlaceholderData } = usePage(page);
  const { mode, setMode } = useViewMode("categories");
  const { mutate: removeCategory } = useRemove();

  const onRemoveCategory = async ({ id, name }: Category) => {
    if (await confirmDelete(t("remove.warning", { name }))) removeCategory(id);
  };

  const onEditCategory = (id: number) => {
    navigate(`update/${id}`, { state: { listSearch: search } });
  };

  const columns: TableColumn<Category>[] = [
    {
      key: "name",
      header: t("form.fields.name.label"),
      cell: ({ name }) => name,
    },
  ];
  if (canManage) {
    columns.push({
      key: "actions",
      header: t("common:table.actions"),
      align: "end",
      cell: (category) => (
        <RowActions
          editLabel={t("page.button.update")}
          removeLabel={t("page.button.delete")}
          onEdit={() => onEditCategory(category.id)}
          onRemove={() => onRemoveCategory(category)}
        />
      ),
    });
  }

  return (
    <Container className="gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle title={t("page.title")} />
        <div className="flex items-center gap-4">
          <ViewModeToggle mode={mode} onChange={setMode} />
          {canManage && (
            <Button
              startIcon={<Plus className="size-4" />}
              onClick={() => navigate("/categories/create")}
            >
              {t("page.button.create")}
            </Button>
          )}
        </div>
      </div>
      {data && (
        <CatalogItems
          caption={t("page.title")}
          mode={mode}
          page={data}
          isBusy={isPlaceholderData}
          columns={columns}
          renderCard={(category) => (
            <CategoryCard
              canManage={canManage}
              category={category}
              onRemoveCategory={onRemoveCategory}
              onEditCategory={onEditCategory}
            />
          )}
        />
      )}
    </Container>
  );
};

export default CategoriesPage;
