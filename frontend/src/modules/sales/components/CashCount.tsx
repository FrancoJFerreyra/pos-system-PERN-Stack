import { useTranslation } from "react-i18next";
import type { CashSession } from "@/modules/cash-register/types/cash-session";
import { differenceKey } from "@/modules/cash-register/utils/difference.utils";
import AmountRow from "@/shared/components/amount/AmountRow";
import { formatDateTime } from "@/shared/utils/date.utils";
import { actorName } from "@/shared/utils/actor.utils";

/** The drawer of one session; the result only exists once it is closed. */
const CashCount = ({ session }: { session: CashSession }) => {
  const { t, i18n } = useTranslation(["sales", "cash"]);
  const { closedAt, countedCash, expectedCash, difference } = session;

  const event = (instant: string, actor: CashSession["openedBy"]) =>
    `${formatDateTime(instant, i18n.language)} · ${actorName(actor) ?? t("noUser")}`;

  const rows = [
    {
      label: t("cashHistory.statusLabel"),
      value: t(`cashHistory.status.${session.status}`),
    },
    {
      label: t("cashHistory.openedBy"),
      value: event(session.openedAt, session.openedBy),
    },
    ...(closedAt
      ? [
          {
            label: t("cashHistory.closedBy"),
            value: event(closedAt, session.closedBy),
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-4">
      {rows.map(({ label, value }) => (
        <div key={label} className="flex justify-between gap-4">
          <span>{label}</span>
          <span className="text-right">{value}</span>
        </div>
      ))}
      <AmountRow
        label={t("cash:session.openingFloat")}
        amount={session.openingFloat}
      />
      {countedCash !== null && expectedCash !== null && difference !== null ? (
        <>
          <AmountRow label={t("cash:summary.expected")} amount={expectedCash} />
          <AmountRow label={t("cash:summary.counted")} amount={countedCash} />
          <AmountRow
            label={t(`cash:${differenceKey(difference)}`)}
            amount={Math.abs(difference)}
            emphasized
          />
        </>
      ) : (
        <p>{t("cashHistory.countPending")}</p>
      )}
    </div>
  );
};

export default CashCount;
