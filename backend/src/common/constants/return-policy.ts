export interface ReturnPolicyItem {
  name: string;
  value: string;
}

/** The parts of the store settings the return policy text depends on; `exchangeFee` is piasters. */
export interface ReturnPolicySettings {
  exchangeWindowDays: number;
  exchangeFee: number;
  returnPolicyText?: string | null;
  exchangePolicyText?: string | null;
}

export const DEFAULT_RETURN_POLICY_TEXT =
  "We offer returns or refunds only for manufacturing defects or product faults.";

function formatEgp(piasters: number): string {
  const egp = piasters / 100;
  return Number.isInteger(egp) ? String(egp) : egp.toFixed(2);
}

function exchangeText({ exchangeWindowDays, exchangeFee }: ReturnPolicySettings): string {
  if (exchangeWindowDays <= 0) {
    return "Exchanges are not available.";
  }
  const window = `within ${exchangeWindowDays} ${exchangeWindowDays === 1 ? "day" : "days"} of delivery`;
  const fee =
    exchangeFee > 0
      ? `with a ${formatEgp(exchangeFee)} EGP service fee to cover handling and reshipping`
      : "free of charge";
  return `Exchanges are accepted for sizing issues only, ${window}, ${fee}.`;
}

/** Return policy shown on every product and bundle, built from the store settings. */
export function buildReturnPolicy(settings: ReturnPolicySettings): ReturnPolicyItem[] {
  const customReturn = settings.returnPolicyText?.trim();
  const customExchange = settings.exchangePolicyText?.trim();
  return [
    { name: "return", value: customReturn || DEFAULT_RETURN_POLICY_TEXT },
    { name: "Exchange", value: customExchange || exchangeText(settings) },
  ];
}
