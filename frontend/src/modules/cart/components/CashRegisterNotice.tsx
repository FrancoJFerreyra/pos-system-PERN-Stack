import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import Text from "@/shared/components/text/Text";

type Props = {
  loadFailed: boolean;
};

const CashRegisterNotice = ({ loadFailed }: Props) => {
  const { t } = useTranslation("cart");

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
      <Link to="/cash-register" className="underline">
        {t("register.open")}
      </Link>
    </Text>
  );
};

export default CashRegisterNotice;
