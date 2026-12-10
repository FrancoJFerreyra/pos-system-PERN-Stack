import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { useCan } from "@/modules/auth/hooks/useCan";
import Text from "@/shared/components/text/Text";

type Props = {
  loadFailed: boolean;
};

const CashRegisterNotice = ({ loadFailed }: Props) => {
  const { t } = useTranslation("cart");
  const canOpenRegister = useCan("cash:view", "cash:manage");

  if (loadFailed) {
    return (
      <Text as="p" variant="body">
        {t("register.loadError")}
      </Text>
    );
  }

  return (
    <Text as="p" variant="body">
      {t("register.closed")}{" "}
      {canOpenRegister && (
        <Link to="/cash-register" className="underline">
          {t("register.open")}
        </Link>
      )}
    </Text>
  );
};

export default CashRegisterNotice;
