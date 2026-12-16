import {
  Call02Icon,
  Globe02Icon,
  NewTwitterIcon,
  SnapchatIcon,
  TelegramIcon,
  ThreadsIcon,
  TiktokIcon,
  YoutubeIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { SOCIAL_PLATFORM_LABELS, type SocialPlatform } from "@ox/backend/contracts";
import { useAuthDrawer } from "~/lib/auth-drawer";
import { usePublicSettings } from "~/lib/public-settings";
import { STORE_NAME, whatsappLink } from "~/lib/store-info";
import { Container } from "./container";
import { Logo } from "./logo";

const platformIcons: Partial<Record<SocialPlatform, IconSvgElement>> = {
  tiktok: TiktokIcon,
  youtube: YoutubeIcon,
  x: NewTwitterIcon,
  snapchat: SnapchatIcon,
  threads: ThreadsIcon,
  telegram: TelegramIcon,
  website: Globe02Icon,
};

export function SiteFooter() {
  const { isAdmin } = useAuthDrawer();
  const settings = usePublicSettings();
  const socials: {
    key: string;
    platform: SocialPlatform | "whatsapp" | "phone";
    label: string;
    href: string;
  }[] = settings.socialLinks.map((link, index) => ({
    key: `${link.platform}-${index}`,
    platform: link.platform,
    label: SOCIAL_PLATFORM_LABELS[link.platform],
    href: link.url,
  }));
  if (settings.whatsappNumber) {
    socials.push({
      key: "whatsapp",
      platform: "whatsapp",
      label: "WhatsApp",
      href: whatsappLink(settings.whatsappNumber),
    });
  }
  if (settings.phone) {
    socials.push({
      key: "phone",
      platform: "phone",
      label: `Call ${settings.phone}`,
      href: `tel:${settings.phone.replace(/[^\d+]/g, "")}`,
    });
  }

  return (
    <footer id="contact" className="dark bg-[#111111] text-[#F8FAFC]">
      <Container>
        <div className="border-t border-white/10 pt-12 pb-10">
          <div className="flex flex-col justify-between gap-10 pb-12 md:flex-row md:items-start">
            <div className="max-w-xl space-y-6">
              <Logo to={isAdmin ? "/?view=store" : "/"} className="[&_img]:h-16 md:[&_img]:h-21" />
              <p className="text-sm leading-relaxed tracking-wide text-[#F8FAFC] uppercase">
                WE DON&apos;T COMPROMISE ON THE DURABILITY OF OUR GEAR.
                <br />
                WE BUILD EQUIPMENT DESIGNED TO LAST FOR YEARS.
              </p>
            </div>

            {socials.length > 0 && (
              <div className="flex flex-col items-center space-y-5">
                <h2 className="mb-10 text-2xl font-semibold text-white">Contact Us</h2>
                <ul className="flex flex-wrap items-center justify-center gap-6">
                  {socials.map(({ key, platform, label, href }) => (
                    <li key={key}>
                      <a
                        href={href}
                        {...(platform !== "phone" && { target: "_blank", rel: "noreferrer" })}
                        aria-label={label}
                        className="inline-flex transition-opacity hover:opacity-80"
                      >
                        <SocialIcon platform={platform} />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="border-t border-[#F8FAFC] pt-6">
            <p className="text-sm text-white/70">
              © {new Date().getFullYear()} {STORE_NAME}
            </p>
          </div>
        </div>
      </Container>
    </footer>
  );
}

function SocialIcon({ platform }: { platform: SocialPlatform | "whatsapp" | "phone" }) {
  if (platform === "whatsapp") return <WhatsAppBadgeIcon />;
  if (platform === "facebook") return <FacebookBadgeIcon />;
  if (platform === "instagram") return <InstagramGradientIcon />;
  const icon =
    platform === "phone" ? Call02Icon : (platformIcons[platform] ?? platformIcons.website);
  return (
    <span className="flex size-12 items-center justify-center rounded-full bg-[#F8FAFC] text-[#111111]">
      {icon ? <HugeiconsIcon icon={icon} className="size-6" strokeWidth={1.75} /> : null}
    </span>
  );
}

function WhatsAppBadgeIcon() {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="24" cy="24" r="24" fill="#25D366" />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M24 10.5C16.54 10.5 10.5 16.54 10.5 24C10.5 26.62 11.25 29.07 12.54 31.14L11.2 36.8L17 35.49C19.01 36.71 21.42 37.5 24 37.5C31.46 37.5 37.5 31.46 37.5 24C37.5 16.54 31.46 10.5 24 10.5ZM24 35.1C21.66 35.1 19.48 34.42 17.64 33.24L17.18 32.95L13.74 33.73L14.54 30.38L14.22 29.89C12.93 27.99 12.18 25.7 12.18 23.25C12.18 16.74 17.48 11.44 24 11.44C30.52 11.44 35.82 16.74 35.82 23.25C35.82 29.76 30.52 35.1 24 35.1ZM29.46 26.86C29.16 26.71 27.69 25.99 27.41 25.89C27.14 25.79 26.94 25.74 26.74 26.04C26.54 26.34 25.97 27.01 25.8 27.21C25.63 27.41 25.45 27.44 25.15 27.29C24.85 27.14 23.89 26.82 22.75 25.81C21.86 25.02 21.26 24.04 21.09 23.74C20.92 23.44 21.07 23.28 21.22 23.13C21.35 23 21.52 22.78 21.67 22.61C21.82 22.44 21.87 22.31 21.97 22.11C22.07 21.91 22.02 21.74 21.95 21.59C21.87 21.44 21.28 19.97 21.03 19.37C20.79 18.79 20.54 18.87 20.36 18.86H19.79C19.59 18.86 19.27 18.94 18.99 19.24C18.72 19.54 17.95 20.26 17.95 21.73C17.95 23.2 19.02 24.62 19.17 24.82C19.32 25.02 21.27 28.03 24.26 29.32C26.74 30.39 27.25 30.18 27.79 30.13C28.33 30.08 29.53 29.42 29.78 28.73C30.03 28.04 30.03 27.45 29.95 27.32C29.88 27.19 29.68 27.01 29.46 26.86Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

function FacebookBadgeIcon() {
  return (
    <svg width="48" height="48" viewBox="0 0 54 54" fill="none" aria-hidden="true">
      <path
        d="M53.67 27.001C53.67 12.281 41.72 0.333984 27 0.333984C12.28 0.333984 0.330002 12.281 0.330002 27.001C0.330002 39.907 9.51 50.654 21.67 53.134V35.001H16.33V27.001H21.67V20.334C21.67 15.187 25.85 11.001 31 11.001H37.67V19.001H32.33C30.87 19.001 29.67 20.201 29.67 21.667V27.001H37.67V35.001H29.67V53.534C43.13 52.201 53.67 40.841 53.67 27.001Z"
        fill="#F8FAFC"
      />
    </svg>
  );
}

function InstagramGradientIcon() {
  return (
    <svg width="48" height="48" viewBox="0 0 56 56" fill="none" aria-hidden="true">
      <path
        d="M39.67 4.666C42.76 4.675 45.72 5.908 47.91 8.094C50.09 10.28 51.32 13.242 51.33 16.334V39.666C51.32 42.758 50.09 45.72 47.91 47.906C45.72 50.092 42.76 51.325 39.67 51.334H16.33C13.24 51.325 10.28 50.092 8.09 47.906C5.91 45.72 4.68 42.758 4.67 39.666V16.334C4.68 13.242 5.91 10.28 8.09 8.094C10.28 5.908 13.24 4.675 16.33 4.666H39.67ZM39.67 0H16.33C7.35 0 0 7.35 0 16.334V39.666C0 48.65 7.35 56 16.33 56H39.67C48.65 56 56 48.65 56 39.666V16.334C56 7.35 48.65 0 39.67 0Z"
        fill="url(#footer_ig_outer)"
      />
      <path
        d="M43.17 16.334C42.47 16.334 41.8 16.129 41.22 15.744C40.65 15.36 40.2 14.813 39.93 14.173C39.67 13.534 39.6 12.83 39.73 12.151C39.87 11.472 40.2 10.849 40.69 10.359C41.18 9.87 41.8 9.536 42.48 9.401C43.16 9.266 43.87 9.336 44.51 9.6C45.15 9.865 45.69 10.314 46.08 10.889C46.46 11.465 46.67 12.142 46.67 12.834C46.67 13.294 46.58 13.749 46.4 14.175C46.23 14.6 45.97 14.986 45.64 15.311C45.32 15.636 44.93 15.894 44.51 16.07C44.08 16.245 43.63 16.335 43.17 16.334ZM28 18.666C29.85 18.666 31.65 19.214 33.19 20.24C34.72 21.265 35.92 22.723 36.62 24.428C37.33 26.134 37.51 28.011 37.15 29.821C36.79 31.632 35.91 33.295 34.6 34.6C33.29 35.906 31.63 36.794 29.82 37.155C28.01 37.515 26.13 37.33 24.43 36.623C22.72 35.917 21.26 34.721 20.24 33.186C19.21 31.651 18.67 29.846 18.67 28C18.67 25.526 19.65 23.153 21.4 21.403C23.15 19.653 25.53 18.669 28 18.666ZM28 14C25.23 14 22.52 14.821 20.22 16.36C17.92 17.898 16.13 20.085 15.07 22.643C14.01 25.201 13.73 28.016 14.27 30.732C14.81 33.447 16.14 35.942 18.1 37.9C20.06 39.858 22.55 41.191 25.27 41.731C27.98 42.271 30.8 41.994 33.36 40.935C35.92 39.875 38.1 38.081 39.64 35.778C41.18 33.476 42 30.769 42 28C42 24.287 40.53 20.726 37.9 18.101C35.27 15.475 31.71 14 28 14Z"
        fill="url(#footer_ig_inner)"
      />
      <defs>
        <linearGradient
          id="footer_ig_outer"
          x1="28"
          y1="0"
          x2="28"
          y2="56"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#E72F79" />
          <stop offset="1" stopColor="#BBA24F" />
        </linearGradient>
        <linearGradient
          id="footer_ig_inner"
          x1="30.33"
          y1="9.334"
          x2="30.33"
          y2="42"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#E72F79" />
          <stop offset="1" stopColor="#BBA24F" />
        </linearGradient>
      </defs>
    </svg>
  );
}
