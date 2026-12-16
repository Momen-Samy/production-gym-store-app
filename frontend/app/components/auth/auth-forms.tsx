import { Mail01Icon, SmartPhone01Icon, UserIcon } from "@hugeicons/core-free-icons";
import { MIN_PASSWORD_LENGTH } from "@ox/backend/contracts";
import { useState } from "react";
import { Link } from "react-router";
import {
  AuthAlertBanner,
  AuthCardHeader,
  AuthInputField,
  AuthLinkRow,
  AuthMutedLink,
  AuthPasswordField,
  AuthSubmitButton,
} from "~/components/auth/auth-fields";
import { FieldGroup } from "~/components/ui/field";
import { authClient } from "~/lib/auth-client";
import { isEmail, PASSWORD_LENGTH_MESSAGE, passwordErrors } from "~/lib/validate-auth";

const LOGIN_GENERIC_ERROR = "Invalid email or password. Please try again.";
const LOGIN_RATE_LIMITED_ERROR = "Too many attempts. Wait a few seconds and try again.";
const REGISTER_GENERIC_ERROR = "Could not create your account. Try again.";

export type LoginSuccess = { isAdmin: boolean };

type LoginFormProps = {
  onSuccess: (result: LoginSuccess) => void | Promise<void>;
  forgotPasswordTo?: string;
  onForgotPassword?: () => void;
  registerTo?: string;
  onRegister?: () => void;
};

export function LoginForm({
  onSuccess,
  forgotPasswordTo,
  onForgotPassword,
  registerTo,
  onRegister,
}: LoginFormProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setPending(true);
    setError(null);
    try {
      const { data, error: signInError } = await authClient.signIn.email({
        email: String(form.get("email") ?? "").trim(),
        password: String(form.get("password") ?? ""),
      });
      if (signInError) {
        setError(signInError.status === 429 ? LOGIN_RATE_LIMITED_ERROR : LOGIN_GENERIC_ERROR);
        return;
      }
      const signedInUser = (data as { user?: { role?: string | null } } | null)?.user;
      let isAdmin = signedInUser?.role === "admin";
      if (signedInUser?.role === undefined) {
        const session = await authClient.getSession().catch(() => null);
        isAdmin = session?.data?.user.role === "admin";
      }
      await onSuccess({ isAdmin });
    } catch {
      setError(LOGIN_GENERIC_ERROR);
    } finally {
      setPending(false);
    }
  }

  const forgotClass =
    "text-[13.5px] font-semibold text-[#E76419] transition-colors hover:underline";

  return (
    <div className="flex flex-col gap-6">
      <AuthCardHeader
        title="Sign In"
        subtitle="Welcome back. Please enter your credentials."
        align="left"
      />
      <AuthAlertBanner message={error} />
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <AuthInputField
            id="email"
            name="email"
            label="Email Address"
            type="email"
            icon={Mail01Icon}
            placeholder="name@example.com"
            autoComplete="email"
            required
            invalid={Boolean(error)}
          />
          <AuthPasswordField
            id="password"
            name="password"
            label="Password"
            placeholder="••••••••"
            autoComplete="current-password"
            required
            invalid={Boolean(error)}
            labelAction={
              forgotPasswordTo ? (
                <Link to={forgotPasswordTo} className={forgotClass}>
                  Forgot password?
                </Link>
              ) : (
                <button type="button" onClick={onForgotPassword} className={forgotClass}>
                  Forgot password?
                </button>
              )
            }
          />
          <AuthSubmitButton pending={pending}>Sign In</AuthSubmitButton>
        </FieldGroup>
      </form>
      <AuthLinkRow
        prompt="Don't have an account?"
        linkText="Create Account"
        {...(registerTo !== undefined
          ? { to: registerTo }
          : { onClick: onRegister ?? (() => undefined) })}
      />
    </div>
  );
}

type RegisterErrors = Partial<
  Record<"name" | "phone" | "email" | "password" | "confirm" | "banner", string>
> & {
  emailInvalid?: boolean;
};

function signUpErrors(code: string): RegisterErrors {
  if (code.includes("EXISTS")) {
    return {
      banner: "An account with this email already exists.",
      emailInvalid: true,
    };
  }
  if (code.includes("PASSWORD")) {
    return {
      banner: PASSWORD_LENGTH_MESSAGE,
      password: PASSWORD_LENGTH_MESSAGE,
    };
  }
  return { banner: REGISTER_GENERIC_ERROR };
}

