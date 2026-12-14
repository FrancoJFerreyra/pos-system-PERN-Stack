import { createBrowserRouter } from "react-router";
import Dashboard from "./modules/dashboard/pages/Dashboard";
import ProductsPage from "./modules/catalog/products/pages/ProductsPage";
import ProductItemPage from "./modules/catalog/products/pages/ProductItemPage";
import CategoriesPage from "./modules/catalog/categories/pages/CategoriesPage";
import CategoryItemPage from "./modules/catalog/categories/pages/CategoryItemPage";
import LoginPage from "./modules/auth/pages/LoginPage";
import RequireAdmin from "./modules/auth/components/RequireAdmin";
import UsersPage from "./modules/users/pages/UsersPage";
import UserItemPage from "./modules/users/pages/UserItemPage";
import PermissionsPage from "./modules/permissions/pages/PermissionsPage";
import RequireAuth from "./modules/auth/components/RequireAuth";
import RequirePermission from "./modules/auth/components/RequirePermission";
import { VIEW_PERMISSIONS } from "./modules/auth/viewPermissions";
import MainLayout from "./shared/components/layout/MainLayout";
import CartPage from "./modules/cart/pages/CartPage";
import CashRegisterPage from "./modules/cash-register/pages/CashRegisterPage";
import SalesPage from "./modules/sales/pages/SalesPage";
import CashHistoryPage from "./modules/sales/pages/CashHistoryPage";
import CashSessionDetailPage from "./modules/sales/pages/CashSessionDetailPage";

const router = createBrowserRouter([
  {
    path: "/login",
    element: <LoginPage />,
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <MainLayout />,
        children: [
          {
            path: "/",
            element: <Dashboard />,
          },
          {
            element: <RequireAdmin />,
            children: [
              {
                path: "permissions",
                element: <PermissionsPage />,
              },
              {
                path: "users",
                element: <UsersPage />,
              },
              {
                path: "users/create",
                element: <UserItemPage />,
              },
              {
                path: "users/update/:id",
                element: <UserItemPage />,
              },
            ],
          },
          {
            element: <RequirePermission permissions={VIEW_PERMISSIONS.cart} />,
            children: [
              {
                path: "cart",
                element: <CartPage />,
              },
            ],
          },
          {
            element: (
              <RequirePermission permissions={VIEW_PERMISSIONS.cashRegister} />
            ),
            children: [
              {
                path: "cash-register",
                element: <CashRegisterPage />,
              },
            ],
          },
          {
            element: <RequirePermission permissions={VIEW_PERMISSIONS.sales} />,
            children: [
              {
                path: "sales",
                element: <SalesPage />,
              },
            ],
          },
          {
            element: (
              <RequirePermission permissions={VIEW_PERMISSIONS.cashHistory} />
            ),
            children: [
              {
                path: "sales/cash-history",
                element: <CashHistoryPage />,
              },
              {
                path: "sales/cash-history/:id",
                element: <CashSessionDetailPage />,
              },
            ],
          },
          {
            element: (
              <RequirePermission permissions={VIEW_PERMISSIONS.products} />
            ),
            children: [
              {
                path: "products",
                element: <ProductsPage />,
              },
            ],
          },
          {
            element: (
              <RequirePermission permissions={VIEW_PERMISSIONS.productForm} />
            ),
            children: [
              {
                path: "products/create",
                element: <ProductItemPage />,
              },
              {
                path: "products/update/:id",
                element: <ProductItemPage />,
              },
            ],
          },
          {
            element: (
              <RequirePermission permissions={VIEW_PERMISSIONS.categories} />
            ),
            children: [
              {
                path: "categories",
                element: <CategoriesPage />,
              },
            ],
          },
          {
            element: (
              <RequirePermission permissions={VIEW_PERMISSIONS.categoryForm} />
            ),
            children: [
              {
                path: "categories/create",
                element: <CategoryItemPage />,
              },
              {
                path: "categories/update/:id",
                element: <CategoryItemPage />,
              },
            ],
          },
        ],
      },
    ],
  },
]);

export default router;
