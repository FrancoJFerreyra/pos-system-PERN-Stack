import type { ApiError } from "@/shared/types/api";

type TranslateFn = (key: string) => string;

export const getUserErrorMessage = (
  t: TranslateFn,
  error: ApiError,
): string => {
  switch (error.httpStatus) {
    case 400:
      return t("toast.error.badRequest");
    case 403:
      return t("toast.error.forbidden");
    case 404:
      return t("toast.error.notFound");
    case 409:
      // A taken value and the last admin rule share the status.
      return error.name === "UniqueConstraintError"
        ? t("toast.error.duplicate")
        : t("toast.error.conflict");
    default:
      return t("toast.error.default");
  }
};
