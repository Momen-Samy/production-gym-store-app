import {
  AlertCircleIcon,
  Key01Icon,
  Loading03Icon,
  ViewIcon,
  ViewOffSlashIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ComponentProps, ReactNode } from "react";
import { useState } from "react";
import { Link } from "react-router";
import { Button } from "~/components/ui/button";
import { Field, FieldError, FieldLabel } from "~/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "~/components/ui/input-group";
import { cn } from "~/lib/utils";

type IconProp = ComponentProps<typeof HugeiconsIcon>["icon"];

const INPUT_GROUP_CLASS =
  "h-11 rounded-xl border-[#333333] bg-[#222222] text-[#F8FAFC] dark:bg-[#222222] has-[[data-slot=input-group-control]:focus-visible]:border-[#E76419] has-[[data-slot=input-group-control]:focus-visible]:ring-[#E76419]/25 has-[[data-slot][aria-invalid=true]]:border-[#ef4444] has-[[data-slot][aria-invalid=true]]:bg-[#2a1616] has-[[data-slot][aria-invalid=true]]:ring-[#ef4444]/25 dark:has-[[data-slot][aria-invalid=true]]:border-[#ef4444] dark:has-[[data-slot][aria-invalid=true]]:bg-[#2a1616] dark:has-[[data-slot][aria-invalid=true]]:ring-[#ef4444]/25";

const CTA_BUTTON_CLASS =
  "h-11 w-full rounded-xl border-0 bg-linear-to-b from-[#E76419] to-[#C94B0C] text-sm font-semibold text-[#F8FAFC] shadow-[0_4px_16px_rgba(231,100,25,0.28)] transition-all hover:bg-transparent hover:brightness-110 disabled:opacity-55 disabled:shadow-none";

export function AuthCardHeader({
  title,
  subtitle,
  align = "left",
  badge,
}: {
  title: string;
  subtitle: string;
  align?: "left" | "center";
  badge?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1.5",
        align === "center" ? "items-center text-center" : "items-start text-left",
      )}
    >
      {badge ? (
        <span className="mb-1 inline-flex items-center rounded-md border border-[#7f1d1d] bg-[#2a1616] px-2.5 py-1 text-[11px] font-semibold tracking-wider text-[#fca5a5] uppercase">
          {badge}
        </span>
      ) : null}
      <h1 className="font-heading text-[25px] leading-tight font-bold text-[#F8FAFC]">{title}</h1>
      <p className="text-sm text-[#A3A3A3]">{subtitle}</p>
    </div>
  );
}

export function AuthAlertBanner({ message }: { message: string | null | undefined }) {
  if (!message) {
    return null;
  }
  return (
    <div
      role="alert"
      className="flex items-center gap-2.5 rounded-xl border border-[#7f1d1d] bg-[#2a1616] px-3.5 py-3 text-sm text-[#fca5a5]"
    >
      <HugeiconsIcon
        icon={AlertCircleIcon}
        strokeWidth={1.75}
        className="size-4 shrink-0 text-[#fca5a5]"
        aria-hidden
      />
      <span>{message}</span>
    </div>
  );
}

export function AuthInputField({
  id,
  name,
  label,
  icon,
  type = "text",
  placeholder,
  autoComplete,
  required,
  invalid,
  error,
  defaultValue,
}: {
  id: string;
  name: string;
  label: string;
  icon: IconProp;
  type?: "text" | "email" | "tel";
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  invalid?: boolean;
  error?: string;
  defaultValue?: string;
}) {
  const isInvalid = Boolean(invalid || error);
  return (
    <Field data-invalid={isInvalid} className="gap-2">
      <FieldLabel htmlFor={id} className="text-sm font-semibold text-[#F8FAFC]">
        {label}
      </FieldLabel>
      <InputGroup className={INPUT_GROUP_CLASS}>
        <InputGroupAddon align="inline-start">
          <HugeiconsIcon
            icon={icon}
            strokeWidth={1.5}
            className="size-4 text-[#A3A3A3]"
            aria-hidden
          />
        </InputGroupAddon>
        <InputGroupInput
          id={id}
          name={name}
          type={type}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          defaultValue={defaultValue}
          aria-invalid={isInvalid}
          className="text-base text-[#F8FAFC] placeholder:text-[#737373] md:text-sm"
        />
      </InputGroup>
      <FieldError className="text-xs text-[#fca5a5]">{error}</FieldError>
    </Field>
  );
}

