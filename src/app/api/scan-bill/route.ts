import { NextRequest, NextResponse } from 'next/server';
import { BillTaxLine, isLikelyAlcoholItem } from '@/lib/split';

export const maxDuration = 60;

export interface ExtractedItem {
  name: string;
  price: number;
  qty?: number;
  taxPct?: number;
  isAlcohol?: boolean;
}

export interface ScanResponse {
  items: ExtractedItem[];
  printedSubtotal?: number | null;
  printedTotal?: number | null;
  foodTaxPct?: number | null;
  alcoholTaxPct?: number | null;
  taxLines?: BillTaxLine[];
  taxVerified?: boolean;
  fallback?: string;
}

const MAX_IMAGES = 4;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB per photo
const DAILY_LIMIT = Math.max(1, Number(process.env.DAILY_SCAN_LIMIT || 12));

const rateMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateMap.set(ip, { count: 1, resetAt: now + 24 * 60 * 60 * 1000 });
    return true;
  }
  if (entry.count >= DAILY_LIMIT) return false;
  entry.count += 1;
  return true;
}

const EXTRACTION_PROMPT = `You are a precision restaurant bill reader. Extract EVERY food, drink, and add-on line item from the uploaded receipt image(s), plus the printed subtotal, tax rates, and final bill total.

CRITICAL RULES:
1. Keep EVERY separate line item even when the SAME item appears multiple times on the bill (for example, 3 separate rounds of the same drink on different lines — keep all 3 lines!). Only deduplicate if multiple photos overlap the exact same section of one bill.
2. Receipts often have columns: Name | Qty | Rate | Amount. ALWAYS use the rightmost line total "Amount" as "price" (NOT the single-unit "Rate"). Verify that Qty × Rate = Amount.
   - Example: "Spiced Guava | 3 | 325 | 975.00" -> {"name": "Spiced Guava (x3)", "qty": 3, "price": 975}
   - Example: "HAVANA CLUB (30 ml) | 3 | 295 | 885.00" -> {"name": "HAVANA CLUB (30 ml) (x3)", "qty": 3, "price": 885}
   - If Qty is 1, omit "(x1)" from the name.
3. Keep paid add-on / modifier lines (like "Add Chicken 110", "Add Sprite 45", "Add Soda 40") as their own line items with their exact Amount.
4. Read item names carefully letter-by-letter — do NOT guess or invent dish names.
5. Exclude taxes (CGST, SGST, IGST, VAT), service charge, round-off, discounts, subtotal, and grand total from the "items" array.
6. Read the tax summary at the bottom of the bill VERY CAREFULLY and set BOTH "isAlcohol" (boolean) and "taxPct" on EVERY item:
   - "isAlcohol": true for ALL alcoholic drinks (beer, wine, whisky, rum, vodka, gin, tequila, cocktails, signature/house bar cocktails, shots, pegs, 30ml/60ml pours, draught, pints, etc.); false for food, starters, mains, desserts, mocktails, soft drinks, water, and mixers (like Add Soda / Add Sprite / Tonic).
   - Food and non-alcoholic items ("isAlcohol": false) get the food GST rate (CGST% + SGST%, typically 5).
   - Alcoholic drinks ("isAlcohol": true) get ONLY the printed liquor VAT rate (e.g. 10 for VAT @ 10%, 20 for VAT @ 20%). NEVER apply alcohol VAT to food or non-alcoholic items, and NEVER apply food GST to alcohol unless the bill explicitly does.
   - Do NOT fold Service Charge, Discounts, or Round-Off into "taxPct".
   - If prices are tax-inclusive and no separate tax lines appear on the bill, set "taxPct": 0 (still set "isAlcohol" accurately!).
7. Extract:
   - "foodTaxPct": total printed food GST percentage (e.g. 5 for 2.5% CGST + 2.5% SGST, or null if not shown).
   - "alcoholTaxPct": printed alcohol/liquor VAT percentage (e.g. 10 for 10% VAT, or null if no VAT line is shown).
   - "taxLines": array of EVERY printed tax/charge/discount line from the bottom summary of the receipt, e.g. [{"label": "CGST 2.5%", "rate": 2.5, "amount": 113.13, "kind": "gst"}, {"label": "SGST 2.5%", "rate": 2.5, "amount": 113.13, "kind": "gst"}, {"label": "VAT 10%", "rate": 10, "amount": 208, "kind": "vat"}, {"label": "Service Charge 10%", "rate": 10, "amount": 450, "kind": "service"}]. ALWAYS include any printed Tip, Gratuity, Staff Tip, or Service Charge line with kind: "service" and its positive amount. Use kind: "gst" | "vat" | "service" | "discount" | "other". Use negative amount for discounts.
   - "printedSubtotal": the printed Sub Total before taxes (number or null if not visible).
   - "printedTotal": the final payable Grand Total / Bill Total (rounded if shown, number or null if not visible).
8. VERIFY BEFORE ANSWERING:
   - Read ALL lines right down to the Sub Total line — do NOT skip the last 1–2 dishes at the bottom of the list!
   - sum(items.price) MUST equal printedSubtotal (when printedSubtotal is visible). If your sum does not match printedSubtotal, re-check every line for Qty × Rate = Amount (never use single-unit Rate when Qty > 1) and check for missed lines before returning.
   - Each alcoholic drink's taxPct must match alcoholTaxPct, and each food/non-alcoholic item's taxPct must match foodTaxPct.

Return ONLY valid JSON in this exact format:
{
  "items": [{"name": "Item Name", "qty": 1, "price": 320, "taxPct": 5, "isAlcohol": false}],
  "foodTaxPct": 5,
  "alcoholTaxPct": 10,
  "taxLines": [
    {"label": "CGST 2.5%", "rate": 2.5, "amount": 113.13, "kind": "gst"},
    {"label": "SGST 2.5%", "rate": 2.5, "amount": 113.13, "kind": "gst"},
    {"label": "VAT 10%", "rate": 10, "amount": 208.00, "kind": "vat"}
  ],
  "printedSubtotal": 6605,
  "printedTotal": 7049
}`;

