import { type CartQuote, type CartQuoteLine, MAX_CART_QUANTITY } from "@ox/backend/contracts";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";

export type QuoteResult = { quote: CartQuote } | { error: string };

export const quoteOf = (result: QuoteResult | undefined): CartQuote | null =>
  result && "quote" in result ? result.quote : null;

export const QUOTE_ERROR = "Couldn't load your cart";

export type CartItem = {
  variantId: string;
  productId?: string;
  quantity: number;
};

const STORAGE_KEY = "ox-cart";
const EMPTY: CartItem[] = [];

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedItems: CartItem[] = EMPTY;

function parse(raw: string | null): CartItem[] {
  if (!raw) return EMPTY;
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return EMPTY;
    return value.filter(
      (item): item is CartItem =>
        typeof item?.variantId === "string" &&
        item.variantId.length > 0 &&
        (item.productId === undefined || typeof item.productId === "string") &&
        Number.isInteger(item?.quantity) &&
        item.quantity > 0,
    );
  } catch {
    return EMPTY;
  }
}

function getSnapshot(): CartItem[] {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedItems = parse(raw);
  }
  return cachedItems;
}

const getServerSnapshot = () => EMPTY;

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function write(items: CartItem[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  for (const listener of listeners) listener();
}

type CartContextValue = {
  items: CartItem[];
  count: number;
  add: (variantId: string, quantity: number, productId?: string) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
  open: boolean;
  setOpen: (open: boolean) => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const items = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [open, setOpen] = useState(false);

  const add = useCallback((variantId: string, quantity: number, productId?: string) => {
    const current = getSnapshot();
    const existing = current.find((i) => i.variantId === variantId);
    const next = existing
      ? current.map((i) =>
          i === existing
            ? {
                ...i,
                productId: i.productId ?? productId,
                quantity: Math.min(i.quantity + quantity, MAX_CART_QUANTITY),
              }
            : i,
        )
      : [
          ...current,
          {
            variantId,
            ...(productId ? { productId } : {}),
            quantity: Math.min(quantity, MAX_CART_QUANTITY),
          },
        ];
    write(next);
  }, []);

  const setQuantity = useCallback((variantId: string, quantity: number) => {
    const clamped = Math.min(Math.max(quantity, 1), MAX_CART_QUANTITY);
    write(getSnapshot().map((i) => (i.variantId === variantId ? { ...i, quantity: clamped } : i)));
  }, []);

  const remove = useCallback((variantId: string) => {
    write(getSnapshot().filter((i) => i.variantId !== variantId));
  }, []);

  const clear = useCallback(() => write([]), []);

  const value = useMemo(
    () => ({
      items,
      count: items.reduce((sum, i) => sum + i.quantity, 0),
      add,
      setQuantity,
      remove,
      clear,
      open,
      setOpen,
    }),
    [items, add, setQuantity, remove, clear, open],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used inside <CartProvider>");
  return value;
}

export function lineProblemText(line: CartQuoteLine) {
  if (line.problem === "out_of_stock") return "Sold out";
  if (line.problem === "not_enough_stock") return `Only ${line.stock} left`;
  if (line.problem === "unavailable") return "No longer available";
  return null;
}

export function useQuoteLines(quote: CartQuote | null | undefined): CartQuoteLine[] {
  const { items } = useCart();
  return useMemo(
    () =>
      items.flatMap((item) => {
        const line = quote?.lines.find((l) => l.variantId === item.variantId);
        return line ? [{ ...line, quantity: item.quantity }] : [];
      }),
    [items, quote],
  );
}
