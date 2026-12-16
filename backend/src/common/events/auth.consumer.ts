import { emitter, AUTH_EVENTS } from "./emitter";
import {
  defaultEmailSender,
  type SendResetPasswordEmailInput,
} from "../utils/email-sender";

let registered = false;

export function registerAuthConsumers(): void {
  if (registered) {
    return;
  }
  registered = true;

  emitter.on(
    AUTH_EVENTS.RESET_PASSWORD_REQUESTED,
    async (payload: SendResetPasswordEmailInput) => {
      try {
        await defaultEmailSender.sendResetPasswordEmail(payload);
      } catch (error) {
        // The HTTP response has already been sent; log delivery failures here.
        console.error("Failed to send reset password email:", error);
      }
    },
  );
}

registerAuthConsumers();