function parseJsonLoose(text: string): unknown {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '');
  return JSON.parse(cleaned);
}

function sanitizeScanResult(raw: unknown): ScanResponse {
  if (!raw || typeof raw !== 'object') return { items: [] };
  const obj = raw as {
    items?: unknown;
    printedSubtotal?: unknown;
    printedTotal?: unknown;
    foodTaxPct?: unknown;
    alcoholTaxPct?: unknown;
    taxLines?: unknown;
  };
  const list = Array.isArray(obj.items) ? obj.items : [];

  const rawItems: { baseName: string; qty: number; price: number; taxPct: number; isAlcohol: boolean }[] = [];
  for (const entry of list) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as {
      name?: unknown;
      price?: unknown;
      qty?: unknown;
      taxPct?: unknown;
      isAlcohol?: unknown;
    };
    const rawName = String(rec.name ?? '').trim();
    const price = Number(rec.price);
    const parsedQty = Number(rec.qty);
    const parsedTax = Number(rec.taxPct);
    if (!rawName || !Number.isFinite(price) || price <= 0 || price > 500000) {
      continue;
    }
    const qtyInName = rawName.match(/\s*\(x(\d+)\)\s*$/i);
    const qty =
      Number.isFinite(parsedQty) && parsedQty >= 1
        ? Math.round(parsedQty)
        : qtyInName
        ? Math.max(1, parseInt(qtyInName[1], 10))
        : 1;
    const taxPct =
      Number.isFinite(parsedTax) && parsedTax >= 0 && parsedTax <= 50
        ? Math.round(parsedTax * 100) / 100
        : 0;
    const baseName = rawName.replace(/\s*\(x\d+\)\s*$/i, '').trim();
    const isAlcohol = rec.isAlcohol === true || isLikelyAlcoholItem(baseName);
    rawItems.push({
      baseName,
      qty,
      price: Math.round(price * 100) / 100,
      taxPct,
      isAlcohol,
    });
  }

  const sub = Number(obj.printedSubtotal);
  const tot = Number(obj.printedTotal);
  const printedSubtotal =
    Number.isFinite(sub) && sub > 0 ? Math.round(sub * 100) / 100 : null;
  const printedTotal =
    Number.isFinite(tot) && tot > 0 ? Math.round(tot * 100) / 100 : null;

  const parsedFoodTax = Number(obj.foodTaxPct);
  const parsedAlcoholTax = Number(obj.alcoholTaxPct);
  const foodTaxPct =
    Number.isFinite(parsedFoodTax) && parsedFoodTax > 0 && parsedFoodTax <= 30
      ? Math.round(parsedFoodTax * 100) / 100
      : null;
  const alcoholTaxPct =
    Number.isFinite(parsedAlcoholTax) && parsedAlcoholTax > 0 && parsedAlcoholTax <= 50
      ? Math.round(parsedAlcoholTax * 100) / 100
      : null;

  // Repair per-item taxes when the bill explicitly has alcohol VAT vs food GST:
  // ensures alcohol items always receive the printed VAT rate (e.g. 10%) and food/mixers
  // receive the food GST rate (e.g. 5%), even if the vision model mislabeled an item.
  const inferredRates = Array.from(
    new Set(rawItems.map((it) => it.taxPct).filter((t) => t > 0))
  ).sort((a, b) => a - b);
  const effectiveFoodTax = foodTaxPct ?? (inferredRates.length > 0 ? inferredRates[0] : null);
  const effectiveAlcoholTax =
    alcoholTaxPct ??
    (inferredRates.length > 1 ? inferredRates[inferredRates.length - 1] : null);

  if (effectiveAlcoholTax !== null) {
    for (const it of rawItems) {
      if (it.isAlcohol) {
        if (it.taxPct === 0 || (effectiveFoodTax !== null && Math.abs(it.taxPct - effectiveFoodTax) < 0.1)) {
          it.taxPct = effectiveAlcoholTax;
        }
      } else if (effectiveFoodTax !== null && it.taxPct === 0) {
        it.taxPct = effectiveFoodTax;
      }
    }
  } else if (effectiveFoodTax !== null) {
    for (const it of rawItems) {
      if (it.taxPct === 0) it.taxPct = effectiveFoodTax;
    }
  }

  // Club repeated orders of the exact same item (same name + same unit rate + same tax rate)
  const merged: { baseName: string; qty: number; price: number; taxPct: number; isAlcohol: boolean }[] = [];
  for (const it of rawItems) {
    const unitRate = it.price / it.qty;
    const existing = merged.find(
      (m) =>
        m.baseName.toLowerCase() === it.baseName.toLowerCase() &&
        Math.abs(m.price / m.qty - unitRate) <= 1 &&
        Math.abs(m.taxPct - it.taxPct) <= 0.1
    );
    if (existing) {
      existing.qty += it.qty;
      existing.price = Math.round((existing.price + it.price) * 100) / 100;
      existing.isAlcohol = existing.isAlcohol || it.isAlcohol;
    } else {
      merged.push({ ...it });
    }
  }

  // Keep per-item taxes whenever the bill has separate taxes (even when Service Charge,
  // discounts, or missing Grand Total mean taxedSum != printedTotal).
  // Only drop taxes if the bill is clearly tax-inclusive (printedSubtotal == printedTotal
  // and no separate food/alcohol tax rates were printed).
  const rawSum = merged.reduce((acc, m) => acc + m.price, 0);
  const taxedSum = merged.reduce((acc, m) => acc + m.price * (1 + m.taxPct / 100), 0);
  const hasAnyTax = merged.some((m) => m.taxPct > 0);
  const clearlyTaxInclusive =
    foodTaxPct === null &&
    alcoholTaxPct === null &&
    printedSubtotal !== null &&
    printedTotal !== null &&
    Math.abs(printedSubtotal - printedTotal) <= 2 &&
    Math.abs(rawSum - printedTotal) <= 2;

  const keepTaxes = hasAnyTax && !clearlyTaxInclusive;
  const taxVerified =
    keepTaxes && printedTotal !== null && Math.abs(taxedSum - printedTotal) <= 3;

  const rawTaxLines = Array.isArray(obj.taxLines) ? obj.taxLines : [];
  const taxLines: BillTaxLine[] = [];
  for (const entry of rawTaxLines) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as {
      label?: unknown;
      rate?: unknown;
      amount?: unknown;
      kind?: unknown;
    };
    const label = String(rec.label ?? '').trim();
    const amount = Number(rec.amount);
    if (!label || !Number.isFinite(amount) || Math.abs(amount) < 0.01) continue;
    const parsedRate = Number(rec.rate);
    const rate =
      Number.isFinite(parsedRate) && parsedRate > 0 && parsedRate <= 50
        ? Math.round(parsedRate * 100) / 100
        : null;
    const rawKind = String(rec.kind ?? '').toLowerCase();
    const kind: BillTaxLine['kind'] =
      rawKind === 'gst' || /gst/i.test(label)
        ? 'gst'
        : rawKind === 'vat' || /vat/i.test(label)
        ? 'vat'
        : rawKind === 'service' || /service/i.test(label)
        ? 'service'
        : rawKind === 'discount' || /discount|off/i.test(label) || amount < 0
        ? 'discount'
        : 'other';
    taxLines.push({
      label,
      rate,
      amount: Math.round(amount * 100) / 100,
      kind,
    });
  }

  const items: ExtractedItem[] = merged.map((m) => ({
    name: m.qty > 1 ? `${m.baseName} (x${m.qty})` : m.baseName,
    price: m.price,
    qty: m.qty,
    taxPct: keepTaxes ? m.taxPct : 0,
    isAlcohol: m.isAlcohol || (keepTaxes && m.taxPct > 5),
  }));

  return {
    items,
    printedSubtotal,
    printedTotal,
    foodTaxPct: effectiveFoodTax,
    alcoholTaxPct: effectiveAlcoholTax,
    taxLines,
    taxVerified,
  };
}

