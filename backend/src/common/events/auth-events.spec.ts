import { defaultEmailSender } from "../utils/email-sender";
import { AUTH_EVENTS, emitter } from "./emitter";
import "./auth.consumer";

describe("auth email events", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("dispatches reset password email via event without blocking the producer", async () => {
    let resolveEmail!: () => void;
    const pendingEmail = new Promise<void>((resolve) => {
      resolveEmail = resolve;
    });

    const sendSpy = jest
      .spyOn(defaultEmailSender, "sendResetPasswordEmail")
      .mockReturnValueOnce(pendingEmail);

    const payload = {
      to: "user@example.com",
      firstName: "Ada",
      resetLink: "https://example.com/reset?token=abc",
      expiryMinutes: 15,
    };

    emitter.emit(AUTH_EVENTS.RESET_PASSWORD_REQUESTED, payload);

    expect(sendSpy).toHaveBeenCalledTimes(1);
    expect(sendSpy).toHaveBeenCalledWith(payload);

    resolveEmail();
    await pendingEmail;
  });

  it("logs errors when email delivery fails in the consumer", async () => {
    const error = new Error("SMTP down");
    jest
      .spyOn(defaultEmailSender, "sendResetPasswordEmail")
      .mockRejectedValueOnce(error);
    const consoleSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    emitter.emit(AUTH_EVENTS.RESET_PASSWORD_REQUESTED, {
      to: "user@example.com",
      firstName: "Ada",
      resetLink: "https://example.com/reset?token=abc",
      expiryMinutes: 15,
    });

    await new Promise((resolve) => setImmediate(resolve));

    expect(consoleSpy).toHaveBeenCalledWith(
      "Failed to send reset password email:",
      error,
    );
  });
});
