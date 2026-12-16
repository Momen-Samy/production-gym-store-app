import { Menu01Icon, ShoppingBag01Icon, UserIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "react-router";
import { Badge } from "~/components/ui/badge";
import { Button, buttonVariants } from "~/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "~/components/ui/sheet";
import { useAuthDrawer } from "~/lib/auth-drawer";
import { useCart } from "~/lib/cart";
import { usePublicSettings } from "~/lib/public-settings";
import { contactChannels } from "~/lib/store-info";
import { cn } from "~/lib/utils";
import { Container } from "./container";
import { Logo } from "./logo";
import { visibleNavLinks } from "./nav-links";

function useNavLinks() {
  const settings = usePublicSettings();
  return visibleNavLinks(contactChannels(settings).length > 0 || settings.socialLinks.length > 0);
}

function storeHref(to: string, isAdmin: boolean) {
  if (!isAdmin) return to;
  if (to === "/") return "/?view=store";
  if (to.startsWith("/#")) return to.replace(/^\/#/, "/?view=store#");
  return to;
}

export function SiteHeader() {
  const { signedIn, isAdmin, userName, openAuth } = useAuthDrawer();
  const { count: cartCount, setOpen: setCartOpen } = useCart();
  const navLinks = useNavLinks();
  const userInitial = userName?.trim().charAt(0).toUpperCase() ?? "";
  return (
    <header className="dark bg-background sticky top-0 z-40">
      <Container className="flex h-16 items-center justify-center gap-2">
        <MobileMenu isAdmin={isAdmin} />
        <Logo to={storeHref("/", isAdmin)} className="mr-auto md:mr-0" />

        <nav aria-label="Main" className="mx-auto hidden md:block">
          <ul className="flex items-center gap-1">
            {navLinks.map((link) => (
              <li key={link.label}>
                <Button
                  nativeButton={false}
                  render={<Link to={storeHref(link.to, isAdmin)} />}
                  variant="ghost"
                >
                  {link.label}
                </Button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center">
          {signedIn ? (
            <Button
              nativeButton={false}
              render={
                <Link
                  to={isAdmin ? "/admin" : "/account"}
                  aria-label={isAdmin ? "Admin" : "Account"}
                />
              }
              variant="ghost"
              size="icon"
            >
              {userInitial ? (
                <span className="bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-full text-xs font-semibold uppercase">
                  {userInitial}
                </span>
              ) : (
                <HugeiconsIcon icon={UserIcon} />
              )}
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Sign in"
              onClick={() => openAuth("login")}
            >
              <HugeiconsIcon icon={UserIcon} />
            </Button>
          )}
          {isAdmin ? null : (
            <Button
              variant="ghost"
              size="icon"
              className="relative"
              aria-label={cartCount > 0 ? `Cart, ${cartCount} items` : "Cart"}
              onClick={() => setCartOpen(true)}
            >
              <HugeiconsIcon icon={ShoppingBag01Icon} />
              {cartCount > 0 && (
                <Badge className="absolute -top-1 -right-1 h-5 min-w-5 px-1 tabular-nums">
                  {cartCount}
                </Badge>
              )}
            </Button>
          )}
        </div>
      </Container>
    </header>
  );
}

function MobileMenu({ isAdmin }: { isAdmin: boolean }) {
  const navLinks = useNavLinks();
  return (
    <Sheet>
      <SheetTrigger
        render={<Button variant="ghost" size="icon" className="md:hidden" aria-label="Menu" />}
      >
        <HugeiconsIcon icon={Menu01Icon} />
      </SheetTrigger>
      <SheetContent side="left" className="dark">
        <SheetHeader>
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <Logo to={storeHref("/", isAdmin)} className="self-start" />
        </SheetHeader>
        <nav aria-label="Main" className="px-4">
          <ul className="flex flex-col gap-1">
            {navLinks.map((link) => (
              <li key={link.label}>
                <SheetCloseLink to={storeHref(link.to, isAdmin)}>{link.label}</SheetCloseLink>
              </li>
            ))}
          </ul>
        </nav>
      </SheetContent>
    </Sheet>
  );
}

function SheetCloseLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <SheetClose
      nativeButton={false}
      render={
        <Link
          to={to}
          className={cn(buttonVariants({ variant: "ghost" }), "w-full justify-start")}
        />
      }
    >
      {children}
    </SheetClose>
  );
}
