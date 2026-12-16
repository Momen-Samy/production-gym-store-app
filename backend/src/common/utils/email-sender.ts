import fs from "node:fs";
import path from "node:path";
import { env } from "../../config/env";
import { buildPasswordResetEmailHtml } from "../template/password-reset-email.template";

const RESEND_API_URL = "https://api.resend.com/emails";

export interface SendResetPasswordEmailInput {
  to: string;
  firstName: string;
  resetLink: string;
  expiryMinutes?: number;
}

export interface EmailSender {
  sendResetPasswordEmail(input: SendResetPasswordEmailInput): Promise<void>;
}

interface InlineAttachment {
  filename: string;
  content: string;
  content_id: string;
}

/**
 * Sends email through the Resend HTTP API (https://resend.com/docs/api-reference/emails/send-email).
 * DigitalOcean blocks SMTP ports on droplets, so we never use SMTP.
 * Without RESEND_API_KEY nothing is sent; in development the reset link is logged instead.
 */
export class ResendEmailSender implements EmailSender {
  private resolveTemplateAssetPath(
    filenames: string[],
  ): { filename: string; assetPath: string } | null {
    for (const filename of filenames) {
      const candidates = [
        path.resolve(__dirname, "../template/assets", filename),
        path.resolve(process.cwd(), "src/common/template/assets", filename),
      ];

      for (const candidate of candidates) {
        if (fs.existsSync(candidate)) {
          return { filename, assetPath: candidate };
        }
      }
    }

    return null;
  }

  private resolveAssetUrl(
    configuredUrl: string | undefined,
    fallbackFilenames: string[],
    cid: string,
    attachments: InlineAttachment[],
  ): string | undefined {
    if (configuredUrl) {
      return configuredUrl;
    }

    const resolved = this.resolveTemplateAssetPath(fallbackFilenames);
    if (!resolved) {
      return undefined;
    }

    attachments.push({
      filename: resolved.filename,
      content: fs.readFileSync(resolved.assetPath).toString("base64"),
      content_id: cid,
    });

    return `cid:${cid}`;
  }

  public async sendResetPasswordEmail(
    input: SendResetPasswordEmailInput,
  ): Promise<void> {
    if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
      if (env.NODE_ENV === "development") {
        console.warn(
          `[EmailSender] Resend is not configured; skipping email to ${input.to}. Reset link: ${input.resetLink}`,
        );
      } else if (env.NODE_ENV === "production") {
        console.warn(
          "[EmailSender] Resend is not configured (RESEND_API_KEY, EMAIL_FROM); password reset email was not sent.",
        );
      }
      return;
    }

    const attachments: InlineAttachment[] = [];
    const logoUrl = this.resolveAssetUrl(
      env.LOGO_URL,
      ["logo.png", "logo.svg"],
      "ox-logo",
      attachments,
    );
    const backgroundUrl = this.resolveAssetUrl(
      env.BACKGROUND_HERO,
      ["bg-hero.jpg", "bg-hero.png", "bg-hero.svg"],
      "ox-bg-hero",
      attachments,
    );

    const expiryMinutes = input.expiryMinutes ?? 15;
    const html = buildPasswordResetEmailHtml({
      firstName: input.firstName,
      resetLink: input.resetLink,
      expiryMinutes,
      ...(logoUrl ? { logoUrl } : {}),
      ...(backgroundUrl ? { backgroundUrl } : {}),
    });

    const response = await fetch(RESEND_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [input.to],
        subject: "Reset your OX Gym Store password",
        text: `Hi ${input.firstName}, use this link to reset your password (valid for ${expiryMinutes} minutes): ${input.resetLink}`,
        html,
        ...(attachments.length > 0 ? { attachments } : {}),
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(
        `[EmailSender] Resend rejected the email (${response.status}): ${detail.slice(0, 500)}`,
      );
    }
  }
}

export const defaultEmailSender: EmailSender = new ResendEmailSender();
