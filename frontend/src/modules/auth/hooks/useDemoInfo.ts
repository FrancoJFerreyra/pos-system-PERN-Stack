import { useResource } from "@/shared/hooks/useResource";
import type { DemoInfo } from "../types/demo.types";

/**
 * Whether this is the public demo. No error callback on purpose: without an
 * answer the login page simply stays as it is.
 */
export const useDemoInfo = () => useResource<DemoInfo>("demo").useSingleton();
