import type { TFunction } from "i18next";
import Swal from "sweetalert2";
import { formatToCurrency } from "@/shared/utils/currency.utils";
import type { CartChanges } from "../utils/cart-changes";

const buildSection = (title: string, lines: string[]) => {
  const section = document.createElement("div");
  const heading = document.createElement("p");
  heading.textContent = title;
  heading.style.fontWeight = "600";
  const list = document.createElement("ul");
  for (const line of lines) {
    const item = document.createElement("li");
    // Product names are typed by users, so they go in as text, never as HTML.
    item.textContent = line;
    list.append(item);
  }
  section.append(heading, list);
  return section;
};

/**
 * Tells the employee what changed before the cart is updated, so they can pass
 * it on to the customer. Resolves once the alert is dismissed.
 */
export const showCartChangesAlert = async (
  t: TFunction<"cart">,
  { priceChanges, unavailable }: CartChanges,
) => {
  const content = document.createElement("div");
  content.style.textAlign = "left";

  if (priceChanges.length > 0) {
    content.append(
      buildSection(
        t("refresh.priceChanged"),
        priceChanges.map(
          ({ name, previousPrice, currentPrice }) =>
            `${name}: ${formatToCurrency(previousPrice)} → ${formatToCurrency(currentPrice)}`,
        ),
      ),
    );
  }
  if (unavailable.length > 0) {
    content.append(
      buildSection(
        t("refresh.unavailable"),
        unavailable.map(({ name }) => name),
      ),
    );
  }

  await Swal.fire({
    icon: "warning",
    title: t("refresh.title"),
    html: content,
    confirmButtonText: t("refresh.confirm"),
    allowOutsideClick: false,
  });
};
