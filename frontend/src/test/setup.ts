import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { afterEach } from "vitest";
import auth from "../../public/locales/en/auth.json";
import cart from "../../public/locales/en/cart.json";
import cash from "../../public/locales/en/cash.json";
import common from "../../public/locales/en/common.json";
import dashboard from "../../public/locales/en/dashboard.json";
import products from "../../public/locales/en/products.json";
import sales from "../../public/locales/en/sales.json";

// The real English strings, loaded up front instead of over HTTP.
await i18n.use(initReactI18next).init({
  lng: "en",
  defaultNS: "common",
  resources: { en: { auth, cart, cash, common, dashboard, products, sales } },
  interpolation: { escapeValue: false },
});

// jsdom has no layout, so it lacks these; Ark UI popovers call both.
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
Element.prototype.scrollTo = () => {};
// SweetAlert2 asks it for the color scheme of the system.
window.matchMedia = (query) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => false,
});

afterEach(cleanup);
