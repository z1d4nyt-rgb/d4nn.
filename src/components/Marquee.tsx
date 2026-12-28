import type { CSSProperties } from 'react';

type MarqueeVariant = 'light' | 'outline' | 'dark';

interface MarqueeProps {
  items: readonly string[];
  variant?: MarqueeVariant;
  speed?: number;
  reverse?: boolean;
  pauseOnHover?: boolean;
  repeat?: number;
  className?: string;
}

export function Marquee({
  items,
  variant = 'light',
  speed = 30,
  reverse = false,
  pauseOnHover = false,
  repeat = 2,
  className = '',
}: MarqueeProps) {
  const half = Array.from({ length: repeat }, () => items).flat();
  const group = (key: string) => (
    <div className="marquee__group" key={key} aria-hidden="true">
      {half.map((item, index) => (
        <span className="marquee__item" key={`${key}-${index}`}>
          {item}
          <span className="marquee__star">✦</span>
        </span>
      ))}
    </div>
  );

  return (
    <div
      className={`marquee marquee--${variant} ${pauseOnHover ? 'marquee--pause' : ''} ${className}`}
      aria-hidden="true"
    >
      <div
        className="marquee__track"
        style={
          {
            '--marquee-duration': `${speed}s`,
            '--marquee-direction': reverse ? 'reverse' : 'normal',
          } as CSSProperties
        }
      >
        {group('a')}
        {group('b')}
      </div>
    </div>
  );
}
