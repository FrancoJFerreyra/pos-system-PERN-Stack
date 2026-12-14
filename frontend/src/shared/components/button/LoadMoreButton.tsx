import { useTranslation } from "react-i18next";
import { Button } from "./Button";

type Props = {
  hasNextPage: boolean;
  isFetching: boolean;
  onClick: () => void;
};

/** Ends a list that loads by pages; there is nothing to show on the last one. */
const LoadMoreButton = ({ hasNextPage, isFetching, onClick }: Props) => {
  const { t } = useTranslation("common");

  if (!hasNextPage) return null;

  return (
    <div className="flex justify-center">
      <Button variant="outlined" isLoading={isFetching} onClick={onClick}>
        {t("pagination.loadMore")}
      </Button>
    </div>
  );
};

export default LoadMoreButton;
