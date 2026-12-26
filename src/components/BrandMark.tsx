export default function BrandMark({ size = 28 }: { size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand-mark.png"
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      style={{
        display: 'block',
        flexShrink: 0,
        borderRadius: Math.round(size * 0.24),
      }}
    />
  );
}
