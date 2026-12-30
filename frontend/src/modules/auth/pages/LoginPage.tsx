import { zodResolver } from "@hookform/resolvers/zod";
import { CreditCard } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Navigate, useNavigate } from "react-router";
import { Button } from "@/shared/components/button/Button";
import { FormInput } from "@/shared/components/form";
import LanguageSelector from "@/shared/components/language-selector/LanguageSelector";
import PageTitle from "@/shared/components/page/PageTitle";
import DemoAccounts from "../components/DemoAccounts";
import { getFieldError } from "@/shared/utils/form.utils";
import { showErrorToast } from "@/shared/utils/toast.utils";
import { useDemoInfo } from "../hooks/useDemoInfo";
import { useRestoreSession } from "../hooks/useRestoreSession";
import {
  loginFormSchema,
  type LoginForm,
  type LoginFormInput,
} from "../schemas/login.schema";
import { useAuthStore } from "../store/auth.store";
import { useCardReader } from "../hooks/useCardReader";
import {
  getCardErrorMessage,
  getLoginErrorMessage,
} from "../utils/loginError.utils";

const LoginPage = () => {
  const { t } = useTranslation("auth");
  const navigate = useNavigate();
  const status = useRestoreSession();
  const login = useAuthStore((state) => state.login);
  const loginWithCard = useAuthStore((state) => state.loginWithCard);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCardSubmitting, setIsCardSubmitting] = useState(false);
  const [cardError, setCardError] = useState<string | null>(null);
  const { data: demo } = useDemoInfo();

  const { isReading } = useCardReader({
    // Not while the session is being restored: a card login could race it.
    enabled: status === "anonymous" && !isSubmitting && !isCardSubmitting,
    onInvalid: () => setCardError(t("login.card.invalid")),
    onRead: async (cardRef) => {
      setCardError(null);
      setIsCardSubmitting(true);
      try {
        await loginWithCard(cardRef);
        navigate("/", { replace: true });
      } catch (error) {
        setCardError(getCardErrorMessage(t, error));
      } finally {
        setIsCardSubmitting(false);
      }
    },
  });

  const {
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<LoginFormInput, unknown, LoginForm>({
    defaultValues: { username: "", password: "" },
    resolver: zodResolver(loginFormSchema),
  });

  if (status === "authenticated") {
    return <Navigate to="/" replace />;
  }

  const onSubmit = async (credentials: LoginForm) => {
    setCardError(null);
    setIsSubmitting(true);
    try {
      await login(credentials);
      navigate("/", { replace: true });
    } catch (error) {
      showErrorToast(getLoginErrorMessage(t, error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid h-screen grid-cols-2">
      <section className="flex flex-col items-center justify-center gap-6 bg-ui-navigation p-8 text-center text-ui-navigation-foreground">
        <CreditCard className="size-32" aria-hidden />
        <h1 className="text-3xl font-semibold">{t("login.card.title")}</h1>
        <p className="max-w-sm">{t("login.card.text")}</p>
        <p role="status" className="min-h-6 animate-pulse">
          {isReading || isCardSubmitting ? t("login.card.reading") : null}
        </p>
        {cardError && !isReading && !isCardSubmitting ? (
          <p role="alert" className="font-semibold">
            {cardError}
          </p>
        ) : null}
      </section>
      <div className="flex min-h-0 flex-col">
        <div className="flex justify-end px-6 py-2">
          <LanguageSelector />
        </div>
        <section
          className={
            demo?.enabled
              ? // Scrolls on short screens without cutting off the top.
                "flex min-h-0 flex-1 flex-col items-center justify-center-safe gap-6 overflow-y-auto p-8"
              : "flex flex-1 items-center justify-center p-8"
          }
        >
          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="flex w-full max-w-sm flex-col gap-8"
          >
            <PageTitle title={t("login.form.title")} />
            <FormInput
              control={control}
              error={getFieldError(t, errors, "username", "login.form.errors")}
              label={t("login.form.fields.username.label")}
              name="username"
              placeholder={t("login.form.fields.username.placeholder")}
              required
            />
            <FormInput
              control={control}
              error={getFieldError(t, errors, "password", "login.form.errors")}
              label={t("login.form.fields.password.label")}
              name="password"
              placeholder={t("login.form.fields.password.placeholder")}
              required
              type="password"
            />
            <Button size="lg" isLoading={isSubmitting}>
              {t("login.form.button")}
            </Button>
          </form>
          {demo?.enabled ? (
            <DemoAccounts
              accounts={demo.accounts}
              disabled={
                status !== "anonymous" || isSubmitting || isCardSubmitting
              }
              onSelect={({ username, password }) =>
                onSubmit({ username, password })
              }
            />
          ) : null}
        </section>
      </div>
    </div>
  );
};

export default LoginPage;
