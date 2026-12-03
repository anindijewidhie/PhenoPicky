import React, { useEffect, useRef, useState } from 'react';
import type { PhenotypeProfile } from '../types/phenopicky';
import {
  getCachedUniquePlate,
  renderUniquePhenotypePlate,
} from '../utils/phenotypePlateRenderer';

interface PhenotypePlateImageProps {
  profile: PhenotypeProfile;
  sex: 'male' | 'female';
  customSrc?: string;
  alt: string;
  className?: string;
  eager?: boolean;
}

export function PhenotypePlateImage({
  profile,
  sex,
  customSrc,
  alt,
  className = 'w-full h-full object-cover object-top',
  eager = false,
}: PhenotypePlateImageProps) {
  const holderRef = useRef<HTMLDivElement | null>(null);
  const [src, setSrc] = useState<string>(() => {
    if (customSrc) return customSrc;
    const cached = getCachedUniquePlate(profile.id, sex);
    if (cached) return cached;
    return eager ? renderUniquePhenotypePlate(profile, sex, 320, 400) : '';
  });

  useEffect(() => {
    if (customSrc) {
      setSrc(customSrc);
      return;
    }

    const cached = getCachedUniquePlate(profile.id, sex);
    if (cached) {
      setSrc(cached);
      return;
    }

    if (eager) {
      setSrc(renderUniquePhenotypePlate(profile, sex, 320, 400));
      return;
    }

    const el = holderRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setSrc(renderUniquePhenotypePlate(profile, sex));
      return;
    }

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setSrc(renderUniquePhenotypePlate(profile, sex));
          obs.disconnect();
        }
      },
      { rootMargin: '220px 0px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [profile, sex, customSrc, eager]);

  return (
    <div ref={holderRef} className="w-full h-full bg-[#ebe4d5] dark:bg-[#1c1917]">
      {src ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          className={className}
        />
      ) : (
        <div
          className="w-full h-full animate-pulse"
          style={{
            background: `radial-gradient(circle at 50% 42%, #dfd6c3, #cbbfa7 88%)`,
          }}
        />
      )}
    </div>
  );
}
