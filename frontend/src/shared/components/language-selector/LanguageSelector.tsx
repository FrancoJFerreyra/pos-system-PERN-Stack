import { useTranslation } from "react-i18next";
import Select from "@/shared/components/select/Select";
import { LANGUAGES } from "@/shared/lib/languages";

/** Changes the language of the app; i18next remembers it on this device. */
const LanguageSelector = () => {
  const { t, i18n } = useTranslation("common");
  return (
    <div className="w-36">
      <Select
        ariaLabel={t("language")}
        options={LANGUAGES}
        value={i18n.language}
        onChange={(language) => void i18n.changeLanguage(language)}
      />
    </div>
  );
};

export default LanguageSelector;
