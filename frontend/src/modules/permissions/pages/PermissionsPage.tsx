import { useTranslation } from "react-i18next";
import Container from "@/shared/components/container/Container";
import PageTitle from "@/shared/components/page/PageTitle";
import Text from "@/shared/components/text/Text";
import RolePermissionsCard from "../components/RolePermissionsCard";
import { usePermissions } from "../hooks/usePermissions";

const PermissionsPage = () => {
  const { t } = useTranslation("permissions");
  const { useSingleton } = usePermissions();
  const { data: matrix, isError } = useSingleton();

  return (
    <Container className="gap-8">
      <PageTitle title={t("page.title")} />
      <Text as="p" variant="body">
        {t("page.notice")}
      </Text>
      {isError && (
        <Text as="p" variant="body">
          {t("page.loadError")}
        </Text>
      )}
      {matrix && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <RolePermissionsCard role="CASHIER" saved={matrix.CASHIER} />
          <RolePermissionsCard role="MANAGER" saved={matrix.MANAGER} />
          <RolePermissionsCard role="ADMIN" saved={matrix.ADMIN} readOnly />
        </div>
      )}
    </Container>
  );
};

export default PermissionsPage;