function buildCorrectionPrompt(prev: ScanResponse): string {
  const prevSum = Math.round(prev.items.reduce((s, i) => s + i.price, 0) * 100) / 100;
  const target = prev.printedSubtotal!;
  const diff = Math.round((target - prevSum) * 100) / 100;
  const direction = diff > 0 ? `SHORT by ₹${diff}` : `OVER by ₹${Math.abs(diff)}`;

  // Derive exact food vs alcohol taxable bases from printed taxLines when available
  const taxLines = prev.taxLines ?? [];
  const printedGstAmt = taxLines
    .filter((l) => l.kind === 'gst')
    .reduce((s, l) => s + l.amount, 0);
  const printedVatAmt = taxLines
    .filter((l) => l.kind === 'vat')
    .reduce((s, l) => s + l.amount, 0);

  const hints: string[] = [];
  if (printedGstAmt > 0 && prev.foodTaxPct && prev.foodTaxPct > 0) {
    const expectedFood = Math.round(printedGstAmt / (prev.foodTaxPct / 100));
    const gotFood = Math.round(
      prev.items
        .filter((i) => Math.abs((i.taxPct ?? 0) - prev.foodTaxPct!) < 0.5)
        .reduce((s, i) => s + i.price, 0)
    );
    const foodGap = expectedFood - gotFood;
    if (Math.abs(foodGap) > 3) {
      hints.push(
        `- FOOD / NON-ALCOHOLIC items (${prev.foodTaxPct}% GST) MUST sum to ₹${expectedFood}, but you only extracted ₹${gotFood} (missing ₹${foodGap}). Check EVERY food/mocktail line for Qty × Rate = Amount and check the last lines right above Sub Total!`
      );
    } else {
      hints.push(
        `- FOOD / NON-ALCOHOLIC items (${prev.foodTaxPct}% GST) ALREADY match ₹${expectedFood}. Keep them intact.`
      );
    }
  }
  if (printedVatAmt > 0 && prev.alcoholTaxPct && prev.alcoholTaxPct > 0) {
    const expectedAlc = Math.round(printedVatAmt / (prev.alcoholTaxPct / 100));
    const gotAlc = Math.round(
      prev.items
        .filter((i) => Math.abs((i.taxPct ?? 0) - prev.alcoholTaxPct!) < 0.5)
        .reduce((s, i) => s + i.price, 0)
    );
    const alcGap = expectedAlc - gotAlc;
    if (Math.abs(alcGap) > 3) {
      hints.push(
        `- ALCOHOL items (${prev.alcoholTaxPct}% VAT) MUST sum to ₹${expectedAlc}, but you extracted ₹${gotAlc} (gap ₹${alcGap}).`
      );
    } else {
      hints.push(
        `- ALCOHOL items (${prev.alcoholTaxPct}% VAT) ALREADY match ₹${expectedAlc}. Keep them intact.`
      );
    }
  }

  return `${EXTRACTION_PROMPT}

CRITICAL SELF-CHECK CORRECTION:
Your previous extraction summed to ₹${prevSum}, which is ${direction} compared to the printed Sub Total ₹${target}.
${hints.length > 0 ? hints.join('\n') + '\n' : ''}Re-read EVERY line of the receipt from top to bottom and fix the discrepancy:
- Check if any multi-quantity line used single-unit Rate instead of the rightmost Amount (Qty × Rate = Amount, e.g. Qty 3 × Rate 325 = Amount 975).
- Check if any line near the bottom (just above Sub Total) or any repeated round was skipped.
- Keep foodTaxPct, alcoholTaxPct, and taxLines accurate (never apply alcohol VAT to food/mixers).

Previous incomplete extraction (for reference only — output the FULL corrected JSON):
${JSON.stringify({ items: prev.items, printedSubtotal: prev.printedSubtotal, printedTotal: prev.printedTotal })}`;
}

