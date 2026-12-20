import type { Metadata, Viewport } from "next";
import { Besley, Public_Sans } from "next/font/google";
import { getContent } from "@/lib/data";
import { href } from "@/lib/content";
import "./globals.css";

const display = Besley({ subsets: ["latin"], variable: "--display" });
const sans = Public_Sans({ subsets: ["latin"], variable: "--sans" });
const site = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const viewport: Viewport = { themeColor: "#f5f8fc", colorScheme: "light" };
export async function generateMetadata(): Promise<Metadata> {
  const { settings: s } = await getContent();
  const photo = href(s.photo), logo = href(s.logo);
  return {
    metadataBase: new URL(site), title: s.seoTitle, description: s.seoDescription, alternates: { canonical: "/" },
    icons: logo ? { icon: logo, shortcut: logo, apple: logo } : undefined,
    appleWebApp: { title: s.name },
    openGraph: { title: s.seoTitle, description: s.seoDescription, type: "profile", url: "/", images: photo ? [photo] : [] },
  };
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${display.variable} ${sans.variable}`}><body>{children}</body></html>;
}
