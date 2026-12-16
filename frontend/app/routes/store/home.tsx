import {
  DeliveryTruck01Icon,
  Money04Icon,
  RulerIcon,
  ShieldCheckIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ProductListItem, PublicSettings } from "@ox/backend/contracts";
import { useEffect, useState } from "react";
import { Link, redirect, useRouteLoaderData } from "react-router";
import { Container } from "~/components/layout/container";
import { SectionTitle } from "~/components/layout/section-title";
import { LazySection } from "~/components/store/lazy-section";
import { ProductCard } from "~/components/store/product-card";
import { ReviewStrip } from "~/components/store/review-strip";
import { StoreRouteError } from "~/components/store/route-error";
import { bundleSlot, productSlot, ScrollRow } from "~/components/store/scroll-row";
import { Button } from "~/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "~/components/ui/card";
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "~/components/ui/empty";
import { Skeleton } from "~/components/ui/skeleton";
import { HERO_URL, LOGO_URL, WHY_OX_URL } from "~/lib/assets";
import { usePublicSettings } from "~/lib/public-settings";
import { jsonLd, seoMeta, siteUrlOf } from "~/lib/seo";
import { getSession } from "~/lib/session.server";
import { STORE_NAME } from "~/lib/store-info";
import type { HomeSectionData } from "../home-section";
import type { Route } from "./+types/home";

export function meta({ matches }: Route.MetaArgs) {
  const siteUrl = siteUrlOf(matches);
  const settings = (
    matches.find((m) => m?.id === "routes/store/layout")?.loaderData as
      | { settings?: PublicSettings }
      | undefined
  )?.settings;
  const sameAs = (settings?.socialLinks ?? []).map((link) => link.url);
  return seoMeta({
    siteUrl,
    path: "/",
    title: `${STORE_NAME} | Gym gear built for heavy lifting`,
    fullTitle: true,
    extra: [
      jsonLd({
        "@context": "https://schema.org",
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: STORE_NAME,
        url: siteUrl,
        logo: settings?.logoUrl || LOGO_URL,
        areaServed: "EG",
        ...(sameAs.length > 0 ? { sameAs } : {}),
        ...(settings?.email ? { email: settings.email } : {}),
      }),
      jsonLd({
        "@context": "https://schema.org",
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: STORE_NAME,
        url: siteUrl,
        inLanguage: "en-EG",
        publisher: { "@id": `${siteUrl}/#organization` },
      }),
    ],
  });
}

export async function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const session = await getSession(request);
  if (session?.user.role === "admin" && url.searchParams.get("view") !== "store") {
    throw redirect("/admin");
  }
  return null;
}

type Section<K extends HomeSectionData["section"]> = Extract<HomeSectionData, { section: K }>;

export default function Home() {
  const layoutData = useRouteLoaderData("routes/store/layout") as
    | { cacheVersion?: number }
    | undefined;
  const cacheVersion = layoutData?.cacheVersion ?? 1;

  return (
    <>
      <Hero />
      <LazySection<Section<"products">>
        url={`/home/products?v=${cacheVersion}`}
        delayMs={100}
        fallback={<RowSkeleton id="products" title="Products" slot={productSlot} />}
      >
        {({ products }) => <Products products={products} />}
      </LazySection>
      <div className="relative flex h-40 w-full flex-col items-start gap-8 bg-linear-to-r from-[#220000] to-[#8F0302] py-10"></div>
      <LazySection<Section<"bundles">>
        url={`/home/bundles?v=${cacheVersion}`}
        delayMs={200}
        fallback={<RowSkeleton id="bundles" title="Bundles" slot={bundleSlot} />}
      >
        {({ products }) => (products.length > 0 ? <Bundles bundles={products} /> : null)}
      </LazySection>
      <LazySection<Section<"reviews">>
        url={`/home/reviews?v=${cacheVersion}`}
        delayMs={300}
        fallback={<div className="h-px" />}
      >
        {({ reviews }) => (reviews.length > 0 ? <ReviewStrip reviews={reviews} /> : null)}
      </LazySection>
      <WhyOx />
    </>
  );
}

