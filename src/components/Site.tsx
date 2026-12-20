import { Fragment, type CSSProperties, type ReactNode } from "react";
import { href, list, of, text, type Content, type Item, type Section } from "@/lib/content";
import { ContactForm, HeroVideo, Menu, Surface, Tilt } from "./Interactive";

const Out = ({ to, children, className }: { to: string; children: ReactNode; className?: string }) => {
  const url = href(to);
  return url ? <a className={className} href={url} target="_blank" rel="noreferrer">{children}</a> : null;
};
/* Certificate and project pictures can come from any address set in the admin. */
const Pic = ({ src, alt, calm }: { src: string; alt: string; calm: boolean }) => {
  const url = href(src);
  return url ? <Tilt calm={calm} className="picture"><a href={url} target="_blank" rel="noreferrer"><img src={url} alt={alt} loading="lazy" /></a></Tilt> : null;
};
const Points = ({ i }: { i: Item }) => list(i, "bullets").length ? <ul className="points">{list(i, "bullets").map((b, n) => <li key={n}>{b}</li>)}</ul> : null;

export default function Site({ content }: { content: Content }) {
  const s = content.settings, calm = s.calmMotion;
  const body: Record<Section["key"], () => ReactNode> = {
    about: () => s.about ? <div className="about"><p>{s.about}</p>
      <dl>{s.location && <div><dt>Based in</dt><dd>{s.location}</dd></div>}{s.role && <div><dt>Focus</dt><dd>{s.role}</dd></div>}{s.available && s.availableText && <div><dt>Status</dt><dd>{s.availableText}</dd></div>}</dl></div> : null,
    experience: () => of(content, "experience").map((i) => <article className="row" key={i.id}>
      <p className="when">{text(i, "period")}</p>
      <div><h3>{text(i, "role")}</h3><p className="sub">{[text(i, "company"), text(i, "location")].filter(Boolean).join(", ")}</p><Points i={i} /><Out to={text(i, "link")}>Visit website</Out></div></article>),
    projects: () => of(content, "projects").map((i) => <article className={`project ${text(i, "image") ? "has-picture" : ""}`} key={i.id}>
      <div><h3>{text(i, "name")}</h3><p className="sub">{text(i, "period")}</p><p className="lead">{text(i, "summary")}</p><Points i={i} />
        {list(i, "tech").length > 0 && <p className="tech">Made with {list(i, "tech").join(", ")}.</p>}
        <p className="links"><Out to={text(i, "live")}>Open the project</Out><Out to={text(i, "code")}>See the code</Out></p></div>
      <Pic src={text(i, "image")} alt={`${text(i, "name")} screenshot`} calm={calm} /></article>),
    skills: () => { const g = of(content, "skills"); return g.length ? <dl className="skills">{g.map((i) => <div key={i.id}><dt>{text(i, "group")}</dt><dd>{list(i, "skills").map((k) => <span key={k}>{k}</span>)}</dd></div>)}</dl> : null; },
    certifications: () => { const g = of(content, "certifications"); return g.length ? <div className="certs">{g.map((i) => <article key={i.id} className={text(i, "image") ? "cert has-picture" : "cert"}>
      <Pic src={text(i, "image")} alt={`${text(i, "name")} certificate`} calm={calm} />
      <div><h3>{text(i, "name")}</h3><p className="sub">{[text(i, "issuer"), text(i, "period")].filter(Boolean).join(", ")}</p><p>{text(i, "description")}</p><Out to={text(i, "link")}>Verify this</Out></div></article>)}</div> : null; },
    education: () => {
      const g = of(content, "education");
      return g.length ? <ol className={`steps ${g.length > 5 ? "many" : ""}`}>{g.map((i, n) => (
        <li key={i.id} className={n === 0 ? "now" : ""} style={{ "--up": g.length - 1 - n } as CSSProperties}>
          <p className="year">{text(i, "period")}</p><h3>{text(i, "degree")}</h3>{text(i, "field") && <p className="field">{text(i, "field")}</p>}
          <p className="school">{text(i, "school")}</p>{text(i, "score") && <p className="mark">{text(i, "score")}</p>}</li>))}</ol> : null;
    },
    extras: () => of(content, "extras").map((i) => <article className="row" key={i.id}><p className="when">{text(i, "period")}</p>
      <div><h3>{text(i, "name")}</h3><p>{text(i, "description")}</p><Out to={text(i, "link")}>See more</Out><Pic src={text(i, "image")} alt={text(i, "name")} calm={calm} /></div></article>),
    contact: () => <div className="contact"><div><p className="lead"><a href={`mailto:${s.email}`}>{s.email}</a></p>
      <ul>{s.showPhone && s.phone && <li><a href={`tel:${s.phone.replace(/\s/g, "")}`}>{s.phone}</a></li>}
        {([["LinkedIn", s.linkedin], ["GitHub", s.github], ["Google Cloud profile", s.cloudProfile], ["Website", s.website]] as const).map(([n, u]) => href(u) && <li key={n}><Out to={u}>{n}</Out></li>)}</ul></div>
      <ContactForm email={s.email} /></div>,
  };
  const shown = s.sections.filter((x) => x.visible).map((x) => ({ ...x, node: body[x.key]?.() })).filter((x) => Array.isArray(x.node) ? x.node.length > 0 : x.node);
  const photo = href(s.photo), logo = href(s.logo), video = s.showVideo ? href(s.heroVideo) : "";
  const surfaceBefore = shown.some((x) => x.key === "skills") ? "skills" : shown.at(-1)?.key;
  return (
    <div className="site" style={{ "--accent": s.accent, "--highlight": s.highlight } as CSSProperties}>
      {video && <div className="watermark"><HeroVideo src={video} poster={href(s.heroPoster)} calm={calm} /></div>}
      <a className="skip" href="#main">Skip to content</a>
      <header className="top"><a className="brand" href="#main">{logo && <img src={logo} alt="" width={40} height={40} />}{s.name}</a>
        <Menu links={shown.map((x) => ({ key: x.key, title: x.title }))} /></header>
      <main id="main">
          <section className="hero">
            <div className="hero-copy"><h1>{s.name}</h1><p className="headline">{s.headline}</p><p className="role">{s.role}{s.available && s.availableText ? `. ${s.availableText}.` : "."}</p>
              <p className="actions"><a className="button" href="/resume.pdf?download">Download resume</a><a className="button quiet" href="/resume.pdf" target="_blank">View resume</a><a className="button quiet" href="#contact">Contact me</a></p></div>
            {photo && <Tilt calm={calm} className="portrait"><img src={photo} alt={`Portrait of ${s.name}`} width={384} height={438} fetchPriority="high" /></Tilt>}
          </section>
        {shown.map((x) => <Fragment key={x.key}>
          {s.show3d && x.key === surfaceBefore && <div className="landscape"><Surface accent={s.accent} highlight={s.highlight} calm={calm} /><p>Gradient descent, the way a model learns. Click the surface to drop the ball somewhere new.</p></div>}
          <section className="block" id={x.key}><h2>{x.title}</h2><div>{x.node}</div></section></Fragment>)}
      </main>
      <footer><p className="brand">{logo && <img src={logo} alt="" width={40} height={40} />}{s.name}</p><p className="footer-links"><a href="/resume.pdf" target="_blank">View resume</a><a href="/resume.pdf?download">Download resume</a></p></footer>
    </div>
  );
}
