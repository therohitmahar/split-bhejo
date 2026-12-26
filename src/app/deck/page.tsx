import type { Metadata } from 'next';
import DeckSplitter from '@/components/DeckSplitter';

export const metadata: Metadata = {
  title: 'Split Bhejo — Deck Mode Prototype',
  robots: { index: false, follow: false },
};

export default function DeckProtoPage() {
  return <DeckSplitter />;
}
