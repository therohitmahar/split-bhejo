export interface GuideSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  example?: {
    title: string;
    lines: { label: string; value: string; highlight?: boolean }[];
  };
}

export interface GuideArticle {
  slug: string;
  title: string;
  description: string;
  publishedAt: string;
  readTime: string;
  tag: string;
  intro: string;
  sections: GuideSection[];
}

export const GUIDES: GuideArticle[] = [
  {
    slug: 'split-restaurant-bill-gst-alcohol-vat-india',
    title: 'How to split a restaurant bill in India with 5% GST and alcohol VAT',
    description:
      'Food and mocktails carry 5% GST while alcohol carries 10% to 20% state VAT. Here is the clean way to split a bar bill so non-drinkers never pay alcohol tax.',
    publishedAt: '2026-12-31',
    readTime: '3 min read',
    tag: 'GST & Alcohol VAT',
    intro:
      'Walk into almost any gastropub or bar in Mumbai, Bengaluru, Delhi, or Pune with six friends, and the bill comes back with two completely different tax sections: 2.5% CGST + 2.5% SGST on food and mocktails, and 10% to 20% VAT on alcohol. If you divide the grand total by six, your teetotaler friends end up paying alcohol tax on drinks they never touched.',
    sections: [
      {
        heading: 'Why Indian bar bills have two tax rates',
        paragraphs: [
          'Under India’s GST framework, restaurant food, desserts, and non-alcoholic drinks (like Sprite, fresh lime soda, or mocktails) are taxed at 5% GST (split as 2.5% CGST and 2.5% SGST). Alcohol for human consumption is outside GST and is taxed separately by each state under VAT — commonly 10% in Maharashtra, 18–20% in Delhi/Karnataka depending on the venue, or bundled into MRP.',
          'Because a single cocktail or liquor peg costs 2–3× a starter and carries double to quadruple the tax rate, alcohol easily makes up 40%–60% of the final check even when only two or three people drank.',
        ],
      },
      {
        heading: 'The right way to calculate each person’s share',
        paragraphs: [
          'Instead of dividing the final grand total evenly, separate each person’s pre-tax subtotal into two buckets: food/mocktails and alcohol.',
        ],
        bullets: [
          'Add 5% GST only to each person’s share of food and non-alcoholic items.',
          'Add the bill’s alcohol VAT rate (e.g., 10% VAT) only to the people who ordered those drinks.',
          'Split shared starters equally among the people who ate them — not automatically everyone at the table.',
          'Add tip or service charge separately (typically split equally among the table, or among whoever agreed to tip).',
        ],
        example: {
          title: 'Worked example (₹7,049 Mumbai bar bill)',
          lines: [
            { label: 'Food & mocktails subtotal (5% GST)', value: '₹4,340 + ₹217.00' },
            { label: 'Alcohol subtotal (10% VAT · 2 drinkers)', value: '₹2,265 + ₹226.50' },
            { label: 'Non-drinker (veg starters + Sprite)', value: '₹860 (0% alcohol VAT)', highlight: true },
            { label: 'Drinker (shared food + cocktails + VAT)', value: '₹1,975', highlight: true },
          ],
        },
      },
      {
        heading: 'Skip the 20-minute calculator session',
        paragraphs: [
          'Doing two-tier tax math line by line on a phone calculator after dinner is painful — and general chatbots routinely mis-add line items or apply 5% GST to alcohol. With Split Bhejo, you snap or upload the thermal receipt, tap who had each dish, and it automatically keeps alcohol VAT strictly on the drinkers before generating a clean WhatsApp message.',
        ],
      },
    ],
  },
  {
    slug: 'split-zomato-district-swiggy-dineout-discount-bill',
    title: 'How to split a District, Zomato, or Swiggy Dineout discounted bill fairly',
    description:
      'Printed bill is ₹4,091, you paid ₹3,250 on District or Swiggy Dineout. Here is why subtracting a flat ₹140 per person is unfair — and how to adjust everyone’s share properly.',
    publishedAt: '2026-12-31',
    readTime: '3 min read',
    tag: 'App Discounts',
    intro:
      'Paying restaurant bills through District (Zomato), Swiggy Dineout, or EazyDiner often knocks 15% to 30% off the printed total — plus bank card instant discounts. The headache starts the next morning when you try to split what you actually paid.',
    sections: [
      {
        heading: 'The mistake most groups make: dividing the discount equally',
        paragraphs: [
          'Suppose the printed bill (with taxes) is ₹4,091 and you paid ₹3,250 on District — saving ₹841 (about 20.5% off). If you divide ₹841 by 6 people and subtract ₹140 from everyone, the person who only ordered a ₹350 sandwich gets a massive 40% discount while the person whose cocktails and mains totaled ₹1,400 only gets 10% off.',
        ],
      },
      {
        heading: 'How to split the discount fairly',
        paragraphs: [
          'Every person’s taxed total should be adjusted by the same effective discount percentage you got on the bill:',
        ],
        bullets: [
          'First, calculate each person’s full taxed share (food + 5% GST + their alcohol + alcohol VAT).',
          'Divide what you actually paid by the printed bill total (for example: ₹3,250 ÷ ₹4,091 = 0.7944, or ~20.5% off).',
          'Multiply every person’s taxed share by that factor so everyone gets the exact same 20.5% savings on what they ordered.',
          'If you also left a cash tip on top of the app payment, add the tip after applying the app discount so the tip isn’t discounted.',
        ],
        example: {
          title: 'Worked example (₹4,091 printed → ₹3,250 paid on District)',
          lines: [
            { label: 'Printed bill total (incl. GST)', value: '₹4,091' },
            { label: 'Paid on District (20.5% off)', value: '₹3,250' },
            { label: 'Kabir’s taxed share (₹1,200 × 0.7944)', value: '₹953 (saved ₹247)', highlight: true },
            { label: 'Meera’s taxed share (₹450 × 0.7944)', value: '₹358 (saved ₹92)', highlight: true },
          ],
        },
      },
      {
        heading: 'How Split Bhejo handles it',
        paragraphs: [
          'Once you assign the dishes in Split Bhejo, just enter the exact rupee amount debited on District, Zomato, or Swiggy Dineout in the “What you paid” screen. Everyone’s share — and their individual savings — updates automatically, ready to drop into WhatsApp.',
        ],
      },
    ],
  },
  {
    slug: 'split-veg-non-veg-drinks-group-dinner-india',
    title: 'How to split a group dinner bill with veg, non-veg, and drinkers in India',
    description:
      'Every Indian dinner table has vegetarians, non-vegetarians, cocktails, mocktails, and shared starters. Here is a simple, awkward-free way to split the check.',
    publishedAt: '2026-12-31',
    readTime: '3 min read',
    tag: 'Group Dinners',
    intro:
      '“Let’s just divide it equally” almost never works at an Indian group dinner. One person is strictly vegetarian, two people ordered cocktails, someone else only had Paneer Chilli and a mocktail, and everyone shared two starters. Splitting evenly leaves half the table quietly annoyed.',
    sections: [
      {
        heading: 'Why equal splits create quiet resentment',
        paragraphs: [
          'In India, price gaps on the same menu are huge: a veg starter or dal might be ₹280–₹350, a non-veg main ₹520–₹650, and two cocktails plus VAT can easily cross ₹1,500 on their own. Asking a vegetarian non-drinker to pay ₹1,400 when their actual order was ₹480 isn’t “chill” — it just discourages them from joining next time.',
        ],
      },
      {
        heading: 'A clean 4-step etiquette that works for every table',
        paragraphs: [
          'You don’t need to turn dinner into an accounting audit. Keep it fast and transparent:',
        ],
        bullets: [
          'One person pays the bill (especially if someone has a good District, Zomato, or credit card offer) and takes a clear photo of the full thermal receipt.',
          'Shared veg starters and breads get split among everyone who ate them; non-veg dishes only among the non-veg eaters; alcohol + VAT only among the drinkers.',
          'Send one clean itemized summary in the WhatsApp group showing each person’s total — no one has to guess or ask “why is mine ₹1,120?”.',
          'Avoid forcing everyone to install an app or sign up just to see a single dinner split.',
        ],
      },
      {
        heading: 'Do it right at the table in under a minute',
        paragraphs: [
          'Open Split Bhejo in your browser (no login, no download), snap the receipt, swipe through the dishes tapping who had each one, enter what you actually paid after offers, and tap Send on WhatsApp. Everyone gets a fair total without anyone sitting with a calculator.',
        ],
      },
    ],
  },
];

export function getGuideBySlug(slug: string): GuideArticle | undefined {
  return GUIDES.find((g) => g.slug === slug);
}
