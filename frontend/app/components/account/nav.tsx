import {
  Location01Icon,
  Logout01Icon,
  Package01Icon,
  SecurityCheckIcon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link, NavLink } from "react-router";
import { Button, buttonVariants } from "~/components/ui/button";
import { useSignOut } from "~/lib/auth-client";
import { cn } from "~/lib/utils";

const links = [
  { to: "/account", label: "Profile", icon: UserIcon, end: true },
  { to: "/account/orders", label: "Orders", icon: Package01Icon, end: false },
  { to: "/account/addresses", label: "Addresses", icon: Location01Icon, end: false },
];

export function AccountNav({ isAdmin }: { isAdmin: boolean }) {
  const { signOut, pending } = useSignOut();
  return (
    <nav aria-label="Account" className="flex flex-wrap gap-2 lg:flex-col lg:items-stretch">
      {links.map(({ to, label, icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            cn(buttonVariants({ variant: isActive ? "default" : "ghost" }), "lg:justify-start")
          }
        >
          <HugeiconsIcon icon={icon} strokeWidth={1.5} data-icon="inline-start" aria-hidden />
          {label}
        </NavLink>
      ))}
      {isAdmin ? (
        <Button
          nativeButton={false}
          render={<Link to="/admin" />}
          variant="ghost"
          className="lg:justify-start"
        >
          <HugeiconsIcon
            icon={SecurityCheckIcon}
            strokeWidth={1.5}
            data-icon="inline-start"
            aria-hidden
          />
          Admin
        </Button>
      ) : null}
      <Button
        type="button"
        variant="ghost"
        onClick={() => signOut()}
        disabled={pending}
        className="lg:justify-start"
      >
        <HugeiconsIcon icon={Logout01Icon} strokeWidth={1.5} data-icon="inline-start" aria-hidden />
        Sign out
      </Button>
    </nav>
  );
}
