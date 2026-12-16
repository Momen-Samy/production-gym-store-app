import { DEFAULT_SETTINGS, type PublicSettings } from "@ox/backend/contracts";
import { useEffect } from "react";
import { Outlet } from "react-router";
import { AuthDrawer } from "~/components/auth/auth-drawer";
import { CartDrawer } from "~/components/cart/cart-drawer";
import { DonationBanner } from "~/components/layout/donation-banner";
import { NavigationProgress } from "~/components/layout/navigation-progress";
import { SiteFooter } from "~/components/layout/site-footer";
import { SiteHeader } from "~/components/layout/site-header";
import { AuthDrawerProvider } from "~/lib/auth-drawer";
import { syncStoreCache } from "~/lib/browser-cache.client";
import { CartProvider } from "~/lib/cart";
import { getSession } from "~/lib/session.server";
import { getCacheVersion, getPublicSettings } from "~/lib/settings.server";
import type { Route } from "./+types/layout";

export async function loader({ request }: Route.LoaderArgs) {
  const [settings, session, cacheVersion] = await Promise.all([
    getPublicSettings(request).catch((): PublicSettings => {
      const { lowStockThreshold: _hidden, ...defaults } = DEFAULT_SETTINGS;
      return defaults;
    }),
    getSession(request),
    getCacheVersion(request),
  ]);
  return {
    settings,
    cacheVersion,
    signedIn: Boolean(session),
    isAdmin: session?.user.role === "admin",
    userName: session?.user.name ?? null,
  };
}

export default function StoreLayout({ loaderData }: Route.ComponentProps) {
  useEffect(() => {
    syncStoreCache(loaderData.cacheVersion, loaderData.isAdmin);
  }, [loaderData.cacheVersion, loaderData.isAdmin]);

  return (
    <AuthDrawerProvider
      signedIn={loaderData.signedIn}
      isAdmin={loaderData.isAdmin}
      userName={loaderData.userName}
    >
      <CartProvider>
        <NavigationProgress />
        <div className="flex min-h-svh flex-col">
          {loaderData.settings.show57357Banner ? <DonationBanner /> : null}
          <SiteHeader />
          <main className="flex-1">
            <Outlet />
          </main>
          <SiteFooter />
        </div>
        {loaderData.isAdmin ? null : <CartDrawer />}
        <AuthDrawer />
      </CartProvider>
    </AuthDrawerProvider>
  );
}
