import { useEffect, useRef } from "react";
import { Outlet, useFetchers, useNavigation } from "react-router";
import { AppSidebar } from "~/components/admin/app-sidebar";
import { Logo } from "~/components/layout/logo";
import { NavigationProgress } from "~/components/layout/navigation-progress";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "~/components/ui/sidebar";
import { getAdminShell } from "~/lib/admin.server";
import { notifyAdminCacheBust } from "~/lib/browser-cache.client";
import { adminTitle } from "~/lib/store-info";
import type { Route } from "./+types/layout";

export function meta(_: Route.MetaArgs) {
  return [{ title: adminTitle("Dashboard") }, { name: "robots", content: "noindex,nofollow" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  return getAdminShell(request);
}

export default function AdminLayout({ loaderData: shell }: Route.ComponentProps) {
  const navigation = useNavigation();
  const fetchers = useFetchers();
  const hadMutation = useRef(false);

  const navMutating =
    navigation.state !== "idle" &&
    Boolean(navigation.formMethod) &&
    navigation.formMethod !== "GET";
  const fetcherMutating = fetchers.some(
    (f) => f.state !== "idle" && Boolean(f.formMethod) && f.formMethod !== "GET",
  );
  const mutating = navMutating || fetcherMutating;

  useEffect(() => {
    const wasMutating = hadMutation.current;
    hadMutation.current = mutating;
    if (!mutating && wasMutating) {
      notifyAdminCacheBust();
    }
  }, [mutating]);

  return (
    <SidebarProvider>
      <NavigationProgress />
      <AppSidebar shell={shell} />
      <SidebarInset className="bg-muted min-w-0">
        <header className="dark bg-background text-foreground sticky top-0 z-30 flex h-16 items-center justify-between px-4 sm:px-6 lg:hidden">
          <Logo to="/?view=store" />
          <SidebarTrigger />
        </header>
        <main className="px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
          <div className="mx-auto w-full max-w-6xl">
            <Outlet />
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
