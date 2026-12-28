import { BillTaxLine, isLikelyAlcoholItem } from '@/lib/split';

export interface ScannedItem {
  name: string;
  price: number;
  qty?: number;
  taxPct?: number;
  isAlcohol?: boolean;
}

export interface ScanResult {
  items: ScannedItem[];
  printedSubtotal?: number | null;
  printedTotal?: number | null;
  foodTaxPct?: number | null;
  alcoholTaxPct?: number | null;
  taxLines?: BillTaxLine[];
  taxVerified?: boolean;
}

// Preserve high resolution for tall multi-item receipts so small digits stay crisp
async function preprocessImage(file: File, forOcr: boolean): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = forOcr ? 1800 : 3072;
      const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
      const scale = forOcr && img.width < 1100 ? Math.min(2, 1300 / img.width) : ratio;

      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      if (forOcr) {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          const boosted = Math.max(0, Math.min(255, (gray - 128) * 1.45 + 128));
          d[i] = d[i + 1] = d[i + 2] = boosted;
        }
        ctx.putImageData(imgData, 0, 0);
        canvas.toBlob((blob) => resolve(blob || file), 'image/png');
      } else {
        canvas.toBlob((blob) => resolve(blob || file), 'image/jpeg', 0.92);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Image decode failed'));
    };
    img.src = url;
  });
}

function parseReceiptText(rawText: string): ScanResult {
  const skipPattern =
    /\b(sub\s*total|subtotal|grand\s*total|net\s*total|bill\s*total|total|cgst|sgst|igst|gst|vat|tax|service\s*charge|round\s*off|rounding|discount|savings|cash|card|upi|paid|balance|change|table|bill\s*no|invoice|gstin|fssai|phone|tel|date|time|thank|visit|qty|rate|amount|particulars|description)\b/i;
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const extracted: ScannedItem[] = [];
  let printedSubtotal: number | null = null;
  let printedTotal: number | null = null;
  let cgstPct = 0;
  let sgstPct = 0;
  let vatPct = 0;

  for (const line of lines) {
    const cgstMatch = line.match(/cgst\s*[@:]?\s*(\d+(?:\.\d+)?)\s*%/i);
    if (cgstMatch) {
      const val = parseFloat(cgstMatch[1]);
      if (Number.isFinite(val) && val > 0 && val <= 25) cgstPct = Math.max(cgstPct, val);
    }
    const sgstMatch = line.match(/sgst\s*[@:]?\s*(\d+(?:\.\d+)?)\s*%/i);
    if (sgstMatch) {
      const val = parseFloat(sgstMatch[1]);
      if (Number.isFinite(val) && val > 0 && val <= 25) sgstPct = Math.max(sgstPct, val);
    }
    const vatMatch = line.match(/\bvat\s*[@:]?\s*(\d+(?:\.\d+)?)\s*%/i);
    if (vatMatch) {
      const val = parseFloat(vatMatch[1]);
      if (Number.isFinite(val) && val > 0 && val <= 50) vatPct = Math.max(vatPct, val);
    }

    const totalMatch = line.match(
      /(?:grand\s*total|bill\s*total(?:\s*\(rounded\))?|net\s*total)\s*[:\-]?\s*(?:₹|Rs\.?|INR)?\s*(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/i
    );
    if (totalMatch) {
      const val = parseFloat(totalMatch[1].replace(/,/g, ''));
      if (Number.isFinite(val) && val > 0) printedTotal = val;
      continue;
    }

    const subMatch = line.match(
      /(?:sub\s*total|subtotal)\s*[:\-]?\s*(?:₹|Rs\.?|INR)?\s*(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/i
    );
    if (subMatch) {
      const val = parseFloat(subMatch[1].replace(/,/g, ''));
      if (Number.isFinite(val) && val > 0) printedSubtotal = val;
      continue;
    }

    if (skipPattern.test(line)) continue;
    const match = line.match(
      /^(.*?)\s+(?:₹|Rs\.?|INR)?\s*(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)\s*$/i
    );
    if (!match) continue;

    const name = match[1]
      .replace(/^[\d]+\s*[.)]\s*/, '')
      .replace(/\s+\d+\s*[xX*]\s*\d+(?:\.\d{1,2})?$/, '')
      .replace(/[._-]{2,}$/, '')
      .trim();

    const price = parseFloat(match[2].replace(/,/g, ''));
    if (!name || name.length < 2 || !Number.isFinite(price) || price <= 0 || price > 200000) {
      continue;
    }
    if (/^[\d\s/:-]+$/.test(name)) continue;

    extracted.push({ name, price });
  }

  const foodTaxPct = cgstPct + sgstPct;
  for (const item of extracted) {
    const alc = isLikelyAlcoholItem(item.name);
    if (alc) item.isAlcohol = true;
    if (vatPct > 0 && alc) {
      item.taxPct = vatPct;
    } else if (foodTaxPct > 0) {
      item.taxPct = foodTaxPct;
    }
  }

  return {
    items: extracted,
    printedSubtotal,
    printedTotal,
    foodTaxPct: foodTaxPct > 0 ? foodTaxPct : null,
    alcoholTaxPct: vatPct > 0 ? vatPct : null,
    taxLines: [],
  };
}

export async function scanReceiptPhotos(
  files: File[],
  onProgress: (message: string, pct: number) => void
): Promise<ScanResult> {
  onProgress(
    `Reading ${files.length} ${files.length === 1 ? 'photo' : 'photos'}…`,
    18
  );

  // 1. Try server route (Gemini -> Groq free tier, rate-limited)
  try {
    const formData = new FormData();
    for (let i = 0; i < Math.min(files.length, 4); i++) {
      const compact = await preprocessImage(files[i], false);
      formData.append('images', compact, `bill-${i + 1}.jpg`);
    }

    onProgress('Extracting items and prices…', 45);
    const res = await fetch('/api/scan-bill', {
      method: 'POST',
      body: formData,
    });

    if (res.ok) {
      const data = (await res.json()) as ScanResult & { fallback?: string };
      if (Array.isArray(data.items) && data.items.length > 0) {
        onProgress(`Found ${data.items.length} items`, 100);
        return {
          items: data.items,
          printedSubtotal: data.printedSubtotal ?? null,
          printedTotal: data.printedTotal ?? null,
          foodTaxPct: data.foodTaxPct ?? null,
          alcoholTaxPct: data.alcoholTaxPct ?? null,
          taxLines: Array.isArray(data.taxLines) ? data.taxLines : [],
          taxVerified: Boolean(data.taxVerified),
        };
      }
    }
  } catch {
    // Fall through silently to on-device OCR
  }

  // 2. Seamless free on-device fallback (Tesseract.js)
  onProgress('Scanning on device…', 30);
  const { default: Tesseract } = await import('tesseract.js');
  const allText: string[] = [];

  for (let idx = 0; idx < files.length; idx++) {
    const base = (idx / files.length) * 100;
    const slice = 100 / files.length;
    const processed = await preprocessImage(files[idx], true);
    const result = await Tesseract.recognize(processed, 'eng', {
      logger: (m) => {
        if (m.status === 'recognizing text') {
          const pct = base + slice * (0.2 + 0.8 * (m.progress || 0));
          onProgress(
            `Reading photo ${idx + 1} of ${files.length}… ${Math.round((m.progress || 0) * 100)}%`,
            Math.min(96, Math.max(32, pct))
          );
        }
      },
    });
    allText.push(result.data.text || '');
  }

  onProgress('Finishing up…', 100);
  return parseReceiptText(allText.join('\n'));
}
