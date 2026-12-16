import { cartQuoteBody } from "@ox/backend/contracts";
import { data, redirect } from "react-router";
import { QUOTE_ERROR } from "~/lib/cart";
import { quoteCart } from "~/lib/cart.server";
import type { Route } from "./+types/cart.quote";

export async function action({ request }: Route.ActionArgs) {
  const parsed = cartQuoteBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return data({ error: QUOTE_ERROR }, { status: 400 });
  try {
    return { quote: await quoteCart(request, parsed.data) };
  } catch {
    return data({ error: QUOTE_ERROR }, { status: 500 });
  }
}

export function loader() {
  return redirect("/");
}
