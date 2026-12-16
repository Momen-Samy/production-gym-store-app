import { useSearchParams } from "react-router";
import { ForgotPasswordForm } from "~/components/auth/auth-forms";
import { storeTitle } from "~/lib/store-info";
import { authHref } from "./parts";

export function meta() {
  return [{ title: storeTitle("Reset password") }, { name: "robots", content: "noindex,nofollow" }];
}

export default function ForgotPassword() {
  const [params] = useSearchParams();

  return <ForgotPasswordForm loginTo={authHref("/login", params)} />;
}
