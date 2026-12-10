const COP = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0
});

/** `9000` → `$ 9.000`. La API envía pesos enteros. */
export function formatCop(amount: number | null | undefined): string {
  return amount == null ? '' : COP.format(amount);
}
