import Container from "@/shared/components/container/Container";
import { useProducts } from "../hooks/useProducts";
import type { Product } from "../types/product";
import { useConfirmDelete } from "@/shared/hooks/useConfirmDelete";
import ProductCard from "../components/ProductCard";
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
import Text from "@/shared/components/text/Text";
import { formatToCurrency } from "@/shared/utils/currency.utils";
import { Plus } from "lucide-react";
import type { ApiError } from "@/shared/types/api";
import { useCan } from "@/modules/auth/hooks/useCan";
import { VIEW_PERMISSIONS } from "@/modules/auth/viewPermissions";
import { getProductErrorMessage } from "../utils/productError.utils";

const ProductsPage = () => {
  const { t } = useTranslation(["products", "common"]);
  const navigate = useNavigate();
  const { search } = useLocation();
  const confirmDelete = useConfirmDelete();
  const canManage = useCan("products:manage");
  const canOpenForm = useCan(...VIEW_PERMISSIONS.productForm);
  const { usePage, useRemove } = useProducts({
    params: {
      populate: "category",
    },
    onRemoveSuccess: () => {
      showSuccessToast(t("form.toast.success.remove"));
    },
    onError: (error: ApiError) => {
      showErrorToast(getProductErrorMessage(t, error));
    },
  });

  const { page } = usePageParam();
  const { data, isPlaceholderData } = usePage(page);
  const { mode, setMode } = useViewMode("products");
  const { mutate: removeProduct } = useRemove();
  const onRemoveProduct = async ({ id, name }: Product) => {
    if (await confirmDelete(t("remove.warning", { name }))) removeProduct(id);
  };

  const onEditProduct = (id: number) => {
    navigate(`update/${id}`, { state: { listSearch: search } });
  };

  const columns: TableColumn<Product>[] = [
    {
      key: "name",
      header: t("form.fields.name.label"),
      cell: ({ name, description }) => (
        <>
          <p className="font-semibold">{name}</p>
          <Text as="p" variant="muted" className="line-clamp-2">
            {description}
          </Text>
        </>
      ),
    },
    { key: "sku", header: t("form.fields.sku.label"), cell: ({ sku }) => sku },
    {
      key: "category",
      header: t("form.fields.category.label"),
      cell: ({ category }) => category?.name,
    },
    {
      key: "price",
      header: t("form.fields.price.label"),
      align: "end",
      cell: ({ price }) => formatToCurrency(price),
    },
    {
      key: "taxRate",
      header: t("form.fields.taxRate.label"),
      align: "end",
      cell: ({ taxRate }) => `${taxRate}%`,
    },
  ];
  if (canManage || canOpenForm) {
    columns.push({
      key: "actions",
      header: t("common:table.actions"),
      align: "end",
      cell: (product) => (
        <RowActions
          editLabel={t("page.button.update")}
          removeLabel={t("page.button.delete")}
          onEdit={canOpenForm ? () => onEditProduct(product.id) : undefined}
          onRemove={canManage ? () => onRemoveProduct(product) : undefined}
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
          {canOpenForm && (
            <Button
              startIcon={<Plus className="size-4" />}
              onClick={() => navigate("/products/create")}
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
          renderCard={(product) => (
            <ProductCard
              canManage={canManage}
              canEdit={canOpenForm}
              product={product}
              onRemoveProduct={onRemoveProduct}
              onEditProduct={onEditProduct}
            />
          )}
        />
      )}
    </Container>
  );
};

export default ProductsPage;
