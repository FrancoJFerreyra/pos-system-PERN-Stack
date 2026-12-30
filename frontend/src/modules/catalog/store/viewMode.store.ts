import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { VIEW_MODE_STORAGE_KEY } from "@/shared/lib/storage";

export type ViewMode = "grid" | "table";
export type CatalogList = "products" | "categories";

type ViewModeState = {
  /** By user and list: the employees of a register share its browser. */
  modes: Record<string, ViewMode>;
  setMode: (key: string, mode: ViewMode) => void;
};

export const useViewModeStore = create<ViewModeState>()(
  persist(
    (set) => ({
      modes: {},
      setMode: (key, mode) =>
        set(({ modes }) => ({ modes: { ...modes, [key]: mode } })),
    }),
    { name: VIEW_MODE_STORAGE_KEY, version: 1 },
  ),
);

/** How the signed-in user sees a list, remembered on this device. */
export const useViewMode = (list: CatalogList) => {
  const userId = useAuthStore((state) => state.user?.id);
  const key = `${userId}:${list}`;
  const mode = useViewModeStore(({ modes }) => modes[key] ?? "grid");
  const setMode = useViewModeStore((state) => state.setMode);

  return { mode, setMode: (next: ViewMode) => setMode(key, next) };
};
