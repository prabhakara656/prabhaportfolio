import Site from "@/components/Site";
import { getContent } from "@/lib/data";
import { href } from "@/lib/content";

export const revalidate = 60;

export default async function Page() {
  const content = await getContent();
  const s = content.settings;
  const person = {
    "@context": "https://schema.org", "@type": "Person", name: s.name, jobTitle: s.role, email: `mailto:${s.email}`,
    sameAs: [s.linkedin, s.github, s.cloudProfile, s.website].map(href).filter(Boolean),
  };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person).replace(/</g, "\\u003c") }} /><Site content={content} /></>;
}
