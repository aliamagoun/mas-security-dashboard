/**
 * Chargement des JSON de public/data au moment du build (composants serveur).
 * Le site est exporté en statique : ces lectures n'ont lieu qu'à la compilation.
 */
import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { AlertRecord, EngineId, EngineResults, Meta, TraceIndexEntry } from "@/lib/types";

const DATA_DIR = path.join(process.cwd(), "public", "data");

async function readJson<T>(rel: string): Promise<T> {
  return JSON.parse(await readFile(path.join(DATA_DIR, rel), "utf-8")) as T;
}

export const getMeta = () => readJson<Meta>("meta.json");
export const getEngineResults = (id: EngineId) => readJson<EngineResults>(`results/${id}.json`);
export async function getAllEngineResults(): Promise<Record<EngineId, EngineResults>> {
  const [mock, llama3, pire_cas] = await Promise.all(
    (["mock", "llama3", "pire_cas"] as const).map(getEngineResults),
  );
  return { mock, llama3, pire_cas };
}
export const getTraceIndex = () =>
  readJson<{ engine: string; obedience: number; seed: number; layers: string[]; traces: TraceIndexEntry[] }>(
    "traces/index.json",
  );
export const getAlerts = () => readJson<{ count: number; alerts: AlertRecord[] }>("alerts.json");
