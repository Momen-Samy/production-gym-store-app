import { usePublicSettings } from "~/lib/public-settings";
import { type ContactChannel, contactChannels } from "~/lib/store-info";

const text: Partial<Record<ContactChannel, string>> = {
  whatsapp: "Message us on WhatsApp",
  phone: "Call us",
  email: "Email us",
};

export function HelpLine({ className, orderNumber }: { className?: string; orderNumber?: string }) {
  const help = contactChannels(usePublicSettings(), { orderNumber }).find((c) => text[c.channel]);
  if (!help) return null;
  return (
    <p className={className ?? "text-muted-foreground"}>
      Need help?{" "}
      <a
        href={help.href}
        {...(help.channel === "whatsapp" && { target: "_blank", rel: "noreferrer" })}
        className="text-foreground font-semibold underline underline-offset-4 hover:no-underline"
      >
        {text[help.channel]}
      </a>
    </p>
  );
}
