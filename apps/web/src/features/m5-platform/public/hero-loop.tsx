"use client";

import { useEffect, useRef } from "react";
import styles from "./landing.module.css";

/**
 * The Ethereum hero loop from the old landing page. It was a 12 MB GIF; it is now
 * a ~150 KB video with the same artwork as its poster. Visitors who ask for
 * reduced motion see the still frame only.
 */
export function HeroLoop() {
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      if (query.matches) element.pause();
      else void element.play().catch(() => undefined);
    };
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  return (
    <video
      ref={video}
      className={styles.heroVideo}
      poster="/landing/hero-poster.webp"
      width={640}
      height={608}
      autoPlay
      muted
      loop
      playsInline
      preload="metadata"
      aria-hidden="true"
      tabIndex={-1}
    >
      <source src="/landing/hero-loop.webm" type="video/webm" />
      <source src="/landing/hero-loop.mp4" type="video/mp4" />
    </video>
  );
}
