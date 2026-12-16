const mockEnv: {
  NODE_ENV: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  LOGO_URL?: string;
  BACKGROUND_HERO?: string;
} = {
  NODE_ENV: "test",
  RESEND_API_KEY: "re_test_key",
  EMAIL_FROM: "OX Store <noreply@example.com>",
};

jest.mock("../../config/env", () => ({
  env: mockEnv,
}));

import { buildPasswordResetEmailHtml } from "../template/password-reset-email.template";
import { ResendEmailSender } from "./email-sender";

describe("buildPasswordResetEmailHtml", () => {
  it("renders a card-only English LTR dark fallback without outer black background or cid references", () => {
    const html = buildPasswordResetEmailHtml({
      firstName: 'Momen <script>"&',
      resetLink: 'https://example.com/reset?token=abc&next="home"',
      expiryMinutes: 15,
    });

    expect(html).not.toContain("#09090b");
    expect(html).not.toContain("cid:");
    expect(html).not.toContain("background-image: linear-gradient(rgba");
    expect(html).not.toContain("<img");
    expect(html).toContain('<html lang="en" dir="ltr">');
    expect(html).toContain("background-color: #111111;");
    expect(html).toContain("background-color: #E76419;");
    expect(html).toContain(">OX</div>");
    expect(html).toContain("Hi Momen &lt;script&gt;&quot;&amp;,");
    expect(html).toContain(
      "https://example.com/reset?token=abc&amp;next=&quot;home&quot;",
    );
    expect(html).toContain("Reset Password");
  });

  it("renders hosted logo and background image URLs when provided", () => {
    const html = buildPasswordResetEmailHtml({
      firstName: "Momen",
      resetLink: "https://example.com/reset?token=abc",
      expiryMinutes: 15,
      logoUrl: "https://cdn.example.com/logo.png",
      backgroundUrl: "https://cdn.example.com/bg-hero.jpg",
    });

    expect(html).not.toContain("#09090b");
    expect(html).not.toContain("cid:");
    expect(html).toContain('src="https://cdn.example.com/logo.png"');
    expect(html).toContain("url('https://cdn.example.com/bg-hero.jpg')");
  });

  it("renders the expired token recovery state when variant is expired", () => {
    const html = buildPasswordResetEmailHtml({
      firstName: "Mohamed",
      resetLink: "https://example.com/reset-password?token=expired",
      requestNewLinkUrl: "https://example.com/forgot-password",
      expiryMinutes: 15,
      variant: "expired",
    });

    expect(html).toContain("Hi Mohamed,");
    expect(html).toContain("LINK EXPIRED &#8226; 15m");
    expect(html).toContain(
      "This password reset link has expired or has already been used.",
    );
    expect(html).toContain("Request New Link");
    expect(html).toContain('href="https://example.com/forgot-password"');
    expect(html).toContain("INVALID_OR_EXPIRED_TOKEN");
  });
});

describe("ResendEmailSender", () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ id: "1" }), { status: 200 }));
    global.fetch = fetchMock as unknown as typeof fetch;
    mockEnv.RESEND_API_KEY = "re_test_key";
    delete mockEnv.LOGO_URL;
    delete mockEnv.BACKGROUND_HERO;
  });

  function sentBody(): {
    from: string;
    to: string[];
    subject: string;
    text: string;
    html: string;
    attachments?: Array<{ filename: string; content: string; content_id: string }>;
  } {
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    return JSON.parse(init.body as string);
  }

  it("posts to Resend with inline logo and background when asset env vars are unset", async () => {
    await new ResendEmailSender().sendResetPasswordEmail({
      to: "user@example.com",
      firstName: "Momen",
      resetLink: "https://example.com/reset?token=xyz",
      expiryMinutes: 15,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer re_test_key");

    const body = sentBody();
    expect(body.from).toBe("OX Store <noreply@example.com>");
    expect(body.to).toEqual(["user@example.com"]);
    expect(body.subject).toBe("Reset your OX Gym Store password");
    expect(body.text).toContain("Hi Momen");
    expect(body.html).toContain('src="cid:ox-logo"');
    expect(body.html).toContain("url('cid:ox-bg-hero')");
    expect(body.attachments).toEqual([
      expect.objectContaining({ filename: "logo.svg", content_id: "ox-logo" }),
      expect.objectContaining({ filename: "bg-hero.jpg", content_id: "ox-bg-hero" }),
    ]);
    expect(body.attachments?.[0]?.content.length).toBeGreaterThan(0);
  });

  it("uses LOGO_URL and BACKGROUND_HERO without attachments when configured", async () => {
    mockEnv.LOGO_URL = "https://cdn.example.com/ox-logo.png";
    mockEnv.BACKGROUND_HERO = "https://cdn.example.com/ox-bg.jpg";

    await new ResendEmailSender().sendResetPasswordEmail({
      to: "user@example.com",
      firstName: "Momen",
      resetLink: "https://example.com/reset?token=xyz",
    });

    const body = sentBody();
    expect(body).not.toHaveProperty("attachments");
    expect(body.html).toContain('src="https://cdn.example.com/ox-logo.png"');
    expect(body.html).toContain("url('https://cdn.example.com/ox-bg.jpg')");
  });

  it("throws when Resend rejects the email", async () => {
    fetchMock.mockResolvedValue(new Response("domain not verified", { status: 403 }));

    await expect(
      new ResendEmailSender().sendResetPasswordEmail({
        to: "user@example.com",
        firstName: "Momen",
        resetLink: "https://example.com/reset?token=xyz",
      }),
    ).rejects.toThrow("Resend rejected the email (403)");
  });

  it("sends nothing when Resend is not configured", async () => {
    delete mockEnv.RESEND_API_KEY;

    await new ResendEmailSender().sendResetPasswordEmail({
      to: "user@example.com",
      firstName: "Momen",
      resetLink: "https://example.com/reset?token=xyz",
    });

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
