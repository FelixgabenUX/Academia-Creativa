export function formatPrice(price: number | null, offerPrice: number | null) {
  const effective = offerPrice ?? price ?? 0;
  if (effective === 0) return "Gratis";
  return new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(effective);
}

export function formatMinutes(minutes: number | null) {
  if (!minutes) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`;
}