function RowSkeleton({ id, title, slot }: { id: string; title: string; slot: string }) {
  return (
    <section id={id} aria-busy className="scroll-mt-16 bg-[#f6f5f5] py-16 md:py-24">
      <Container>
        <SectionTitle>{title}</SectionTitle>
        <ul className="mt-12 flex gap-4 overflow-hidden md:gap-6">
          {[0, 1, 2, 3, 4].map((i) => (
            <li key={i} className={slot}>
              <Skeleton
                className={
                  id === "products"
                    ? "h-[375px] w-[260px] rounded-xl"
                    : "h-[370px] w-full rounded-xl"
                }
              />
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

function Hero() {
  const { heroImages } = usePublicSettings();
  const images = heroImages.length > 0 ? heroImages : [HERO_URL];
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (images.length <= 1) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % images.length);
    }, 5000);
    return () => window.clearInterval(id);
  }, [images.length]);

  const currentIndex = activeIndex < images.length ? activeIndex : 0;

  return (
    <section className="dark bg-background relative isolate overflow-hidden">
      {images.map((src, index) => (
        <img
          key={src}
          src={src}
          alt=""
          width={1920}
          height={1080}
          fetchPriority={index === 0 ? "high" : undefined}
          className={`absolute inset-0 -z-10 size-full object-cover object-[65%_center] transition-opacity duration-700 ${
            index === currentIndex ? "opacity-100" : "opacity-0"
          }`}
        />
      ))}
      <Container className="flex min-h-125 flex-col items-center justify-center gap-6 py-16 text-center md:min-h-170 md:py-24">
        <h1 className="text-5xl leading-none font-bold text-white sm:text-7xl md:text-[100px]">
          UNIQUE
        </h1>
        <Button render={<Link to="/products" />} nativeButton={false} size="lg" className="w-fit">
          Shop now
        </Button>
      </Container>
      {images.length > 1 ? (
        <div className="absolute inset-x-0 bottom-5 z-10 flex justify-center gap-2">
          {images.map((src, index) => (
            <button
              key={src}
              type="button"
              aria-label={`Show hero image ${index + 1}`}
              aria-current={index === currentIndex ? "true" : undefined}
              onClick={() => setActiveIndex(index)}
              className={`h-2 rounded-full transition-all ${
                index === currentIndex ? "w-6 bg-white" : "w-2 bg-white/50 hover:bg-white/80"
              }`}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}

function Products({ products }: { products: ProductListItem[] }) {
  return (
    <section id="products" className="scroll-mt-16 bg-[#f6f5f5] py-16 md:py-24">
      <Container>
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <SectionTitle>Products</SectionTitle>
          <Button variant="outline" render={<Link to="/products" />} nativeButton={false}>
            View all
          </Button>
        </div>

        {products.length > 0 ? (
          <ScrollRow label="Products" className="mt-12">
            {products.map((product) => (
              <li key={product.slug} className={productSlot}>
                <ProductCard product={product} />
              </li>
            ))}
          </ScrollRow>
        ) : (
          <Empty className="mt-12 border">
            <EmptyHeader>
              <EmptyTitle>Nothing here yet</EmptyTitle>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" render={<Link to="/products" />} nativeButton={false}>
                See all products
              </Button>
            </EmptyContent>
          </Empty>
        )}
      </Container>
    </section>
  );
}

function Bundles({ bundles }: { bundles: ProductListItem[] }) {
  return (
    <section id="bundles" className="scroll-mt-16 bg-[#f6f5f5] py-16 md:py-24">
      <Container>
        <SectionTitle>Bundles</SectionTitle>
        <ScrollRow label="Bundles" className="mt-12">
          {bundles.map((product) => (
            <li key={product.slug} className={bundleSlot}>
              <ProductCard product={product} wide />
            </li>
          ))}
        </ScrollRow>
      </Container>
    </section>
  );
}

function useReasons() {
  return [
    {
      icon: ShieldCheckIcon,
      title: "Fair Pricing",
      body: "Real value for money built for serious lifters and everyday gym-goers.",
    },
    {
      icon: Money04Icon,
      title: "High Quality",
      body: "Carefully selected materials and durable stitching you can rely on.",
    },
    {
      icon: DeliveryTruck01Icon,
      title: "Continuous Improvement",
      body: "We keep refining materials and details based on real training feedback.",
    },
    {
      icon: RulerIcon,
      title: `Heavy-Duty Durability`,
      body: `Made to handle tough sessions, heavy loads, and daily wear without giving up.`,
    },
  ];
}

function WhyOx() {
  const { whyOxImage, whyOxItems } = usePublicSettings();
  const defaultReasons = useReasons();
  const hasCustom = whyOxItems.length > 0;
  const sectionImage = whyOxImage || WHY_OX_URL;

  return (
    <section className="bg-[#ffffff] py-16 md:py-24">
      <Container className="grid gap-8 md:grid-cols-2 lg:gap-12">
        <div className="relative order-last aspect-4/3 overflow-hidden rounded-2xl md:order-first md:aspect-auto">
          <img
            src={sectionImage}
            alt="Lifter tightening an OX wrist wrap"
            width={900}
            height={1200}
            loading="lazy"
            className="absolute inset-0 size-full object-contain"
          />
        </div>
        <div className="flex flex-col">
          <SectionTitle className="text-center md:text-left">Why OX</SectionTitle>
          <ul className="mt-8 grid flex-1 gap-4 sm:grid-cols-2">
            {hasCustom
              ? whyOxItems.map((item) => (
                  <li key={`${item.title}-${item.iconUrl}`} className="flex">
                    <Card className="bg-background w-full ring-0">
                      <CardHeader className="justify-items-center text-center md:justify-items-start md:text-left">
                        {item.iconUrl ? (
                          <img
                            src={item.iconUrl}
                            alt=""
                            width={36}
                            height={36}
                            aria-hidden="true"
                            className="size-9 object-contain"
                          />
                        ) : null}
                        <CardTitle className="text-lg">{item.title}</CardTitle>
                        <CardDescription>{item.description}</CardDescription>
                      </CardHeader>
                    </Card>
                  </li>
                ))
              : defaultReasons.map(({ icon, title, body }) => (
                  <li key={title} className="flex">
                    <Card className="bg-background w-full ring-0">
                      <CardHeader className="justify-items-center text-center md:justify-items-start md:text-left">
                        <HugeiconsIcon
                          icon={icon}
                          className="text-brand size-9"
                          strokeWidth={1.5}
                          aria-hidden
                        />
                        <CardTitle className="text-lg">{title}</CardTitle>
                        <CardDescription>{body}</CardDescription>
                      </CardHeader>
                    </Card>
                  </li>
                ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}

export function ErrorBoundary() {
  return <StoreRouteError message="Couldn't load the store" />;
}
