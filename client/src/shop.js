// İndirim sistemi:
// - Gün 5 kesin indirim
// - Ayrıca rastgele bazı günler indirim
// - İndirim yüzdesi random (10-30 arası)

export function generateDiscountDays() {
  const set = new Set([5]);
  // 1..30 arası rastgele 6 gün daha
  for (let i = 0; i < 6; i++) {
    const d = 1 + Math.floor(Math.random() * 30);
    set.add(d);
  }
  return set;
}

export function computeDiscountForDay(day, discountDaysSet) {
  if (!discountDaysSet.has(day)) return null;
  const pct = 10 + Math.floor(Math.random() * 21); // 10..30
  const reason = day === 5 ? "5. Gün İndirimi" : "Sürpriz İndirim";
  return { pct, reason };
}

export function priceWithDiscount(basePrice, discount) {
  if (!discount) return basePrice;
  const p = Math.round(basePrice * (100 - discount.pct) / 100);
  return Math.max(0, p);
}