import {
  isRouteErrorResponse,
  Link,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";
import { Button } from "~/components/ui/button";
import { LOGO_URL } from "~/lib/assets";
import { NOINDEX } from "~/lib/seo";
import { getSiteUrl } from "~/lib/site.server";
import { storeTitle } from "~/lib/store-info";
import type { Route } from "./+types/root";
import "./app.css";

export const links: Route.LinksFunction = () => [
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Inter:wght@100..900&display=swap",
  },
  { rel: "icon", href: LOGO_URL, type: "image/svg+xml", sizes: "any" },
];

export function loader({ request }: Route.LoaderArgs) {
  return { siteUrl: getSiteUrl(request) };
}

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#111111" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  const title = notFound ? "Page not found" : "Something went wrong";
  const details = notFound
    ? "This page doesn't exist or has moved."
    : "Please try again in a moment.";
  const stack = import.meta.env.DEV && error instanceof Error ? error.stack : undefined;

  return (
    <main className="bg-background text-foreground flex min-h-screen flex-col items-center justify-center gap-6 px-4 py-16 text-center">
      <title>{storeTitle(title)}</title>
      <meta name="robots" content={NOINDEX} />
      {notFound ? (
        <p className="font-heading text-brand text-7xl leading-none font-semibold md:text-9xl">
          404
        </p>
      ) : null}
      <div className="flex flex-col items-center gap-3">
        <h1 className="font-heading text-3xl leading-tight font-semibold text-balance uppercase md:text-4xl">
          {title}
        </h1>
        <p className="text-muted-foreground max-w-md text-lg">{details}</p>
      </div>
      <Button nativeButton={false} render={<Link to="/" />} size="lg">
        Back to home
      </Button>
      {stack ? (
        <pre className="bg-surface w-full max-w-3xl overflow-x-auto rounded-lg p-4 text-left text-base">
          <code>{stack}</code>
        </pre>
      ) : null}
    </main>
  );
}
