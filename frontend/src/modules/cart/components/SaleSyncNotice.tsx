import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/button/Button";
import Text from "@/shared/components/text/Text";
import { useSaleSync } from "../hooks/useSaleSync";

/** Tells about sales charged offline that the server does not have yet. */
const SaleSyncNotice = () => {
  const { t } = useTranslation("cart");
  const { pending, rejected, fromOthers, isSyncing, sync } = useSaleSync();

  const messages = [
    ...(pending > 0 ? [t("sync.pending", { count: pending })] : []),
    ...(rejected > 0 ? [t("sync.rejected", { count: rejected })] : []),
    ...(fromOthers > 0 ? [t("sync.others", { count: fromOthers })] : []),
  ];

  if (messages.length === 0) return null;

  return (
    <div
      role="status"
      className="flex items-center justify-between gap-4 bg-ui-navigation px-6 py-2 text-ui-navigation-foreground"
    >
      <div>
        {messages.map((message) => (
          <Text key={message} as="p" variant="body">
            {message}
          </Text>
        ))}
      </div>
      {pending > 0 && (
        <Button size="sm" isLoading={isSyncing} onClick={sync}>
          {isSyncing ? t("sync.sending") : t("sync.send")}
        </Button>
      )}
    </div>
  );
};

export default SaleSyncNotice;
