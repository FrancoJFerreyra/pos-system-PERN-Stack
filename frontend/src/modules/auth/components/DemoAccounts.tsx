import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/button/Button";
import type { DemoAccount } from "../types/demo.types";
import { demoAccounts } from "./DemoAccounts.variants";

type Props = {
  accounts: DemoAccount[];
  /** While any login is under way. */
  disabled: boolean;
  onSelect: (account: DemoAccount) => void;
};

const DemoAccounts = ({ accounts, disabled, onSelect }: Props) => {
  const { t } = useTranslation("auth");
  const titleId = useId();
  const styles = demoAccounts();

  return (
    <section aria-labelledby={titleId} className={styles.root()}>
      <h2 id={titleId} className={styles.title()}>
        {t("login.demo.title")}
      </h2>
      <p>{t("login.demo.description")}</p>
      {accounts.map((account) => (
        <Button
          key={account.username}
          type="button"
          variant="outlined"
          size="sm"
          className={styles.account()}
          disabled={disabled}
          onClick={() => onSelect(account)}
        >
          <span>
            {t("login.demo.signInAs", {
              role: t(`login.demo.roles.${account.role}`),
            })}
          </span>
          <span className={styles.credentials()}>
            {t("login.demo.credentials", account)}
          </span>
        </Button>
      ))}
      <p className={styles.note()}>{t("login.demo.testCard")}</p>
    </section>
  );
};

export default DemoAccounts;
