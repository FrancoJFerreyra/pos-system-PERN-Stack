import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { loader } from "./Loader.variants";

type Props = {
  className?: string;
};

/** Centered in the space it is given: size it with `className`. */
const Loader = ({ className }: Props) => {
  const { t } = useTranslation("common");
  return (
    <div role="status" className={loader({ className })}>
      <Loader2 className="size-5 animate-spin" />
      {t("loading")}
    </div>
  );
};

export default Loader;
