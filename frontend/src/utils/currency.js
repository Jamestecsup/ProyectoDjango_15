const priceFormatter = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
});

export function formatCurrency(value) {
  return priceFormatter.format(Number(value) || 0);
}
