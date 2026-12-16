import { type ReactNode, useEffect, useRef } from "react";
import { useFetcher } from "react-router";

export function LazySection<T>({
  url,
  delayMs,
  fallback,
  children,
}: {
  url: string;
  delayMs?: number;
  fallback: ReactNode;
  children: (data: T) => ReactNode;
}) {
  const fetcher = useFetcher();
  const anchor = useRef<HTMLDivElement>(null);
  const loadedUrl = useRef<string | null>(null);

  useEffect(() => {
    if (loadedUrl.current === url) return;

    if (delayMs !== undefined) {
      const timer = setTimeout(() => {
        loadedUrl.current = url;
        void fetcher.load(url);
      }, delayMs);
      return () => clearTimeout(timer);
    }

    const el = anchor.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && loadedUrl.current !== url) {
          loadedUrl.current = url;
          observer.disconnect();
          void fetcher.load(url);
        }
      },
      { rootMargin: "100% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [delayMs, fetcher.load, url]);

  if (fetcher.data !== undefined) return <>{children(fetcher.data as T)}</>;
  return <div ref={anchor}>{fallback}</div>;
}