export function AuthPasswordField({
  id,
  name,
  label,
  placeholder,
  autoComplete,
  required,
  minLength,
  invalid,
  error,
  labelAction,
}: {
  id: string;
  name: string;
  label: string;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  minLength?: number;
  invalid?: boolean;
  error?: string;
  labelAction?: ReactNode;
}) {
  const [showPassword, setShowPassword] = useState(false);
  const isInvalid = Boolean(invalid || error);
  const labelNode = (
    <FieldLabel htmlFor={id} className="text-sm font-semibold text-[#F8FAFC]">
      {label}
    </FieldLabel>
  );

  return (
    <Field data-invalid={isInvalid} className="gap-2">
      {labelAction ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          {labelNode}
          {labelAction}
        </div>
      ) : (
        labelNode
      )}
      <InputGroup className={INPUT_GROUP_CLASS}>
        <InputGroupAddon align="inline-start">
          <HugeiconsIcon
            icon={Key01Icon}
            strokeWidth={1.5}
            className="size-4 text-[#A3A3A3]"
            aria-hidden
          />
        </InputGroupAddon>
        <InputGroupInput
          id={id}
          name={name}
          type={showPassword ? "text" : "password"}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          minLength={minLength}
          aria-invalid={isInvalid}
          className="text-base text-[#F8FAFC] placeholder:text-[#737373] md:text-sm"
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="icon-sm"
            variant="ghost"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            className="text-[#A3A3A3] hover:bg-transparent hover:text-[#F8FAFC] dark:hover:bg-transparent"
          >
            <HugeiconsIcon
              icon={showPassword ? ViewOffSlashIcon : ViewIcon}
              strokeWidth={1.5}
              className="size-4"
              aria-hidden
            />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      <FieldError className="text-xs text-[#fca5a5]">{error}</FieldError>
    </Field>
  );
}

export function AuthSubmitButton({
  children,
  pending,
  disabled,
  loadingLabel = "Processing...",
}: {
  children: ReactNode;
  pending?: boolean;
  disabled?: boolean;
  loadingLabel?: string;
}) {
  return (
    <Button
      type="submit"
      size="lg"
      disabled={Boolean(pending || disabled)}
      className={CTA_BUTTON_CLASS}
    >
      {pending ? (
        <>
          <HugeiconsIcon
            icon={Loading03Icon}
            strokeWidth={2}
            className="size-4 animate-spin"
            aria-hidden
          />
          {loadingLabel}
        </>
      ) : (
        children
      )}
    </Button>
  );
}

export function AuthLinkButton({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Button size="lg" nativeButton={false} render={<Link to={to} />} className={CTA_BUTTON_CLASS}>
      {children}
    </Button>
  );
}

type LinkOrAction = { to: string; onClick?: never } | { to?: never; onClick: () => void };

export function AuthLinkRow({
  prompt,
  linkText,
  to,
  onClick,
}: {
  prompt: string;
  linkText: string;
} & LinkOrAction) {
  const linkClass = "font-semibold text-[#E76419] transition-colors hover:underline";
  return (
    <p className="text-center text-sm text-[#A3A3A3]">
      {prompt}{" "}
      {to !== undefined ? (
        <Link to={to} className={linkClass}>
          {linkText}
        </Link>
      ) : (
        <button type="button" onClick={onClick} className={linkClass}>
          {linkText}
        </button>
      )}
    </p>
  );
}

export function AuthMutedLink({
  to,
  onClick,
  children,
}: {
  children: ReactNode;
} & LinkOrAction) {
  const linkClass = "text-sm text-[#A3A3A3] transition-colors hover:text-[#F8FAFC]";
  return (
    <p className="text-center">
      {to !== undefined ? (
        <Link to={to} className={linkClass}>
          {children}
        </Link>
      ) : (
        <button type="button" onClick={onClick} className={linkClass}>
          {children}
        </button>
      )}
    </p>
  );
}
