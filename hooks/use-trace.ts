"use client";

import { useEffect, useState } from "react";
import { comboKey, loadTrace, type LoadedTrace } from "@/lib/data/traces";
import type { LayerId, ScenarioId } from "@/lib/types";

type State = {
  status: "loading" | "ready" | "error";
  data: LoadedTrace | null;
  error: string | null;
};

/** Trace du scénario pour les couches actives (API live, sinon précalculée). */
export function useTrace(scenario: ScenarioId, layers: LayerId[]): State {
  const key = `${scenario}|${comboKey(layers)}`;
  const [state, setState] = useState<State>({ status: "loading", data: null, error: null });

  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, status: "loading", error: null }));
    loadTrace(scenario, layers)
      .then((data) => alive && setState({ status: "ready", data, error: null }))
      .catch((e: Error) => alive && setState({ status: "error", data: null, error: e.message }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return state;
}
