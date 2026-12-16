import { useCallback } from "react";

type TurnstileApi = {
  render: (
    node: HTMLElement,
    options: {
      sitekey: string;
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": () => void;
    },
  ) => string;
  remove: (widgetId: string) => void;
};

const getTurnstile = () => (window as Window & { turnstile?: TurnstileApi }).turnstile;

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

function loadScript(onLoad: () => void) {
  const existing = document.querySelector<HTMLScriptElement>("script[data-turnstile]");
  const script = existing ?? document.createElement("script");
  script.addEventListener("load", onLoad, { once: true });
  if (!existing) {
    script.src = SCRIPT_URL;
    script.async = true;
    script.dataset.turnstile = "true";
    document.head.appendChild(script);
  }
  return () => script.removeEventListener("load", onLoad);
}

export function Turnstile({
  siteKey,
  onToken,
}: {
  siteKey: string;
  onToken: (token: string) => void;
}) {
  const mount = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;
      let widgetId: string | undefined;
      const render = () => {
        widgetId = getTurnstile()?.render(node, {
          sitekey: siteKey,
          callback: onToken,
          "expired-callback": () => onToken(""),
          "error-callback": () => onToken(""),
        });
      };
      const stopListening = getTurnstile() ? undefined : loadScript(render);
      if (!stopListening) render();
      return () => {
        stopListening?.();
        if (widgetId) getTurnstile()?.remove(widgetId);
      };
    },
    [siteKey, onToken],
  );

  return <div ref={mount} />;
}
