import { createBrowserRouter } from "react-router";
import Dashboard from "./modules/dashboard/pages/Dashboard";
import ProductsPage from "./modules/catalog/products/pages/ProductsPage";
import ProductItemPage from "./modules/catalog/products/pages/ProductItemPage";
import CategoriesPage from "./modules/catalog/categories/pages/CategoriesPage";
import CategoryItemPage from "./modules/catalog/categories/pages/CategoryItemPage";
import LoginPage from "./modules/auth/pages/LoginPage";
import RequireAuth from "./modules/auth/components/RequireAuth";
import MainLayout from "./shared/components/layout/MainLayout";
import CartPage from "./modules/cart/pages/CartPage";
import CashRegisterPage from "./modules/cash-register/pages/CashRegisterPage";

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
            path: "cart",
            element: <CartPage />,
          },
          {
            path: "cash-register",
            element: <CashRegisterPage />,
          },
          {
            path: "products",
            element: <ProductsPage />,
          },
          {
            path: "products/create",
            element: <ProductItemPage />,
          },
          {
            path: "products/update/:id",
            element: <ProductItemPage />,
          },
          {
            path: "categories",
            element: <CategoriesPage />,
          },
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
]);

export default router;
