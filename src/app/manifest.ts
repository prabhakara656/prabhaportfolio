import type { MetadataRoute } from "next";
import { href } from "@/lib/content";
import { getContent } from "@/lib/data";

export const revalidate = 60;

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { settings: s } = await getContent();
  const logo = href(s.logo);
  return {
    name: s.seoTitle, short_name: s.name, start_url: "/", display: "browser",
    background_color: "#f5f8fc", theme_color: "#f5f8fc",
    icons: logo ? [{ src: logo, sizes: "any" }] : [],
  };
}
