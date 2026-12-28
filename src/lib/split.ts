export interface Person {
  id: string;
  name: string;
  color: string;
}

export interface BillItem {
  id: string;
  name: string;
  price: number;
  taxPct?: number;
  isAlcohol?: boolean;
  shares: Record<string, number>;
}

export interface BillTaxLine {
  label: string;
  rate?: number | null;
  amount: number;
  kind: 'gst' | 'vat' | 'service' | 'discount' | 'other';
}

export interface BillVerification {
  printedSubtotal?: number | null;
  printedTotal?: number | null;
  foodTaxPct?: number | null;
  alcoholTaxPct?: number | null;
  taxLines: BillTaxLine[];
}

export interface TaxRateBucket {
  rate: number;
  label: string;
  taxableAmount: number;
  taxAmount: number;
  itemCount: number;
}

export interface PersonTaxDetail {
  rate: number;
  label: string;
  taxableAmount: number;
  taxAmount: number;
}

export interface PersonItemBreakdown {
  itemName: string;
  weight: number;
  totalWeight: number;
  rawAmount: number;
  taxPct: number;
  taxAmount: number;
  isAlcohol?: boolean;
}

export interface PersonResult {
  person: Person;
  raw: number;
  taxAmount: number;
  taxedTotal: number;
  taxDetails: PersonTaxDetail[];
  pct: number;
  final: number;
  diff: number;
  items: PersonItemBreakdown[];
}

export interface SplitSummary {
  subtotalAll: number;
  taxedSubtotalAll: number;
  totalTax: number;
  hasItemTaxes: boolean;
  taxBreakdown: TaxRateBucket[];
  assignedSubtotal: number;
  unassignedItems: BillItem[];
  paid: number;
  factor: number;
  precision: 1 | 100;
  results: PersonResult[];
  finalSum: number;
}

// Harmonious watercolor-first palette:
// - color: high-contrast ink for labels, borders & progress bars
// - wash: luminous pastel tuned to harmonize with every other person on warm paper (#FDFCFA)
// - tint: soft background for person tiles
export const PERSON_PALETTE = [
  {
    color: '#2563EB',
    darkColor: '#60A5FA',
    wash: '#C7DFFE',
    darkWash: '#1E2D4D',
    tint: '#EFF6FF',
    darkTint: '#192234',
  }, // Cobalt Sky
  {
    color: '#E11D48',
    darkColor: '#FB7185',
    wash: '#FECDD6',
    darkWash: '#451E28',
    tint: '#FFF1F2',
    darkTint: '#311A21',
  }, // Coral Rose
  {
    color: '#0D9488',
    darkColor: '#2DD4BF',
    wash: '#B2F5EA',
    darkWash: '#173534',
    tint: '#F0FDFA',
    darkTint: '#162727',
  }, // Mint Seafoam
  {
    color: '#D97706',
    darkColor: '#FBBF24',
    wash: '#FDE7A6',
    darkWash: '#423015',
    tint: '#FFFBEB',
    darkTint: '#2E2314',
  }, // Warm Apricot
  {
    color: '#7C3AED',
    darkColor: '#A78BFA',
    wash: '#DDD6FE',
    darkWash: '#30224A',
    tint: '#F5F3FF',
    darkTint: '#241C34',
  }, // Soft Iris
  {
    color: '#0284C7',
    darkColor: '#38BDF8',
    wash: '#BAE6FD',
    darkWash: '#163144',
    tint: '#F0F9FF',
    darkTint: '#152531',
  }, // Glacier Blue
  {
    color: '#C026D3',
    darkColor: '#E879F9',
    wash: '#F5D0FE',
    darkWash: '#3F1D47',
    tint: '#FDF4FF',
    darkTint: '#2D1A32',
  }, // Orchid Bloom
  {
    color: '#16A34A',
    darkColor: '#4ADE80',
    wash: '#BBF7D0',
    darkWash: '#183623',
    tint: '#F0FDF4',
    darkTint: '#16281D',
  }, // Spring Mint
] as const;

