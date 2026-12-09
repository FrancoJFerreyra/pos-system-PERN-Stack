import { isAxiosError } from "axios";

type TranslateFn = (key: string) => string;

export const getLoginErrorMessage = (
  t: TranslateFn,
  error: unknown,
): string => {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  switch (status) {
    case 401:
      return t("login.toast.error.invalid");
    case 429:
      return t("login.toast.error.tooMany");
    default:
      return t("login.toast.error.default");
  }
};

export const getCardErrorMessage = (t: TranslateFn, error: unknown): string => {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  switch (status) {
    case 401:
      return t("login.card.errors.unknown");
    case 429:
      return t("login.card.errors.tooMany");
    default:
      return t("login.card.errors.default");
  }
};
