export function formatIdr(value: string, locale = "id-ID") {
  const separator = locale === "en-US" ? " " : "";
  return `Rp${separator}${new Intl.NumberFormat(locale).format(BigInt(value))}`;
}
