"use client";

import { useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";

export const SPEEDS = [0.5, 1, 2, 4] as const;
export type Speed = (typeof SPEEDS)[number];

/** Durée d'une étape à vitesse 1× (ms). */
const BASE_MS = 1100;

/**
 * Lecteur pas à pas : `index` = étape courante (-1 = avant le début),
 * `progress` ∈ [0, 1] = avancement de l'animation de cette étape.
 */
export function usePlayer(length: number, resetKey: string) {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(-1);
  const [progress, setProgress] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const raf = useRef<number | null>(null);
  const last = useRef<number | null>(null);
  const timer = useRef<number | null>(null);
  const pos = useRef({ index: -1, progress: 1 });

  // Nouvelle trace : retour au début.
  useEffect(() => {
    pos.current = { index: -1, progress: 1 };
    setIndex(-1);
    setProgress(1);
    setPlaying(false);
  }, [resetKey]);

  useEffect(() => {
    if (!playing) return;
    const stepMs = BASE_MS / speed;
    const tick = (now: number) => {
      const dt = last.current == null ? 0 : now - last.current;
      last.current = now;
      let { index: i, progress: p } = pos.current;
      if (p >= 1) {
        // Pause courte entre deux étapes, puis étape suivante.
        if (i >= length - 1) {
          setPlaying(false);
          return;
        }
        i += 1;
        p = reduce ? 1 : 0;
      } else {
        p = Math.min(1, p + dt / stepMs);
      }
      pos.current = { index: i, progress: p };
      setIndex(i);
      setProgress(p);
      if (reduce && p >= 1) {
        // Sans animation : on marque une pause d'une étape entière.
        timer.current = window.setTimeout(() => {
          raf.current = requestAnimationFrame(tick);
        }, stepMs);
        last.current = null;
        return;
      }
      raf.current = requestAnimationFrame(tick);
    };
    last.current = null;
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current != null) cancelAnimationFrame(raf.current);
      if (timer.current != null) window.clearTimeout(timer.current);
      raf.current = null;
      timer.current = null;
      last.current = null;
    };
  }, [playing, speed, length, reduce]);

  const seek = useCallback(
    (i: number) => {
      const n = Math.max(-1, Math.min(length - 1, i));
      pos.current = { index: n, progress: 1 };
      setIndex(n);
      setProgress(1);
    },
    [length],
  );

  const toggle = useCallback(() => {
    setPlaying((p) => {
      if (!p && pos.current.index >= length - 1 && pos.current.progress >= 1) {
        // Fin atteinte : relecture depuis le début.
        pos.current = { index: -1, progress: 1 };
        setIndex(-1);
        setProgress(1);
      }
      return !p;
    });
  }, [length]);

  return {
    index,
    progress,
    playing,
    speed,
    setSpeed,
    toggle,
    pause: () => setPlaying(false),
    next: () => (setPlaying(false), seek(pos.current.index + 1)),
    prev: () => (setPlaying(false), seek(pos.current.index - 1)),
    restart: () => (seek(-1), setPlaying(true)),
    seek: (i: number) => (setPlaying(false), seek(i)),
  };
}
