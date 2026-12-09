"use client";

import { createContext, useContext } from "react";
import type { Step } from "@/lib/live/steps";

export interface Playback {
  step: Step | null;
  progress: number;
  /** Historique des arêtes à l'instant courant. */
  edges: Record<string, { tainted: boolean; blocked: boolean; used: boolean }>;
}

export const PlaybackContext = createContext<Playback>({ step: null, progress: 1, edges: {} });
export const usePlayback = () => useContext(PlaybackContext);
