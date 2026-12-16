import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { FeaturedReview } from "@ox/backend/contracts";
import { Link } from "react-router";
import { Container } from "~/components/layout/container";
import { SectionTitle } from "~/components/layout/section-title";
import { Stars } from "~/components/product/stars";
import { ScrollRow, useScrollRow } from "~/components/store/scroll-row";
import { Button } from "~/components/ui/button";

const reviewSlot =
  "w-[78%] shrink-0 snap-start sm:w-[calc((100%-2rem)/2.5)] md:w-[calc((100%-3rem)/3)] lg:w-[calc((100%-4.5rem)/4)]";

export function ReviewStrip({ reviews }: { reviews: FeaturedReview[] }) {
  const row = useScrollRow();
  const { scroll } = row;

  return (
    <section aria-labelledby="reviews-title" className="py-16 md:py-24">
      <Container>
        <div className="flex items-end justify-between gap-6">
          <SectionTitle id="reviews-title">What lifters say</SectionTitle>
          <div className="hidden gap-2 md:flex">
            <ArrowButton label="Previous reviews" onClick={() => scroll(-1)}>
              <HugeiconsIcon icon={ArrowLeft01Icon} />
            </ArrowButton>
            <ArrowButton label="Next reviews" onClick={() => scroll(1)}>
              <HugeiconsIcon icon={ArrowRight01Icon} />
            </ArrowButton>
          </div>
        </div>

        <ScrollRow
          label="Reviews"
          arrows="none"
          controller={row}
          trackClassName="pb-0"
          className="mt-8"
        >
          {reviews.map((review) => (
            <li key={review.id} className={reviewSlot}>
              <ReviewCard review={review} />
            </li>
          ))}
        </ScrollRow>
      </Container>
    </section>
  );
}

function ReviewCard({ review }: { review: FeaturedReview }) {
  return (
    <figure className="flex flex-col gap-3">
      <img
        src={review.image}
        alt={`${review.authorName}'s ${review.productName}`}
        width={640}
        height={640}
        loading="lazy"
        className="aspect-square w-full rounded-2xl object-cover"
      />
      <Stars rating={review.rating} />
      <blockquote className="line-clamp-2 min-h-14 text-lg leading-7 break-words">
        “{review.body}”
      </blockquote>
      <figcaption className="text-muted-foreground text-base break-words">
        <span className="text-foreground font-semibold">{review.authorName}</span>
        {" · "}
        <Link
          to={`/products/${review.productSlug}`}
          className="hover:text-foreground underline-offset-4 transition-colors hover:underline"
        >
          {review.productName}
        </Link>
      </figcaption>
    </figure>
  );
}

function ArrowButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Button variant="outline" size="icon" aria-label={label} onClick={onClick}>
      {children}
    </Button>
  );
}
