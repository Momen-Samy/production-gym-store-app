export interface PasswordResetEmailTemplateInput {
  firstName: string;
  resetLink: string;
  expiryMinutes: number;
  logoUrl?: string;
  backgroundUrl?: string;
  variant?: "default" | "expired";
  requestNewLinkUrl?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildPasswordResetEmailHtml(
  input: PasswordResetEmailTemplateInput,
): string {
  const safeFirstName = escapeHtml(input.firstName);
  const safeResetLink = escapeHtml(input.resetLink);
  const safeRequestNewLinkUrl = escapeHtml(
    input.requestNewLinkUrl ?? input.resetLink,
  );
  const variant = input.variant ?? "default";
  const logoUrl = input.logoUrl?.trim();
  const backgroundUrl = input.backgroundUrl?.trim();
  const logoMarkup = logoUrl
    ? `<img
              src="${escapeHtml(logoUrl)}"
              alt="OX Gym Store"
              height="36"
              style="display: block; margin: 0 auto; height: 36px; width: auto; color: #E76419; font-size: 22px; font-weight: 800;"
            />`
    : `<div style="font-size: 28px; font-weight: 800; letter-spacing: 2px; color: #F8FAFC; margin: 0;">OX</div>`;
  const cardBackgroundStyle = backgroundUrl
    ? `background-color: #111111; background-image: linear-gradient(rgba(17, 17, 17, 0.78), rgba(17, 17, 17, 0.88)), url('${escapeHtml(backgroundUrl)}'); background-size: cover; background-position: center; background-repeat: no-repeat;`
    : `background-color: #111111; background: #111111 linear-gradient(180deg, #181818 0%, #111111 100%);`;
  const ctaStyle =
    "display: inline-block; background-color: #E76419; background-image: linear-gradient(180deg, #E76419 0%, #C94B0C 100%); color: #F8FAFC; text-decoration: none; padding: 14px 36px; border-radius: 12px; font-weight: 700; font-size: 15px; box-shadow: 0 4px 16px rgba(231, 100, 25, 0.28);";

  const expiredContent = `
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse; margin: 0 0 16px;">
            <tr>
              <td style="text-align: left; vertical-align: middle;">
                <p style="font-size: 26px; font-weight: 700; color: #F8FAFC; margin: 0;">Hi ${safeFirstName},</p>
              </td>
              <td style="text-align: right; vertical-align: middle;">
                <span style="display: inline-block; border: 1px solid #7f1d1d; background-color: #2a1616; color: #fca5a5; border-radius: 8px; padding: 6px 12px; font-size: 11px; font-weight: 700; letter-spacing: 0.06em;">LINK EXPIRED &#8226; ${input.expiryMinutes}m</span>
              </td>
            </tr>
          </table>
          <div style="border: 1px solid #7f1d1d; background-color: #2a1616; color: #fca5a5; border-radius: 12px; padding: 14px 16px; font-size: 14px; line-height: 1.5; margin: 0 0 18px;">
            This password reset link has expired or has already been used.
          </div>
          <p style="font-size: 15px; line-height: 1.6; color: #A3A3A3; margin: 0 0 24px;">
            For your security, single-use reset links expire automatically after ${input.expiryMinutes} minutes. Please request a new password reset link below to continue:
          </p>
          <div style="text-align: center; margin: 24px 0;">
            <a href="${safeRequestNewLinkUrl}" style="${ctaStyle}">
              Request New Link
            </a>
          </div>
          <p style="font-size: 13px; color: #A3A3A3; line-height: 1.6; margin: 0;">
            Error Code: <strong style="color: #fca5a5;">INVALID_OR_EXPIRED_TOKEN</strong> &#8212; Single-use link (${input.expiryMinutes} minutes max).<br />
            If you didn't request a password reset, please safely ignore this email.
          </p>`;

  const defaultContent = `
          <p style="font-size: 26px; font-weight: 700; color: #F8FAFC; margin: 0 0 14px;">Hi ${safeFirstName},</p>
          <p style="font-size: 15px; line-height: 1.6; color: #A3A3A3; margin: 0 0 24px;">
            We received a request to reset the password for your account.<br />
            Click the button below to complete the process:
          </p>
          <div style="text-align: center; margin: 28px 0;">
            <a href="${safeResetLink}" style="${ctaStyle}">
              Reset Password
            </a>
          </div>
          <p style="font-size: 13px; color: #A3A3A3; line-height: 1.6; margin: 0;">
            This link is valid for <strong style="color: #F8FAFC;">${input.expiryMinutes} minutes</strong> and can only be used once. If you didn't request a password reset, please safely ignore this email.
          </p>`;

  return `
    <!doctype html>
    <html lang="en" dir="ltr">
      <body style="font-family: 'Barlow', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; padding: 24px 16px; color: #F8FAFC; direction: ltr; text-align: left; margin: 0;">
        <div style="max-width: 560px; margin: 0 auto; ${cardBackgroundStyle} border: 1px solid #2E2E2E; border-radius: 16px; padding: 36px 32px; box-shadow: 0 20px 40px rgba(0, 0, 0, 0.5);">
          <div style="text-align: center; margin-top: 0; margin-bottom: 28px;">
            ${logoMarkup}
          </div>
          ${variant === "expired" ? expiredContent : defaultContent}
          <hr style="border: none; border-top: 1px solid #2E2E2E; margin: 28px 0 0;" />
        </div>
      </body>
    </html>
  `;
}
