import type { PublicSettings } from "@ox/backend/contracts";
import { useRouteLoaderData } from "react-router";
import type { loader } from "~/routes/store/layout";

export function usePublicSettings(): PublicSettings {
  const data = useRouteLoaderData<typeof loader>("routes/store/layout");
  if (!data) throw new Error("usePublicSettings must be used inside the store layout");
  return data.settings;
}