function subtotalGap(res: ScanResponse): number {
  if (res.printedSubtotal === null || res.printedSubtotal === undefined) return 0;
  const sum = res.items.reduce((s, i) => s + i.price, 0);
  return Math.abs(sum - res.printedSubtotal);
}

async function callGeminiOnce(
  images: { mimeType: string; base64: string }[],
  apiKey: string,
  prompt: string
): Promise<ScanResponse> {
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const parts = [
    { text: prompt },
    ...images.map((img) => ({
      inline_data: { mime_type: img.mimeType, data: img.base64 },
    })),
  ];

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0,
        },
      }),
      signal: AbortSignal.timeout(25000),
    }
  );

  if (!res.ok) {
    throw new Error(`Gemini ${res.status}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) return { items: [] };
  return sanitizeScanResult(parseJsonLoose(text));
}

async function scanWithGemini(
  images: { mimeType: string; base64: string }[],
  apiKey: string
): Promise<ScanResponse> {
  const first = await callGeminiOnce(images, apiKey, EXTRACTION_PROMPT);
  if (first.items.length > 0 && first.printedSubtotal && subtotalGap(first) > 3) {
    try {
      const corrected = await callGeminiOnce(
        images,
        apiKey,
        buildCorrectionPrompt(first)
      );
      if (corrected.items.length > 0 && subtotalGap(corrected) < subtotalGap(first)) {
        return corrected;
      }
    } catch {
      // Keep first extraction if correction pass times out or fails
    }
  }
  return first;
}

async function callGroqOnce(
  images: { mimeType: string; base64: string }[],
  apiKey: string,
  prompt: string
): Promise<ScanResponse> {
  const model = process.env.GROQ_VISION_MODEL || 'qwen/qwen3.8-27b';
  const slice = images.slice(0, 3);
  const content = [
    { type: 'text', text: prompt },
    ...slice.map((img) => ({
      type: 'image_url',
      image_url: { url: `data:${img.mimeType};base64,${img.base64}` },
    })),
  ];

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [{ role: 'user', content }],
    }),
    signal: AbortSignal.timeout(25000),
  });

  if (!res.ok) {
    throw new Error(`Groq ${res.status}`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) return { items: [] };
  return sanitizeScanResult(parseJsonLoose(text));
}

async function scanWithGroq(
  images: { mimeType: string; base64: string }[],
  apiKey: string
): Promise<ScanResponse> {
  const first = await callGroqOnce(images, apiKey, EXTRACTION_PROMPT);
  if (first.items.length > 0 && first.printedSubtotal && subtotalGap(first) > 3) {
    try {
      const corrected = await callGroqOnce(
        images,
        apiKey,
        buildCorrectionPrompt(first)
      );
      if (corrected.items.length > 0 && subtotalGap(corrected) < subtotalGap(first)) {
        return corrected;
      }
    } catch {
      // Keep first extraction if correction pass fails
    }
  }
  return first;
}

export async function POST(req: NextRequest) {
  const geminiKey = process.env.GEMINI_API_KEY?.trim() || '';
  const groqKey = process.env.GROQ_API_KEY?.trim() || '';

  if (!geminiKey && !groqKey) {
    return NextResponse.json({ items: [], fallback: 'client_ocr' });
  }

  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'local';

  if (!checkRateLimit(ip)) {
    return NextResponse.json({ items: [], fallback: 'client_ocr' });
  }

  try {
    const formData = await req.formData();
    const rawFiles = formData.getAll('images');
    const files = rawFiles.filter((f): f is File => f instanceof File).slice(0, MAX_IMAGES);

    if (files.length === 0) {
      return NextResponse.json({ error: 'No images uploaded' }, { status: 400 });
    }

    const encoded: { mimeType: string; base64: string }[] = [];
    for (const file of files) {
      if (file.size > MAX_IMAGE_BYTES) continue;
      const buf = Buffer.from(await file.arrayBuffer());
      encoded.push({
        mimeType: file.type || 'image/jpeg',
        base64: buf.toString('base64'),
      });
    }

    if (encoded.length === 0) {
      return NextResponse.json({ items: [], fallback: 'client_ocr' });
    }

    let bestResult: ScanResponse | null = null;

    if (geminiKey) {
      try {
        const result = await scanWithGemini(encoded, geminiKey);
        if (result.items.length > 0) {
          bestResult = result;
          // If subtotal already reconciles (or no printedSubtotal), return immediately
          if (!result.printedSubtotal || subtotalGap(result) <= 3) {
            return NextResponse.json(result);
          }
        }
      } catch {
        // Fall through to Groq
      }
    }

    if (groqKey) {
      try {
        const result = await scanWithGroq(encoded, groqKey);
        if (result.items.length > 0) {
          if (!bestResult || subtotalGap(result) < subtotalGap(bestResult)) {
            bestResult = result;
          }
        }
      } catch {
        // Keep bestResult if available, else fall through to client OCR
      }
    }

    if (bestResult && bestResult.items.length > 0) {
      return NextResponse.json(bestResult);
    }

    return NextResponse.json({ items: [], fallback: 'client_ocr' });
  } catch {
    return NextResponse.json({ items: [], fallback: 'client_ocr' });
  }
}
