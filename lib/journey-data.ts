import type { Result } from "@/lib/analytics-data";
import type { ResolvedRange } from "@/lib/date-range";
import type { Journey } from "@/lib/journey";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/supabase";

export type StuckMatch = Database["public"]["Functions"]["dashboard_stuck_matches"]["Returns"][number];

export async function fetchJourney(range: ResolvedRange, zone: string | null): Promise<Result<Journey | null>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("dashboard_journey", { p_from: range.from, p_to: range.to, p_zone: zone ?? undefined });
  if (error) return { data: null, error: error.message };
  return { data: data as unknown as Journey, error: null };
}

export async function fetchStuckMatches(zone: string | null): Promise<Result<StuckMatch[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("dashboard_stuck_matches", { p_zone: zone ?? undefined });
  if (error) return { data: [], error: error.message };
  return { data: data ?? [], error: null };
}

export async function fetchZoneNames(): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("zones").select("name").order("name");
  return (data ?? []).map((z) => z.name);
}
