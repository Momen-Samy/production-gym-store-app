import { Outlet, redirect, useLoaderData } from "react-router";
import { AccountNav } from "~/components/account/nav";
import { Container } from "~/components/layout/container";
import { getAccountShell } from "~/lib/account.server";
import { storeTitle } from "~/lib/store-info";
import type { Route } from "./+types/layout";

export function meta(_: Route.MetaArgs) {
  return [{ title: storeTitle("Account") }, { name: "robots", content: "noindex,nofollow" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const shell = await getAccountShell(request);
  if (shell.isAdmin) throw redirect("/admin");
  return shell;
}

export default function AccountLayout() {
  const { isAdmin } = useLoaderData<typeof loader>();
  return (
    <Container className="py-8 md:py-12">
      <h1 className="sr-only">Account</h1>
      <div className="grid gap-8 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-12">
        <AccountNav isAdmin={isAdmin} />
        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </Container>
  );
}
