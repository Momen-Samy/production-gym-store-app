import { ArrowUpRight01Icon, Logout01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { AdminShell } from "@ox/backend/contracts";
import { Link, useLocation } from "react-router";
import { Logo } from "~/components/layout/logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "~/components/ui/sidebar";
import { useSignOut } from "~/lib/auth-client";
import { adminNav } from "./nav";

export function AppSidebar({ shell }: { shell: AdminShell }) {
  const { signOut, pending } = useSignOut("/login");
  const { setOpenMobile } = useSidebar();
  const close = () => setOpenMobile(false);
  const { pathname } = useLocation();
  const active = (to: string) => (to === "/admin" ? pathname === to : pathname.startsWith(to));

  return (
    <Sidebar className="dark">
      <div className="dark bg-sidebar text-sidebar-foreground flex h-full min-h-0 flex-col">
        <SidebarHeader className="items-center p-6">
          <Logo to="/?view=store" onClick={close} />
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu aria-label="Admin">
                {adminNav.map(({ to, label, icon, count }) => {
                  const n = count ? shell.counts[count] : 0;
                  return (
                    <SidebarMenuItem key={to}>
                      <SidebarMenuButton
                        render={<Link to={to} onClick={close} />}
                        isActive={active(to)}
                        className="data-active:bg-sidebar-primary data-active:text-sidebar-primary-foreground"
                      >
                        <HugeiconsIcon icon={icon} strokeWidth={1.5} aria-hidden />
                        <span>{label}</span>
                      </SidebarMenuButton>
                      {n > 0 ? <SidebarMenuBadge>{n}</SidebarMenuBadge> : null}
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton render={<Link to="/?view=store" onClick={close} />}>
                <HugeiconsIcon icon={ArrowUpRight01Icon} strokeWidth={1.5} aria-hidden />
                <span>View store</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton
                type="button"
                onClick={() => {
                  void signOut(close);
                }}
                disabled={pending}
              >
                <HugeiconsIcon icon={Logout01Icon} strokeWidth={1.5} aria-hidden />
                <span>Sign out</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
          <div className="min-w-0 px-2 pt-1">
            <p className="truncate font-semibold">{shell.admin.name}</p>
            <p className="text-muted-foreground truncate">{shell.admin.email}</p>
          </div>
        </SidebarFooter>
      </div>
    </Sidebar>
  );
}
