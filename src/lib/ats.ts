import { list, of, onPdf, text, type Content } from "./content";

export type Check = { label: string; points: number; pass: boolean; fix: string };
const VERBS = /^(built|developed|completed|earned|analy[sz]ed|prepared|collaborated|used|designed|created|led|improved|implemented|trained|deployed|automated|reduced|increased|tested|wrote|managed|delivered|integrated|optimi[sz]ed|researched|evaluated|applied|launched|presented|organi[sz]ed|achieved|collected|cleaned|visuali[sz]ed|engineered|maintained|won|taught|mentored)\b/i;

export function checkResume(c: Content): Check[] {
  const s = c.settings;
  const exp = of(c, "experience", true), proj = of(c, "projects", true), edu = of(c, "education", true);
  const skills = of(c, "skills", true).flatMap((i) => list(i, "skills"));
  const bullets = [...exp, ...proj].flatMap((i) => list(i, "bullets"));
  const summary = s.resumeSections.some((x) => x.key === "summary" && x.visible) ? s.resumeSummary : "";
  const words = summary.trim().split(/\s+/).filter(Boolean).length;
  const C = (label: string, points: number, pass: boolean, fix: string): Check => ({ label, points, pass, fix });
  return [
    C("Name, email and phone", 12, !!s.name && s.resumePhone && /\S+@\S+\.\S+/.test(s.email) && s.phone.replace(/\D/g, "").length >= 10, "Add all three in Profile, and show the phone in Resume."),
    C("LinkedIn address", 8, /linkedin\.com\/in\/[\w-]+/i.test(s.linkedin), "Add the full linkedin.com/in/ address in Profile."),
    C("GitHub or website link", 5, !!(s.github || s.website), "Add a link in Profile."),
    C("Target job title", 8, s.resumeTitle.trim().length > 3, "Add a job title in Resume."),
    C("Summary of 30 to 80 words", 10, words >= 30 && words <= 80, `It has ${words} words now. Edit it in Resume.`),
    C("At least 12 skills", 12, skills.length >= 12, "Add skills in Skills."),
    C("Experience with dates and details", 12, exp.length > 0 && exp.every((i) => !!text(i, "role") && !!text(i, "company") && list(i, "bullets").length >= 2), "Each role needs a company and two or more points."),
    C("Calendar dates on every role", 8, exp.length > 0 && exp.every((i) => /\b(19|20)\d{2}\b/.test(text(i, "period"))), "Use months and years, such as Aug 2026 - Nov 2026."),
    C("Points start with action verbs", 8, bullets.length > 0 && bullets.every((b) => VERBS.test(b.trim())), "Start each point with a verb such as Built or Analysed."),
    C("Results include numbers", 5, bullets.filter((b) => /\d/.test(b)).length >= 2, "Add real numbers to at least two points."),
    C("Project with technologies", 6, proj.some((i) => list(i, "tech").length >= 3), "Add a project with its technologies."),
    C("Education with years", 6, edu.length > 0 && edu.every((i) => /\d{4}/.test(text(i, "period"))), "Add a year to each entry."),
  ];
}
export const score = (checks: Check[]) => checks.reduce((n, c) => n + (c.pass ? c.points : 0), 0);

const STOP = new Set("the and for with you your our are will have has this that from who can not but all any their they was were been its into out about over more than other such must should would could work working role team teams job company years year experience experienced strong good knowledge ability skills skill required requirements preferred looking join using use used new also well including etc per based help plus candidate candidates understanding responsibilities".split(" "));

/** Words that matter in a job advert, and whether the resume already has them. */
export function matchJob(c: Content, advert: string) {
  const s = c.settings;
  const resume = [s.resumeTitle, s.resumeSummary, ...c.items.filter((i) => i.published && onPdf(c, i)).flatMap((i) => Object.values(i.data).flat().map(String))].join(" ").toLowerCase();
  const tokens = (t: string) => t.toLowerCase().match(/[a-z][a-z0-9+#.]*[a-z0-9+#]|\bc\b/g) ?? [];
  const have = new Set(tokens(resume));
  const count = new Map<string, number>();
  for (const w of tokens(advert)) if (w.length > 1 && !STOP.has(w)) count.set(w, (count.get(w) ?? 0) + 1);
  const top = [...count].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([w]) => w);
  return { found: top.filter((w) => have.has(w)), missing: top.filter((w) => !have.has(w)) };
}
