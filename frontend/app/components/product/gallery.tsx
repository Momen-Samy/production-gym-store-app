import type { ProductDetail } from "@ox/backend/contracts";
import { useState } from "react";
import { cn } from "~/lib/utils";

export function Gallery({ images }: { images: ProductDetail["images"] }) {
  const [index, setIndex] = useState(0);
  const current = images[index] ?? images[0];
  if (!current) return null;

  const verticalThumbs = images.length > 6 ? images.slice(0, 5) : images;
  const bottomThumbs = images.length > 6 ? images.slice(5) : [];

  const renderThumb = (image: ProductDetail["images"][number], i: number, className?: string) => (
    <li key={image.url} className={className}>
      <button
        type="button"
        aria-label={`Show image ${i + 1}`}
        aria-pressed={i === index}
        onClick={() => setIndex(i)}
        className={cn(
          "bg-surface focus-visible:ring-ring/50 block aspect-[5/6] w-full overflow-hidden rounded-[4px] border-2 transition-all outline-none focus-visible:ring-3",
          i === index
            ? "border-brand opacity-100"
            : "hover:border-line border-transparent opacity-70 hover:opacity-100",
        )}
      >
        <img
          src={image.url}
          alt=""
          width={200}
          height={240}
          loading="lazy"
          className="size-full object-cover"
        />
      </button>
    </li>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 md:flex-row-reverse md:items-start md:gap-4">
        <div className="bg-surface relative aspect-square w-full min-w-0 flex-1 overflow-hidden rounded-[10px]">
          <img
            src={current.url}
            alt={current.alt}
            width={900}
            height={900}
            fetchPriority="high"
            className="absolute inset-0 size-full object-cover"
          />
        </div>
        {images.length > 1 && (
          <>
            <ul className="grid grid-cols-4 gap-3 md:hidden">
              {images.map((image, i) => renderThumb(image, i))}
            </ul>
            <ul className="hidden md:flex md:w-20 md:shrink-0 md:flex-col md:gap-3">
              {verticalThumbs.map((image, i) => renderThumb(image, i))}
            </ul>
          </>
        )}
      </div>
      {bottomThumbs.length > 0 && (
        <ul className="hidden md:flex md:flex-wrap md:gap-3">
          {bottomThumbs.map((image, i) => renderThumb(image, i + 5, "md:w-20"))}
        </ul>
      )}
    </div>
  );
}
