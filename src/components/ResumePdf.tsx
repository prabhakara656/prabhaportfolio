import { Document, Link, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import { href, list, of, text, type Content, type Item, type ResumeSection } from "@/lib/content";

/* One column, standard fonts, plain headings and real text: what resume scanners read reliably. */
const st = StyleSheet.create({
  page: { paddingVertical: 34, paddingHorizontal: 42, fontFamily: "Helvetica", fontSize: 10, lineHeight: 1.35, color: "#111111" },
  name: { fontFamily: "Helvetica-Bold", fontSize: 20, lineHeight: 1.2 },
  title: { fontSize: 11.5, marginTop: 2 },
  contact: { marginTop: 4, fontSize: 9.5 },
  h: { fontFamily: "Helvetica-Bold", fontSize: 11.5, marginTop: 9, marginBottom: 3.5, paddingBottom: 2, borderBottomWidth: 0.8, borderBottomColor: "#333333" },
  b: { fontFamily: "Helvetica-Bold" },
  entry: { marginBottom: 6 },
  small: { marginBottom: 3 },
  bullet: { flexDirection: "row", paddingLeft: 6 },
  dot: { width: 10 },
  link: { color: "#111111", textDecoration: "none" },
});

/* Helvetica has no glyphs for some typed punctuation, so use plain forms. */
const clean = (v: string) =>
  v.replace(/[\u2012-\u2015]/g, "-").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u2026/g, "...").replace(/[^\x20-\x7e\xa0-\xff\n]/g, "");
const join = (...v: string[]) => clean(v.filter(Boolean).join(", "));
const short = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <View><Text style={st.h} minPresenceAhead={40}>{title}</Text>{children}</View>
);
const Bullets = ({ rows }: { rows: string[] }) => (
  <>{rows.map((r, n) => <View style={st.bullet} key={n} wrap={false}><Text style={st.dot}>{"\u2022"}</Text><Text style={{ flex: 1 }}>{clean(r)}</Text></View>)}</>
);
/* Title, place and date stay in one line of text so scanners never separate them. */
const Head = ({ title, rest }: { title: string; rest: string[] }) => (
  <Text><Text style={st.b}>{clean(title)}</Text>{rest.filter(Boolean).map((x) => ` | ${clean(x)}`).join("")}</Text>
);

export default function ResumePdf({ content }: { content: Content }) {
  const s = content.settings;
  const get = (k: Item["collection"]) => of(content, k, true);
  const links = [s.linkedin, s.github, s.website].map(href).filter(Boolean);
  const skills = get("skills");
  /* Keep each entry's title, place and date together; order, headings and visibility come from the admin. */
  const body: Record<ResumeSection["key"], () => ReactNode> = {
    summary: () => s.resumeSummary.trim() ? <Text>{clean(s.resumeSummary)}</Text> : null,
    skills: () => skills.map((i) => <Text key={i.id}><Text style={st.b}>{clean(text(i, "group"))}: </Text>{clean(list(i, "skills").join(", "))}</Text>),
    experience: () => get("experience").map((i) => (
      <View key={i.id} style={st.entry}><Head title={text(i, "role")} rest={[text(i, "company"), text(i, "location"), text(i, "period")]} /><Bullets rows={list(i, "bullets")} /></View>)),
    projects: () => get("projects").map((i) => (
      <View key={i.id} style={st.entry}><Head title={text(i, "name")} rest={[text(i, "period")]} />
        {list(i, "tech").length > 0 && <Text>Technologies: {clean(list(i, "tech").join(", "))}</Text>}
        <Bullets rows={list(i, "bullets")} />
        {[text(i, "live"), text(i, "code")].map(href).filter(Boolean).map((l) => <Link key={l} style={st.link} src={l}>{short(l)}</Link>)}</View>)),
    education: () => get("education").map((i) => (
      <View key={i.id} style={st.small} wrap={false}><Head title={join(text(i, "degree"), text(i, "field"))} rest={[text(i, "school"), text(i, "period"), text(i, "score")]} /></View>)),
    certifications: () => get("certifications").map((i) => (
      <View key={i.id} style={st.small} wrap={false}><Head title={text(i, "name")} rest={[text(i, "issuer"), text(i, "period")]} />{text(i, "description") ? <Text>{clean(text(i, "description"))}</Text> : null}</View>)),
    extras: () => get("extras").map((i) => (
      <View key={i.id} style={st.small} wrap={false}><Head title={text(i, "name")} rest={[text(i, "period")]} />{text(i, "description") ? <Text>{clean(text(i, "description"))}</Text> : null}</View>)),
  };
  return (
    <Document title={`${s.name} Resume`} author={s.name} subject={s.resumeTitle} keywords={skills.flatMap((i) => list(i, "skills")).join(", ")}>
      <Page size="A4" style={st.page}>
        <Text style={st.name}>{clean(s.name)}</Text>
        <Text style={st.title}>{clean(s.resumeTitle)}</Text>
        <Text style={st.contact}>{[s.location, s.resumePhone ? s.phone : "", s.email].filter(Boolean).map(clean).join(" | ")}</Text>
        {links.length > 0 && <Text style={{ fontSize: 9.5 }}>{links.map((l, n) => <Text key={l}>{n ? " | " : ""}<Link style={st.link} src={l}>{short(l)}</Link></Text>)}</Text>}
        {s.resumeSections.filter((x) => x.visible).map((x) => {
          const inside = body[x.key]?.();
          return inside && (!Array.isArray(inside) || inside.length > 0) ? <Section key={x.key} title={clean(x.title)}>{inside}</Section> : null;
        })}
      </Page>
    </Document>
  );
}
