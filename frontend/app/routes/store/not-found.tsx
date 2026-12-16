import { data, Link } from "react-router";
import { Container } from "~/components/layout/container";
import { Button } from "~/components/ui/button";
import { HERO_URL } from "~/lib/assets";
import { noindexMeta } from "~/lib/seo";
import type { Route } from "./+types/not-found";

export function meta(_: Route.MetaArgs) {
  return noindexMeta("Page not found");
}

export function loader() {
  return data(null, { status: 404 });
}

export default function NotFound() {
  return (
    <section className="dark bg-background text-foreground relative isolate overflow-hidden">
      <img
        src={HERO_URL}
        alt=""
        width={1920}
        height={1080}
        className="absolute inset-0 -z-10 size-full object-cover object-[65%_center]"
      />
      <div className="bg-background/85 absolute inset-0 -z-10" />

      <Container className="flex min-h-[480px] flex-col items-center justify-center gap-6 py-16 text-center md:min-h-[600px] md:py-24">
        <p className="font-heading text-brand text-7xl leading-none font-semibold md:text-9xl">
          404
        </p>
        <div className="flex flex-col items-center gap-3">
          <h1 className="font-heading text-3xl leading-tight font-semibold text-balance uppercase md:text-4xl">
            Page not found
          </h1>
          <p className="text-muted-foreground max-w-md text-lg">
            This page doesn't exist or has moved.
          </p>
        </div>
        <div className="flex flex-col items-center gap-4">
          <Button render={<Link to="/products" />} nativeButton={false}>
            Shop all products
          </Button>
          <Button render={<Link to="/" />} nativeButton={false} variant="ghost">
            Home
          </Button>
        </div>
      </Container>
    </section>
  );
}
