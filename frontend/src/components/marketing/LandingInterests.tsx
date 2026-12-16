'use client';

import { useEffect } from 'react';
import { trackLandingInterest } from '@/src/services/siteAnalytics';

export function LandingInterests() {
  useEffect(() => {
    const video = document.querySelector('.landing-welcome-video');
    const play = () => trackLandingInterest('video');
    video?.addEventListener('playing', play, { once: true });
    const sections = new Map([
      ['.lc-feature--interviews', 'interviews'], ['.lc-feature--clinical', 'review'],
      ['.lc-feature--evaluation', 'evaluation'], ['.lc-feature--superlink', 'link'],
      ['.lc-feature--workshop', 'workshop'], ['.lc-practice', 'practice'], ['#costos', 'costs'],
    ] as const);
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.intersectionRatio < 0.25) continue;
        for (const [selector, key] of sections) {
          if (entry.target.matches(selector)) trackLandingInterest(key);
        }
        observer?.unobserve(entry.target);
      }
    }, { threshold: 0.25 });
    for (const selector of sections.keys()) {
      const element = document.querySelector(selector);
      if (element) observer?.observe(element);
    }
    return () => { observer?.disconnect(); video?.removeEventListener('playing', play); };
  }, []);
  return null;
}
