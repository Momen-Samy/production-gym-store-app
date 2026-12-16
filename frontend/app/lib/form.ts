import { data } from "react-router";

export type FieldErrors = Partial<Record<string, string>>;

export const formText = (form: FormData) => (key: string) => String(form.get(key) ?? "");

export const formBool = (form: FormData, key: string) => form.get(key) === "true";

export function fieldErrors(
  issues: { path: PropertyKey[]; message: string }[],
  { nested = true }: { nested?: boolean } = {},
): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of issues) {
    const key = nested ? issue.path.map(String).join(".") : String(issue.path[0]);
    errors[key] ??= issue.message;
  }
  return errors;
}

export const badRequest = (errors: FieldErrors) => data({ errors }, { status: 400 });
