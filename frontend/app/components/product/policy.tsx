import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "~/components/ui/accordion";

const ARABIC_POLICY_LABELS: Record<string, string> = {
  return: "الاسترجاع",
  exchange: "الاستبدال",
};

export function Policy({ items }: { items: { name: string; value: string }[] }) {
  if (items.length === 0) return null;

  return (
    <Accordion dir="rtl" className="text-right">
      <AccordionItem value="policy">
        <AccordionTrigger className="text-right">سياسة الاسترجاع والاستبدال</AccordionTrigger>
        <AccordionContent className="text-right">
          <ul className="flex flex-col gap-3">
            {items.map((item) => {
              const label = ARABIC_POLICY_LABELS[item.name.toLowerCase()] ?? item.name;
              return (
                <li key={item.name} className="whitespace-pre-line">
                  <span className="text-foreground font-semibold">{label}:</span> {item.value}
                </li>
              );
            })}
          </ul>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
