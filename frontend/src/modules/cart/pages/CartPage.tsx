import Container from "@/shared/components/container/Container";
import PageTitle from "@/shared/components/page/PageTitle";
import { useTranslation } from "react-i18next";

const CartPage = () => {
  const { t } = useTranslation("common");

  return (
    <Container className="gap-8">
      <PageTitle title={t("nav.cart")} />
    </Container>
  );
};

export default CartPage;
