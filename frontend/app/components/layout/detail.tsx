import { Item, ItemContent, ItemDescription, ItemTitle } from "~/components/ui/item";

export function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Item size="sm" className="px-0" render={<li />}>
      <ItemContent>
        <ItemDescription>{label}</ItemDescription>
        <ItemTitle className="line-clamp-none w-full break-words">{children}</ItemTitle>
      </ItemContent>
    </Item>
  );
}
