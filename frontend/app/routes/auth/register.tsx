import { useNavigate, useSearchParams } from "react-router";
import { RegisterForm } from "~/components/auth/auth-forms";
import { storeTitle } from "~/lib/store-info";
import { afterAuthPath, authHref } from "./parts";

export function meta() {
  return [{ title: storeTitle("Create account") }, { name: "robots", content: "noindex,nofollow" }];
}

export default function Register() {
  const navigate = useNavigate();
  const [params] = useSearchParams();

  return (
    <RegisterForm
      onSuccess={() => navigate(afterAuthPath(params))}
      loginTo={authHref("/login", params)}
    />
  );
}
