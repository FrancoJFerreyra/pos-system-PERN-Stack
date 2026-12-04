import Text from "@/shared/components/text/Text";
import { formatToCurrency } from "@/shared/utils/currency.utils";

type Props = {
  amount: number;
  emphasized?: boolean;
  label: string;
};

const AmountRow = ({ amount, emphasized = false, label }: Props) => {
  const variant = emphasized ? "heading5" : "body";

  return (
    <div className="flex justify-between">
      <Text as="span" variant={variant}>
        {label}
      </Text>
      <Text as="span" variant={variant}>
        {formatToCurrency(amount)}
      </Text>
    </div>
  );
};

export default AmountRow;
