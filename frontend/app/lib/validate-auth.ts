import { MIN_PASSWORD_LENGTH } from "@ox/backend/contracts";

export const PASSWORD_LENGTH_MESSAGE = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;

export function isEmail(value: string) {
  return /^\S+@\S+\.\S+$/.test(value);
}

export function passwordErrors(password: string, confirm: string) {
  const errors: Partial<Record<"password" | "confirm", string>> = {};
  if (password.length < MIN_PASSWORD_LENGTH) {
    errors.password = PASSWORD_LENGTH_MESSAGE;
  } else if (confirm !== password) {
    errors.confirm = "Passwords do not match.";
  }
  return errors;
}
