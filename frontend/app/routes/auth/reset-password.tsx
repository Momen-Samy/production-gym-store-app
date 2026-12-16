import { useState } from "react";
import { useSearchParams } from "react-router";
import {
  AuthAlertBanner,
  AuthCardHeader,
  AuthLinkButton,
  AuthLinkRow,
  AuthMutedLink,
  AuthPasswordField,
  AuthSubmitButton,
} from "~/components/auth/auth-fields";
import { FieldGroup } from "~/components/ui/field";
import { authClient } from "~/lib/auth-client";
import { storeTitle } from "~/lib/store-info";
import { passwordErrors } from "~/lib/validate-auth";
import { authHref } from "./parts";

export function meta() {
  return [{ title: storeTitle("Reset password") }, { name: "robots", content: "noindex,nofollow" }];
}

type Errors = Partial<Record<"password" | "confirm", string>>;

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [expired, setExpired] = useState(false);

  if (!token || params.get("error") || expired) {
    return (
      <div className="flex flex-col gap-6">
        <AuthCardHeader
          title="Reset Password"
          subtitle="For your security, single-use reset links expire automatically after 15 minutes."
          align="center"
          badge="LINK EXPIRED • 15m"
        />
        <AuthAlertBanner message="This password reset link has expired or has already been used." />
        <AuthLinkButton to={authHref("/forgot-password", params)}>Request New Link</AuthLinkButton>
        <AuthMutedLink to={authHref("/login", params)}>Back to Sign In</AuthMutedLink>
      </div>
    );
  }

  if (done) {
    return (
      <div className="flex flex-col gap-6">
        <AuthCardHeader
          title="Password Updated"
          subtitle="Your password has been saved. Sign in with your new password."
          align="center"
        />
        <AuthLinkButton to={authHref("/login", params)}>Sign In</AuthLinkButton>
      </div>
    );
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirm = String(form.get("confirm") ?? "");
    const next: Errors = passwordErrors(password, confirm);
    setErrors(next);
    if (next.confirm) {
      setBannerError("Reset failed. Passwords do not match.");
      return;
    }
    if (next.password) {
      setBannerError(next.password);
      return;
    }
    if (!token) return;

    setBannerError(null);
    setPending(true);
    try {
      const { error } = await authClient.resetPassword({ newPassword: password, token });
      if (error) setExpired(true);
      else setDone(true);
    } catch {
      setExpired(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <AuthCardHeader
        title="Reset Password"
        subtitle="Enter and confirm your new password below."
        align="center"
      />
      <AuthAlertBanner message={bannerError} />
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <AuthPasswordField
            id="password"
            name="password"
            label="New Password"
            placeholder="••••••••"
            autoComplete="new-password"
            required
            invalid={Boolean(errors.password || errors.confirm)}
            error={errors.password}
          />
          <AuthPasswordField
            id="confirm"
            name="confirm"
            label="Confirm New Password"
            placeholder="••••••••"
            autoComplete="new-password"
            required
            invalid={Boolean(errors.confirm)}
            error={errors.confirm}
          />
          <AuthSubmitButton pending={pending}>Save New Password</AuthSubmitButton>
        </FieldGroup>
      </form>
      <AuthLinkRow
        prompt="Remembered your password?"
        linkText="Sign In"
        to={authHref("/login", params)}
      />
    </div>
  );
}
