export const toNumber = (v: string | number | null | undefined): number =>
  v === null || v === undefined ? 0 : Number(v);

export const toMoney = (v: number): string => v.toFixed(2);

/** The price charged: the discounted price only when it is a real reduction (above 0, below the price). */
export const effectivePrice = (
  price: string | number,
  after: string | number | null,
): number => {
  const full = Number(price);
  if (after === null || after === undefined) return full;
  const discounted = Number(after);
  return discounted > 0 && discounted < full ? discounted : full;
};
