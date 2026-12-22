/** A 16:9 image, or an empty frame while there is no image yet. */
export function Frame({ src, className = "", children }: { src: string | null; className?: string; children?: React.ReactNode }) {
  if (src) return <img src={src} alt="" loading="lazy" className={`aspect-video w-full object-cover ${className}`} />;
  return <span className={`grid aspect-video w-full place-items-center border border-dashed border-line-strong bg-coal text-ash ${className}`}>{children}</span>;
}
