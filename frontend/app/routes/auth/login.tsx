import { redirect, useNavigate, useSearchParams } from "react-router";
import { LoginForm } from "~/components/auth/auth-forms";
import { getSession } from "~/lib/session.server";
import { storeTitle } from "~/lib/store-info";
import type { Route } from "./+types/login";
import { afterAuthPath, authHref } from "./parts";

export function meta() {
  return [{ title: storeTitle("Sign in") }, { name: "robots", content: "noindex,nofollow" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = await getSession(request);
  if (session?.user.role === "admin") throw redirect("/admin");
  return null;
}

export default function Login() {
  const navigate = useNavigate();
  const [params] = useSearchParams();

  return (
    <LoginForm
      onSuccess={({ isAdmin }) => navigate(afterAuthPath(params, isAdmin))}
      forgotPasswordTo={authHref("/forgot-password", params)}
      registerTo={authHref("/register", params)}
    />
  );
}
