import { Link, useNavigate, useRevalidator } from "react-router";
import {
  ForgotPasswordForm,
  LoginForm,
  type LoginSuccess,
  RegisterForm,
} from "~/components/auth/auth-forms";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "~/components/ui/sheet";
import { HERO_URL, LOGO_URL } from "~/lib/assets";
import { useAuthDrawer } from "~/lib/auth-drawer";
import { usePublicSettings } from "~/lib/public-settings";
import { STORE_NAME } from "~/lib/store-info";

export function AuthDrawer() {
  const { open, view, isAdmin, setOpen, setView, closeAuth } = useAuthDrawer();
  const settings = usePublicSettings();
  const heroSrc = settings.heroImages[0] || HERO_URL;
  const logoSrc = settings.logoUrl || LOGO_URL;
  const revalidator = useRevalidator();
  const navigate = useNavigate();

  function handleRegisterSuccess() {
    closeAuth();
    void revalidator.revalidate();
  }

  function handleLoginSuccess({ isAdmin: signedInAsAdmin }: LoginSuccess) {
    closeAuth();
    if (signedInAsAdmin) {
      void navigate("/admin");
      return;
    }
    void revalidator.revalidate();
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent
        side="right"
        className="dark overflow-y-auto border-l border-[#2E2E2E] bg-[#111111] p-0 text-[#F8FAFC] data-[side=right]:w-full data-[side=right]:sm:max-w-[440px]"
      >
        <SheetTitle className="sr-only">Authentication</SheetTitle>
        <SheetDescription className="sr-only">
          Sign in, create an account, or reset your password
        </SheetDescription>
        <div className="relative isolate flex min-h-full flex-col justify-between gap-6 overflow-hidden px-4 py-6 sm:px-6 sm:py-8">
          <img
            src={heroSrc}
            alt=""
            width={1920}
            height={1080}
            className="pointer-events-none absolute inset-0 -z-20 size-full object-cover object-center"
          />
          <div className="pointer-events-none absolute inset-0 -z-10 bg-[#111111]/78" />
          <div className="pointer-events-none absolute inset-0 -z-10 bg-linear-to-b from-[#111111]/70 via-[#111111]/55 to-[#111111]/90" />

          <div className="flex flex-col items-center gap-2 pt-2">
            <Link
              to={isAdmin ? "/?view=store" : "/"}
              onClick={closeAuth}
              className="inline-flex items-center"
            >
              <img src={logoSrc} alt={STORE_NAME} width={200} height={84} className="h-11 w-auto" />
            </Link>
            <span className="font-heading text-xs font-semibold tracking-[0.18em] text-[#F8FAFC] uppercase">
              OX GYM STORE
            </span>
          </div>

          <div className="w-full rounded-2xl border border-[#2E2E2E] bg-[#181818]/92 p-5 shadow-2xl backdrop-blur-md sm:p-6">
            <div key={view} className="animate-in fade-in duration-[120ms]">
              {view === "login" ? (
                <LoginForm
                  onSuccess={handleLoginSuccess}
                  onForgotPassword={() => setView("forgot-password")}
                  onRegister={() => setView("register")}
                />
              ) : null}
              {view === "register" ? (
                <RegisterForm onSuccess={handleRegisterSuccess} onLogin={() => setView("login")} />
              ) : null}
              {view === "forgot-password" ? (
                <ForgotPasswordForm onLogin={() => setView("login")} />
              ) : null}
            </div>
          </div>

          <p className="text-center text-xs text-[#A3A3A3]">
            © 2026 OX Store — All rights reserved.
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
