const egp = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatEGP(piasters: number): string {
  return `E£ ${egp.format(piasters / 100)}`;
}

export function parseEGP(input: string): number | null {
  const clean = input.replace(/[,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

export function toEGPInput(piasters: number | null | undefined): string {
  return piasters === null || piasters === undefined ? "" : String(piasters / 100);
}
