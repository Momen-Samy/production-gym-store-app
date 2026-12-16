import { SectionTitle } from "./section-title";

export function PageHeader({
  title,
  action,
  as = "h1",
}: {
  title: React.ReactNode;
  action?: React.ReactNode;
  as?: "h1" | "h2";
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <SectionTitle as={as} className="min-w-0 break-words">
        {title}
      </SectionTitle>
      {action}
    </div>
  );
}
