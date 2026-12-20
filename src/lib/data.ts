import { DEFAULTS, type Content, type Item, type Settings } from "./content";
import { serverClient } from "./supabase";

/** Merge saved settings over defaults so new fields and sections never go missing. */
export const withDefaults = (saved: Partial<Settings> | null | undefined): Settings => {
  const s = { ...DEFAULTS.settings, ...(saved ?? {}) };
  const fill = <T extends { key: string }>(now: T[], all: T[]) => [...now, ...all.filter((x) => !now.some((y) => y.key === x.key))];
  return { ...s, sections: fill(s.sections, DEFAULTS.settings.sections), resumeSections: fill(s.resumeSections, DEFAULTS.settings.resumeSections) };
};

/** Published content. Uses the built-in copy until the admin has loaded content into Supabase. */
export async function getContent(): Promise<Content> {
  const db = serverClient();
  if (!db) return DEFAULTS;
  const [s, i] = await Promise.all([
    db.from("settings").select("data").eq("id", 1).maybeSingle(),
    db.from("items").select("id,collection,data,position,published").eq("published", true).order("position"),
  ]);
  if (s.error || i.error) {
    console.error("Supabase read failed, showing built-in content:", s.error?.message ?? i.error?.message);
    return DEFAULTS;
  }
  if (!s.data) return DEFAULTS;
  return { settings: withDefaults(s.data.data), items: i.data as Item[] };
}
