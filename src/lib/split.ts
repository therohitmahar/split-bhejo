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
  shares: Record<string, number>;
}

export interface PersonItemBreakdown {
  itemName: string;
  weight: number;
  totalWeight: number;
  rawAmount: number;
}

export interface PersonResult {
  person: Person;
  raw: number;
  pct: number;
  final: number;
  diff: number;
  items: PersonItemBreakdown[];
}

export interface SplitSummary {
  subtotalAll: number;
  taxedSubtotalAll: number;
  hasItemTaxes: boolean;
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
  { color: '#2563EB', wash: '#C7DFFE', tint: '#EFF6FF' }, // Cobalt Sky
  { color: '#E11D48', wash: '#FECDD6', tint: '#FFF1F2' }, // Coral Rose
  { color: '#0D9488', wash: '#B2F5EA', tint: '#F0FDFA' }, // Mint Seafoam
  { color: '#D97706', wash: '#FDE7A6', tint: '#FFFBEB' }, // Warm Apricot
  { color: '#7C3AED', wash: '#DDD6FE', tint: '#F5F3FF' }, // Soft Iris
  { color: '#0284C7', wash: '#BAE6FD', tint: '#F0F9FF' }, // Glacier Blue
  { color: '#C026D3', wash: '#F5D0FE', tint: '#FDF4FF' }, // Orchid Bloom
  { color: '#16A34A', wash: '#BBF7D0', tint: '#F0FDF4' }, // Spring Mint
] as const;

export const PERSON_COLORS = PERSON_PALETTE.map((p) => p.color);

export function tintForColor(hex: string): string {
  return PERSON_PALETTE.find((p) => p.color === hex)?.tint ?? '#F5F4F0';
}

export function washForColor(hex: string): string {
  const entry = PERSON_PALETTE.find((p) => p.color === hex);
  if (entry) return entry.wash;
  return `color-mix(in srgb, ${hex} 24%, #FDFCFA)`;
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

export function computeSplit(
  people: Person[],
  items: BillItem[],
  paidAmount: number
): SplitSummary {
  const subtotalAll = items.reduce((acc, it) => acc + (Number(it.price) || 0), 0);
  const hasItemTaxes = items.some((it) => (Number(it.taxPct) || 0) > 0);
  const taxedSubtotalAll = items.reduce((acc, it) => {
    const p = Number(it.price) || 0;
    const t = Number(it.taxPct) || 0;
    return acc + p * (1 + t / 100);
  }, 0);

  const unassignedItems: BillItem[] = [];
  let assignedSubtotal = 0;
  let assignedTaxedSubtotal = 0;

  const rawByPerson: Record<string, number> = {};
  const taxedByPerson: Record<string, number> = {};
  const breakdownByPerson: Record<string, PersonItemBreakdown[]> = {};
  for (const p of people) {
    rawByPerson[p.id] = 0;
    taxedByPerson[p.id] = 0;
    breakdownByPerson[p.id] = [];
  }

  for (const item of items) {
    const price = Number(item.price) || 0;
    const taxMult = 1 + (Number(item.taxPct) || 0) / 100;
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
      rawByPerson[pid] += portion;
      taxedByPerson[pid] += portion * taxMult;
      breakdownByPerson[pid].push({
        itemName: item.name,
        weight: w,
        totalWeight,
        rawAmount: portion,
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
    const pct = denominator > 0 ? (basis / denominator) * 100 : 0;
    const exact = denominator > 0 ? basis * factor : 0;
    return { person: p, raw, basis, pct, exact };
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
    return {
      person: s.person,
      raw: s.raw,
      pct: s.pct,
      final: finalVal,
      diff: finalVal - s.basis,
      items: breakdownByPerson[s.person.id],
    };
  });

  return {
    subtotalAll,
    taxedSubtotalAll,
    hasItemTaxes,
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
