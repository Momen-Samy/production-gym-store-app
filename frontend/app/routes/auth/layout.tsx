import { memo } from "react";
import { Link, Outlet, useLocation } from "react-router";
import { HERO_URL, LOGO_URL } from "~/lib/assets";
import { getSession } from "~/lib/session.server";
import { STORE_NAME } from "~/lib/store-info";
import type { Route } from "./+types/layout";

export async function loader({ request }: Route.LoaderArgs) {
  const session = await getSession(request);
  return { isAdmin: session?.user.role === "admin" };
}

function AuthHeaderInner({ isAdmin }: { isAdmin: boolean }) {
  return (
    <header className="flex flex-col items-center gap-3">
      <Link to={isAdmin ? "/?view=store" : "/"} className="inline-flex items-center">
        <img src={LOGO_URL} alt={STORE_NAME} width={200} height={84} className="h-14 w-auto" />
      </Link>
      <span className="font-heading text-sm font-semibold tracking-[0.18em] text-[#F8FAFC] uppercase">
        OX GYM STORE
      </span>
    </header>
  );
}

const AuthHeader = memo(AuthHeaderInner);

function AuthFooterInner() {
  return (
    <footer className="text-center text-xs text-[#A3A3A3]">
      © 2026 OX Store — All rights reserved.
    </footer>
  );
}

const AuthFooter = memo(AuthFooterInner);

export default function AuthLayout({ loaderData }: Route.ComponentProps) {
  const { pathname } = useLocation();
  return (
    <div className="dark relative isolate flex min-h-svh flex-col items-center justify-center overflow-hidden bg-[#111111] px-4 py-10 text-[#F8FAFC] sm:px-6">
      <img
        src={HERO_URL}
        alt=""
        width={1920}
        height={1080}
        fetchPriority="high"
        className="pointer-events-none absolute inset-0 -z-20 size-full object-cover object-center"
      />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[#111111]/72" />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-linear-to-b from-[#111111]/65 via-[#111111]/45 to-[#111111]/85" />
      <div className="flex w-full max-w-[440px] flex-col items-center gap-6">
        <AuthHeader isAdmin={loaderData.isAdmin} />
        <main className="w-full rounded-2xl border border-[#2E2E2E] bg-[#181818]/92 p-7 shadow-2xl backdrop-blur-md sm:p-8">
          <div key={pathname} className="animate-in fade-in duration-[120ms]">
            <Outlet />
          </div>
        </main>
        <AuthFooter />
      </div>
    </div>
  );
}
