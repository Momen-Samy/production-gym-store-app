import { createContext, useCallback, useContext, useMemo, useState } from "react";

export type AuthDrawerView = "login" | "register" | "forgot-password";

type AuthDrawerContextValue = {
  signedIn: boolean;
  isAdmin: boolean;
  userName: string | null;
  open: boolean;
  view: AuthDrawerView;
  setOpen: (open: boolean) => void;
  setView: (view: AuthDrawerView) => void;
  openAuth: (view?: AuthDrawerView) => void;
  closeAuth: () => void;
};

const AuthDrawerContext = createContext<AuthDrawerContextValue | null>(null);

export function AuthDrawerProvider({
  signedIn,
  isAdmin = false,
  userName = null,
  children,
}: {
  signedIn: boolean;
  isAdmin?: boolean;
  userName?: string | null;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<AuthDrawerView>("login");

  const openAuth = useCallback((nextView: AuthDrawerView = "login") => {
    setView(nextView);
    setOpen(true);
  }, []);

  const closeAuth = useCallback(() => {
    setOpen(false);
  }, []);

  const value = useMemo(
    () => ({
      signedIn,
      isAdmin,
      userName,
      open,
      view,
      setOpen,
      setView,
      openAuth,
      closeAuth,
    }),
    [signedIn, isAdmin, userName, open, view, openAuth, closeAuth],
  );

  return <AuthDrawerContext.Provider value={value}>{children}</AuthDrawerContext.Provider>;
}

export function useAuthDrawer(): AuthDrawerContextValue {
  const value = useContext(AuthDrawerContext);
  if (!value) {
    throw new Error("useAuthDrawer must be used inside <AuthDrawerProvider>");
  }
  return value;
}