export const PERSON_COLORS = PERSON_PALETTE.map((p) => p.color);

export function tintForColor(color: string): string {
  return PERSON_PALETTE.find((p) => p.color === color)?.tint ?? '#F5F4F0';
}

export function darkTintForColor(color: string): string {
  const entry = PERSON_PALETTE.find((p) => p.color === color);
  if (entry) return entry.darkTint;
  return `color-mix(in srgb, ${color} 18%, #1B1A18)`;
}

export function darkColorForColor(color: string): string {
  const entry = PERSON_PALETTE.find((p) => p.color === color);
  if (entry) return entry.darkColor;
  return `color-mix(in srgb, ${color} 68%, #FFFFFF)`;
}

export function washForColor(color: string): string {
  const entry = PERSON_PALETTE.find((p) => p.color === color);
  if (entry) return entry.wash;
  return `color-mix(in srgb, ${color} 24%, #FDFCFA)`;
}

export function darkWashForColor(color: string): string {
  const entry = PERSON_PALETTE.find((p) => p.color === color);
  if (entry) return entry.darkWash;
  return `color-mix(in srgb, ${color} 30%, #21201D)`;
}

export function formatINR(n: number, decimals = 0): string {
  const val = Number.isFinite(n) ? n : 0;
  return (
    '₹' +
    val.toLocaleString('en-IN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  );
}

const NON_ALCOHOL_OVERRIDE_RE =
  /\b(virgin|non[-\s]?alcoholic|zero\s*%|0%|mocktail|add\s+(?:soda|sprite|coke|cola|tonic|ginger|water|ice|lime)|mineral\s*water|packaged\s*water)\b/i;

const ALCOHOL_ITEM_RE =
  /\b(30\s*ml|45\s*ml|60\s*ml|90\s*ml|180\s*ml|330\s*ml|500\s*ml|650\s*ml|750\s*ml|pint|pitcher|tower|draught|draft|peg|shot|shots|liquor|alcohol|beer|lager|pale\s*ale|wheat\s*ale|craft\s*ale|ipa|stout|cider|whisky|whiskey|scotch|bourbon|single\s*malt|rum|vodka|gin|tequila|mezcal|brandy|cognac|wine|sangria|champagne|prosecco|cocktail|mojito|margarita|martini|negroni|old\s*fashioned|whiskey\s*sour|whisky\s*sour|daiquiri|cosmopolitan|aperol|spritz|liit|long\s*island|gin\s*&\s*tonic|g&t|mimosa|bellini|paloma|caipirinha|michelada|jagerbomb|kamikaze|b-?52|kingfisher|bira|hoegaarden|budweiser|corona|heineken|carlsberg|tuborg|simba|white\s*owl|amstel|stella\s*artois|asahi|peroni|guinness|absolut|smirnoff|grey\s*goose|belvedere|ketel\s*one|ciroc|sky+y|havana\s*club|bacardi|old\s*monk|captain\s*morgan|malibu|jameson|jack\s*daniel'?s?|jim\s*beam|johnnie\s*walker|black\s*label|red\s*label|double\s*black|chivas|ballantine'?s?|glenfiddich|glenlivet|glenn?morangie|macallan|monkey\s*shoulder|talisker|lagavulin|laphroaig|teacher'?s?|100\s*pipers|black\s*dog|vat\s*69|blenders\s*pride|antiquity|signature|royal\s*stag|indri|amrut|paul\s*john|tanqueray|bombay\s*sapphire|hendrick'?s?|beefeater|gordon'?s?|greater\s*than|hapusa|jaisalmer|stranger\s*&\s*sons|malfy|roku|jose\s*cuervo|patron|don\s*julio|camino|sauza|olmeca|jagermeister|baileys|kahlua|cointreau|campari|sula|fratelli|jacob'?s?\s*creek|york|grover|krsma|chandon|moet)\b/i;

export function isLikelyAlcoholItem(name: string): boolean {
  const cleaned = name.replace(/\s*\(x\d+\)\s*$/i, '').trim();
  if (!cleaned) return false;
  if (NON_ALCOHOL_OVERRIDE_RE.test(cleaned)) return false;
  return ALCOHOL_ITEM_RE.test(cleaned);
}

export function inferBillTaxRates(items: BillItem[]): {
  foodTaxPct: number;
  alcoholTaxPct: number;
} {
  const rates = items
    .map((it) => Number(it.taxPct) || 0)
    .filter((t) => t > 0);
  if (rates.length === 0) return { foodTaxPct: 0, alcoholTaxPct: 0 };
  const unique = Array.from(new Set(rates)).sort((a, b) => a - b);
  const foodTaxPct = unique[0] ?? 5;
  const alcoholTaxPct = unique.length > 1 ? unique[unique.length - 1] : Math.max(10, foodTaxPct);
  return { foodTaxPct, alcoholTaxPct };
}

function taxLabelForRate(rate: number, hasMultipleRates: boolean): string {
  const cleanRate = Number(rate.toFixed(2));
  if (cleanRate > 5) return `${cleanRate}% VAT`;
  if (hasMultipleRates || Math.abs(cleanRate - 5) < 0.05) return `${cleanRate}% GST`;
  return `${cleanRate}% Tax`;
}

export function computeSplit(
  people: Person[],
  items: BillItem[],
  paidAmount: number
): SplitSummary {
  const subtotalAll = items.reduce((acc, it) => acc + (Number(it.price) || 0), 0);
  const hasItemTaxes = items.some((it) => (Number(it.taxPct) || 0) > 0);
  const distinctRates = Array.from(
    new Set(items.map((it) => Number(it.taxPct) || 0).filter((t) => t > 0))
  ).sort((a, b) => a - b);
  const hasMultipleRates = distinctRates.length > 1;

  const bucketMap = new Map<number, { taxableAmount: number; taxAmount: number; itemCount: number }>();
  const taxedSubtotalAll = items.reduce((acc, it) => {
    const p = Number(it.price) || 0;
    const t = Number(it.taxPct) || 0;
    const taxAmt = p * (t / 100);
    if (t > 0 && p > 0) {
      const prev = bucketMap.get(t) ?? { taxableAmount: 0, taxAmount: 0, itemCount: 0 };
      prev.taxableAmount += p;
      prev.taxAmount += taxAmt;
      prev.itemCount += 1;
      bucketMap.set(t, prev);
    }
    return acc + p + taxAmt;
  }, 0);

  const taxBreakdown: TaxRateBucket[] = Array.from(bucketMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([rate, data]) => ({
      rate,
      label: taxLabelForRate(rate, hasMultipleRates),
      taxableAmount: data.taxableAmount,
      taxAmount: data.taxAmount,
      itemCount: data.itemCount,
    }));

  const unassignedItems: BillItem[] = [];
  let assignedSubtotal = 0;
  let assignedTaxedSubtotal = 0;

  const rawByPerson: Record<string, number> = {};
  const taxedByPerson: Record<string, number> = {};
  const taxBucketsByPerson: Record<string, Map<number, { taxableAmount: number; taxAmount: number }>> = {};
  const breakdownByPerson: Record<string, PersonItemBreakdown[]> = {};
  for (const p of people) {
    rawByPerson[p.id] = 0;
    taxedByPerson[p.id] = 0;
    taxBucketsByPerson[p.id] = new Map();
    breakdownByPerson[p.id] = [];
  }

  for (const item of items) {
    const price = Number(item.price) || 0;
    const taxPct = Number(item.taxPct) || 0;
    const taxMult = 1 + taxPct / 100;
    const activeEntries = Object.entries(item.shares).filter(
      ([pid, w]) => w > 0 && people.some((p) => p.id === pid)
    );

    if (activeEntries.length === 0) {
      unassignedItems.push(item);
      continue;
    }

    assignedSubtotal += price;
    assignedTaxedSubtotal += price * taxMult;
    const totalWeight = activeEntries.reduce((s, [, w]) => s + w, 0);

    for (const [pid, w] of activeEntries) {
      const portion = price * (w / totalWeight);
      const portionTax = portion * (taxPct / 100);
      rawByPerson[pid] += portion;
      taxedByPerson[pid] += portion + portionTax;
      if (taxPct > 0 && portion > 0) {
        const pMap = taxBucketsByPerson[pid];
        const prev = pMap.get(taxPct) ?? { taxableAmount: 0, taxAmount: 0 };
        prev.taxableAmount += portion;
        prev.taxAmount += portionTax;
        pMap.set(taxPct, prev);
      }
      breakdownByPerson[pid].push({
        itemName: item.name,
        weight: w,
        totalWeight,
        rawAmount: portion,
        taxPct,
        taxAmount: portionTax,
        isAlcohol: Boolean(item.isAlcohol) || taxPct > 5 || isLikelyAlcoholItem(item.name),
      });
    }
  }

  const paid = Math.max(0, Number(paidAmount) || 0);
  // Use tax-adjusted bill total when verified item tax rates exist (e.g., 5% food GST vs 10% alcohol VAT)
  const denominator = hasItemTaxes ? taxedSubtotalAll : subtotalAll;
  const factor = denominator > 0 ? paid / denominator : 0;

  const exactShares = people.map((p) => {
    const raw = rawByPerson[p.id] || 0;
    const basis = hasItemTaxes ? taxedByPerson[p.id] || 0 : raw;
    const taxAmount = Math.max(0, basis - raw);
    const pct = denominator > 0 ? (basis / denominator) * 100 : 0;
    const exact = denominator > 0 ? basis * factor : 0;
    return { person: p, raw, taxAmount, basis, pct, exact };
  });

  const precision: 1 | 100 = Math.abs(paid - Math.round(paid)) > 0.001 ? 100 : 1;
  const assignedBasis = hasItemTaxes ? assignedTaxedSubtotal : assignedSubtotal;
  const assignedPaidExact = denominator > 0 ? (assignedBasis / denominator) * paid : 0;
  const targetUnits =
    unassignedItems.length === 0
      ? Math.round(paid * precision)
      : Math.round(assignedPaidExact * precision);

  const floored = exactShares.map((s) => {
    const scaled = s.exact * precision;
    const floorVal = Math.floor(scaled);
    return { ...s, floorVal, remainder: scaled - floorVal };
  });

  const remainderUnits =
    assignedSubtotal > 0
      ? targetUnits - floored.reduce((a, b) => a + b.floorVal, 0)
      : 0;

  const order = floored
    .map((item, idx) => ({ idx, remainder: item.remainder, raw: item.raw }))
    .filter((x) => x.raw > 0)
    .sort((a, b) => b.remainder - a.remainder);

  for (let i = 0; i < remainderUnits && i < order.length; i++) {
    floored[order[i].idx].floorVal += 1;
  }

  const results: PersonResult[] = floored.map((s) => {
    const finalVal = s.floorVal / precision;
    const taxDetails: PersonTaxDetail[] = Array.from(
      taxBucketsByPerson[s.person.id].entries()
    )
      .sort((a, b) => a[0] - b[0])
      .map(([rate, data]) => ({
        rate,
        label: taxLabelForRate(rate, hasMultipleRates),
        taxableAmount: data.taxableAmount,
        taxAmount: data.taxAmount,
      }));
    return {
      person: s.person,
      raw: s.raw,
      taxAmount: s.taxAmount,
      taxedTotal: s.basis,
      taxDetails,
      pct: s.pct,
      final: finalVal,
      diff: finalVal - s.basis,
      items: breakdownByPerson[s.person.id],
    };
  });

  return {
    subtotalAll,
    taxedSubtotalAll,
    totalTax: Math.max(0, taxedSubtotalAll - subtotalAll),
    hasItemTaxes,
    taxBreakdown,
    assignedSubtotal,
    unassignedItems,
    paid,
    factor,
    precision,
    results,
    finalSum: results.reduce((acc, r) => acc + r.final, 0),
  };
}

function formatShareUnits(units: number): string {
  const rounded = Math.round(units * 100) / 100;
  if (Math.abs(rounded - 1) < 0.01) return '';

  const whole = Math.floor(rounded + 1e-6);
  const frac = rounded - whole;
  const knownFractions: Array<[number, string]> = [
    [1 / 2, '½'],
    [1 / 3, '⅓'],
    [2 / 3, '⅔'],
    [1 / 4, '¼'],
    [3 / 4, '¾'],
    [1 / 5, '⅕'],
    [2 / 5, '⅖'],
    [3 / 5, '⅗'],
    [4 / 5, '⅘'],
    [1 / 6, '⅙'],
    [5 / 6, '⅚'],
    [1 / 8, '⅛'],
  ];

  if (frac < 0.02) {
    return ` ×${whole}`;
  }
  const match = knownFractions.find(([v]) => Math.abs(frac - v) < 0.025);
  if (match) {
    return whole > 0 ? ` (${whole}${match[1]})` : ` (${match[1]})`;
  }
  return ` (×${rounded})`;
}

export function formatWhatsAppSplit(calc: SplitSummary): string {
  const activeResults = calc.results.filter((r) => r.raw > 0);
  const decimals = calc.precision === 100 ? 2 : 0;

  const basisTotal = calc.hasItemTaxes
    ? Math.round(calc.taxedSubtotalAll)
    : calc.subtotalAll;
  const basisLabel = calc.hasItemTaxes ? 'Bill' : 'Menu';
  const diffAmt = calc.paid - basisTotal;
  const diffPctVal = basisTotal > 0 ? (diffAmt / basisTotal) * 100 : 0;

  let note = '';
  if (basisTotal > 0) {
    if (diffPctVal < -0.5) {
      note = ` (${basisLabel} ${formatINR(basisTotal, 0)} · Saved ${formatINR(
        Math.abs(diffAmt),
        decimals
      )}, ${Math.round(Math.abs(diffPctVal))}% off)`;
    } else if (diffPctVal > 0.5) {
      note = ` (${basisLabel} ${formatINR(basisTotal, 0)} · +${Math.round(
        diffPctVal
      )}% tax/tip)`;
    } else {
      note = ` (${basisLabel} ${formatINR(basisTotal, 0)})`;
    }
  }

  const summaryBlock = [
    `*Split Bhejo*`,
    `Paid *${formatINR(calc.paid, decimals)}*${note}`,
    '',
    ...activeResults.map(
      (r) => `• *${r.person.name}* — ${formatINR(r.final, decimals)}`
    ),
  ].join('\n');

  const personBlocks = activeResults.map((r) => {
    const grouped = new Map<string, { label: string; units: number }>();
    for (const i of r.items) {
      const qtyMatch = i.itemName.match(/\s*\(x(\d+)\)\s*$/i);
      const baseName = i.itemName.replace(/\s*\(x\d+\)\s*$/i, '').trim();
      const lineQty = qtyMatch ? parseInt(qtyMatch[1], 10) : 1;
      const personUnits = lineQty * (i.weight / i.totalWeight);
      const key = baseName.toLowerCase();
      const prev = grouped.get(key);
      if (prev) {
        prev.units += personUnits;
      } else {
        grouped.set(key, { label: baseName, units: personUnits });
      }
    }

    const lines = Array.from(grouped.values()).map(
      (g) => `• ${g.label}${formatShareUnits(g.units)}`
    );

    return `*${r.person.name}* (${formatINR(r.final, decimals)})\n${lines.join('\n')}`;
  });

  return `${summaryBlock}\n\n*Item Breakdown*\n\n${personBlocks.join('\n\n')}`;
}
