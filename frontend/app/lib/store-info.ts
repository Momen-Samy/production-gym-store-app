import type { PublicSettings } from "@ox/backend/contracts";

export const STORE_NAME = "OX Gym Store";

export const storeTitle = (title: string) => `${title} | ${STORE_NAME}`;
export const adminTitle = (title: string) => `${title} | OX Admin`;

const international = (phone: string) => `20${phone.replace(/^0/, "")}`;

export const telHref = (phone: string) => `tel:+${international(phone)}`;

export const whatsappLink = (phone: string, message?: string) =>
  `https://wa.me/${international(phone)}${message ? `?text=${encodeURIComponent(message)}` : ""}`;

export type ContactChannel = "whatsapp" | "phone" | "email";

export function contactChannels(
  settings: PublicSettings,
  options?: { orderNumber?: string },
): { channel: ContactChannel; label: string; href: string }[] {
  const { whatsappNumber, phone, email } = settings;
  const orderNumber = options?.orderNumber;
  const channels: { channel: ContactChannel; label: string; href: string }[] = [];
  if (whatsappNumber) {
    const message = orderNumber
      ? `Hello, I have a question about order ${orderNumber}.`
      : undefined;
    channels.push({
      channel: "whatsapp",
      label: "WhatsApp",
      href: whatsappLink(whatsappNumber, message),
    });
  }
  if (phone) {
    channels.push({ channel: "phone", label: "Call us", href: telHref(phone) });
  }
  if (email) {
    const emailHref = orderNumber
      ? `mailto:${email}?subject=${encodeURIComponent(`Order ${orderNumber}`)}`
      : `mailto:${email}`;
    channels.push({ channel: "email", label: "Email", href: emailHref });
  }
  return channels;
}
