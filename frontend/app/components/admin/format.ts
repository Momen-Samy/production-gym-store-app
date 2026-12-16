import { STORE_NAME, whatsappLink } from "~/lib/store-info";

export { telHref as callHref } from "~/lib/store-info";

export function whatsappHref(phone: string, customerName: string, orderNumber: string) {
  return whatsappLink(
    phone,
    `Hello ${customerName.split(" ")[0]}, this is ${STORE_NAME}. Can you confirm order ${orderNumber}?`,
  );
}
