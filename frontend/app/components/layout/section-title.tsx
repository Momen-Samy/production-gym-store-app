import { cn } from "~/lib/utils";

export function SectionTitle({
  children,
  id,
  as: Tag = "h2",
  className,
}: {
  children: React.ReactNode;
  id?: string;
  as?: "h1" | "h2" | "h3";
  className?: string;
}) {
  return (
    <Tag
      id={id}
      className={cn(
        "font-heading text-3xl leading-tight font-[700] uppercase md:text-4xl",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
