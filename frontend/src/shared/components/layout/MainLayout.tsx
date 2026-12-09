import { NavLink, Outlet } from "react-router";
import { Button } from "@/shared/components/button/Button";
import { useTranslation } from "react-i18next";
import { useCartStore, selectItemCount } from "@/modules/cart/store/cart.store";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Tags,
  LogOut,
  Settings,
  Banknote,
} from "lucide-react";

const MainLayout = () => {
  const { t } = useTranslation("common");
  const cartCount = useCartStore(selectItemCount);
  const logout = useAuthStore((state) => state.logout);

  return (
    <div className="flex h-screen">
      <aside className="w-64 bg-ui-navigation text-ui-navigation-foreground flex flex-col justify-between p-4">
        <nav className="flex flex-col gap-2">
          <NavLink to="/">
            <Button
              variant="navigation"
              color="primary"
              size="md"
              fullWidth
              className="justify-start"
              startIcon={<LayoutDashboard className="size-5" />}
            >
              {t("nav.dashboard")}
            </Button>
          </NavLink>
          <NavLink to="/cash-register">
            <Button
              variant="navigation"
              color="primary"
              size="md"
              fullWidth
              className="justify-start"
              startIcon={<Banknote className="size-5" />}
            >
              {t("nav.cashRegister")}
            </Button>
          </NavLink>
          <div className="flex flex-col gap-1">
            <NavLink to="/cart">
              <Button
                variant="navigation"
                color="primary"
                size="md"
                fullWidth
                className="justify-start"
                startIcon={<ShoppingCart className="size-5" />}
              >
                {t("nav.cart")}
                {cartCount > 0 && (
                  <span className="ml-auto rounded-full bg-ui-primary px-2 text-xs text-ui-primary-foreground">
                    {cartCount}
                  </span>
                )}
              </Button>
            </NavLink>
            <div className="flex flex-col gap-1">
              <div className="text-sm px-3 py-2 flex items-center gap-2 w-full bg-ui-navigation-foreground/10 rounded-2xl">
                <Settings className="size-4" />
                {t("nav.settings")}
              </div>
              <NavLink to="/products">
                <Button
                  variant="navigation"
                  color="primary"
                  size="sm"
                  fullWidth
                  className="justify-start"
                  startIcon={<Package className="size-4" />}
                >
                  {t("nav.products")}
                </Button>
              </NavLink>
              <NavLink to="/categories">
                <Button
                  variant="navigation"
                  color="primary"
                  size="sm"
                  fullWidth
                  className="justify-start"
                  startIcon={<Tags className="size-4" />}
                >
                  {t("nav.categories")}
                </Button>
              </NavLink>
            </div>
          </div>
        </nav>
        <Button
          variant="navigation"
          color="primary"
          size="md"
          fullWidth
          className="justify-start"
          startIcon={<LogOut className="size-5" />}
          onClick={() => void logout()}
        >
          {t("nav.logout")}
        </Button>
      </aside>
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
};

export default MainLayout;