type RegisterFormProps = {
  onSuccess: () => void | Promise<void>;
  loginTo?: string;
  onLogin?: () => void;
};

export function RegisterForm({ onSuccess, loginTo, onLogin }: RegisterFormProps) {
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<RegisterErrors>({});

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const phone = String(form.get("phone") ?? "").trim();
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const confirm = String(form.get("confirm") ?? "");

    const next: RegisterErrors = passwordErrors(password, confirm);
    if (!name) next.name = "Enter your full name.";
    if (!phone) next.phone = "Enter your mobile number.";
    if (!isEmail(email)) next.email = "Please enter a valid email address.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setPending(true);
    try {
      const { error } = await authClient.signUp.email({ name, email, password, phone });
      if (error) {
        setErrors(signUpErrors(error.code ?? ""));
        return;
      }
      await onSuccess();
    } catch {
      setErrors({ banner: REGISTER_GENERIC_ERROR });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <AuthCardHeader
        title="Create Account"
        subtitle="Join OX Gym Store and start your fitness journey."
        align="left"
      />
      <AuthAlertBanner message={errors.banner} />
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup className="gap-4">
          <AuthInputField
            id="name"
            name="name"
            label="Full Name"
            icon={UserIcon}
            placeholder="Enter your full name"
            autoComplete="name"
            required
            error={errors.name}
          />
          <AuthInputField
            id="phone"
            name="phone"
            label="Mobile Number"
            type="tel"
            icon={SmartPhone01Icon}
            placeholder="01012345678"
            autoComplete="tel"
            required
            error={errors.phone}
          />
          <AuthInputField
            id="email"
            name="email"
            label="Email Address"
            type="email"
            icon={Mail01Icon}
            placeholder="you@example.com"
            autoComplete="email"
            required
            invalid={Boolean(errors.emailInvalid || errors.email)}
            error={errors.email}
          />
          <AuthPasswordField
            id="password"
            name="password"
            label="Password"
            placeholder="Create a password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            required
            error={errors.password}
          />
          <AuthPasswordField
            id="confirm"
            name="confirm"
            label="Confirm Password"
            placeholder="Confirm your password"
            autoComplete="new-password"
            required
            error={errors.confirm}
          />
          <AuthSubmitButton pending={pending}>Create Account</AuthSubmitButton>
        </FieldGroup>
      </form>
      <AuthLinkRow
        prompt="Already have an account?"
        linkText="Sign In"
        {...(loginTo !== undefined ? { to: loginTo } : { onClick: onLogin ?? (() => undefined) })}
      />
    </div>
  );
}

type ForgotPasswordFormProps = {
  loginTo?: string;
  onLogin?: () => void;
};

export function ForgotPasswordForm({ loginTo, onLogin }: ForgotPasswordFormProps) {
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    if (!isEmail(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    setError(null);
    setPending(true);
    const redirectTo = `${window.location.origin}/reset-password`;
    await authClient.requestPasswordReset({ email, redirectTo }).catch(() => null);
    setPending(false);
    setSentTo(email);
  }

  const backProps =
    loginTo !== undefined ? { to: loginTo } : { onClick: onLogin ?? (() => undefined) };

  if (sentTo) {
    return (
      <div className="flex flex-col gap-6">
        <AuthCardHeader
          title="Check Your Email"
          subtitle="If an account exists for that email, we sent a reset link."
          align="center"
        />
        <div
          role="status"
          className="rounded-xl border border-[#2E2E2E] bg-[#222222] px-4 py-3 text-center text-sm text-[#A3A3A3]"
        >
          Reset link sent to{" "}
          <span className="font-semibold break-all text-[#F8FAFC]">{sentTo}</span>. It expires in 15
          minutes.
        </div>
        <AuthMutedLink {...backProps}>Back to Sign In</AuthMutedLink>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <AuthCardHeader
        title="Forgot Password"
        subtitle="Enter your email and we'll send you a reset link."
        align="center"
      />
      <AuthAlertBanner message={error} />
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <AuthInputField
            id="email"
            name="email"
            label="Email Address"
            type="email"
            icon={Mail01Icon}
            placeholder="name@example.com"
            autoComplete="email"
            required
            invalid={Boolean(error)}
          />
          <AuthSubmitButton pending={pending}>Send Reset Link</AuthSubmitButton>
        </FieldGroup>
      </form>
      <AuthMutedLink {...backProps}>Back to Sign In</AuthMutedLink>
    </div>
  );
}
