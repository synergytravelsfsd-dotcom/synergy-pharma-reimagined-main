export function normalizePkMobile(input: string): string | null {
  const digits = String(input || "").replace(/\D/g, "");
  if (!digits) return null;
  let national = digits;
  if (national.startsWith("92")) national = national.slice(2);
  if (national.startsWith("0")) national = national.slice(1);
  if (!/^3\d{9}$/.test(national)) return null;
  return `92${national}`;
}

export function formatPkMobile(normalized: string): string {
  const national = normalized.startsWith("92") ? normalized.slice(2) : normalized;
  return `0${national.slice(0, 3)} ${national.slice(3)}`;
}
