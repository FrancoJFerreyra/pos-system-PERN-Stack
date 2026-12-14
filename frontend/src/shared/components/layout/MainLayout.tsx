import { NavLink, Outlet } from "react-router";
import { Button } from "@/shared/components/button/Button";
import { useTranslation } from "react-i18next";
import { useCartStore, selectItemCount } from "@/modules/cart/store/cart.store";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { useCan } from "@/modules/auth/hooks/useCan";
import { VIEW_PERMISSIONS } from "@/modules/auth/viewPermissions";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Tags,
  LogOut,
  Settings,
  Banknote,
  Users,
  ShieldCheck,
  Receipt,
  History,
} from "lucide-react";

const MainLayout = () => {
  const { t } = useTranslation("common");
  const cartCount = useCartStore(selectItemCount);
  const logout = useAuthStore((state) => state.logout);
  const isAdmin = useAuthStore((state) => state.user?.role === "ADMIN");
  const canSell = useCan(...VIEW_PERMISSIONS.cart);
  const canViewCash = useCan(...VIEW_PERMISSIONS.cashRegister);
  const canViewSales = useCan(...VIEW_PERMISSIONS.sales);
  const canViewCashHistory = useCan(...VIEW_PERMISSIONS.cashHistory);
  const canViewProducts = useCan(...VIEW_PERMISSIONS.products);
  const canViewCategories = useCan(...VIEW_PERMISSIONS.categories);

  return (
    <div className="flex h-screen">
      <aside className="w-64 bg-ui-navigation text-ui-navigation-foreground flex flex-col justify-between p-4">
        <nav>
          <div className="flex flex-col gap-2">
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
            {canViewCash && (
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
            )}
            {canSell && (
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
            )}
            {canViewSales && (
              <NavLink to="/sales">
                <Button
                  variant="navigation"
                  color="primary"
                  size="md"
                  fullWidth
                  className="justify-start"
                  startIcon={<Receipt className="size-5" />}
                >
                  {t("nav.sales")}
                </Button>
              </NavLink>
            )}
            {canViewCashHistory && (
              <NavLink to="/sales/cash-history">
                <Button
                  variant="navigation"
                  color="primary"
                  size="md"
                  fullWidth
                  className="justify-start"
                  startIcon={<History className="size-5" />}
                >
                  {t("nav.cashHistory")}
                </Button>
              </NavLink>
            )}
          </div>
          {(canViewProducts || canViewCategories || isAdmin) && (
            <div className="-mx-4 px-7 py-3 my-4 text-sm flex items-center gap-2 bg-ui-navigation-foreground/30">
              <Settings className="size-4" />
              <span className="font-bold">{t("nav.settings")}</span>
            </div>
          )}
          <div className="flex flex-col gap-1">
            {canViewProducts && (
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
            )}
            {canViewCategories && (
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
            )}
            {isAdmin && (
              <NavLink to="/users">
                <Button
                  variant="navigation"
                  color="primary"
                  size="sm"
                  fullWidth
                  className="justify-start"
                  startIcon={<Users className="size-4" />}
                >
                  {t("nav.users")}
                </Button>
              </NavLink>
            )}
            {isAdmin && (
              <NavLink to="/permissions">
                <Button
                  variant="navigation"
                  color="primary"
                  size="sm"
                  fullWidth
                  className="justify-start"
                  startIcon={<ShieldCheck className="size-4" />}
                >
                  {t("nav.permissions")}
                </Button>
              </NavLink>
            )}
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
