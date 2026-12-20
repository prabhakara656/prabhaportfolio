"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { COLLECTIONS, DEFAULTS, FORMS, list, text, type Collection, type Content, type Field, type Item, type Settings, type Value } from "@/lib/content";
import { withDefaults } from "@/lib/data";
import { browserClient } from "@/lib/supabase";
import { HeroVideo } from "./Interactive";
import { checkResume, matchJob, score } from "@/lib/ats";

type Message = { id: string; name: string; email: string; message: string; read: boolean; created_at: string };
type Tab = "profile" | "layout" | Collection | "resume" | "resumeEdit" | "messages" | "backup" | "account";
type Act = (done: string, job: () => Promise<void>, publicChange?: boolean) => Promise<boolean>;
type Common = { upload: (f: File) => Promise<string>; busy: boolean; touch: () => void; clear: () => void; notify: (t: string) => void };
const fail = (e: { message: string } | null) => { if (e) throw new Error(e.message); };
const now = () => new Date().toISOString();

export default function Admin() {
  const db = useMemo(browserClient, []);
  if (!db) return (
    <main className="gate"><h1>Admin</h1>
      <p>The database is not connected yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to this project in Vercel, then redeploy.</p>
      <a href="/">Back to the portfolio</a></main>
  );
  /* The video sits above the sign-in step, so it plays once and does not restart after signing in. */
  return <><div className="admin-bg"><HeroVideo src={DEFAULTS.settings.heroVideo} poster={DEFAULTS.settings.heroPoster} calm={false} /></div><Gate db={db} /></>;
}

function Gate({ db }: { db: SupabaseClient }) {
  const [session, setSession] = useState<Session | null>();
  const [allowed, setAllowed] = useState<boolean>();
  const [recover, setRecover] = useState(false);
  useEffect(() => {
    db.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = db.auth.onAuthStateChange((event, s) => { if (event === "PASSWORD_RECOVERY") setRecover(true); setSession(s); });
    return () => data.subscription.unsubscribe();
  }, [db]);
  const user = session?.user.id;
  useEffect(() => {
    let live = true;
    setAllowed(undefined);
    if (user) db.rpc("is_admin").then(({ data }) => { if (live) setAllowed(data === true); });
    return () => { live = false; };
  }, [db, user]);
  if (session === undefined || (session && allowed === undefined)) return <main className="gate"><p role="status">Loading</p></main>;
  if (!session) return <SignIn db={db} />;
  if (recover) return <main className="gate"><h1>Set a new password</h1><Password db={db} done={() => setRecover(false)} /></main>;
  if (!allowed) return (
    <main className="gate"><h1>No admin access</h1><p>{session.user.email} is signed in but is not on the admin list. Ask an admin to add this email.</p>
      <button className="button" onClick={() => db.auth.signOut()}>Sign out</button></main>
  );
  return <Panel db={db} session={session} />;
}

function SignIn({ db }: { db: SupabaseClient }) {
  const [mode, setMode] = useState<"in" | "up" | "reset">("in");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true); setNote("");
    const f = new FormData(e.currentTarget), email = String(f.get("email")).trim(), password = String(f.get("password") ?? "");
    const redirect = `${location.origin}/admin`;
    if (mode === "in") {
      const { error } = await db.auth.signInWithPassword({ email, password });
      if (error) setNote(error.message);
    } else if (mode === "up") {
      const { data, error } = await db.auth.signUp({ email, password, options: { emailRedirectTo: redirect } });
      setNote(error ? error.message : data.session ? "" : "Check your email and open the link to confirm the account. Then sign in.");
    } else {
      const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: redirect });
      setNote(error ? error.message : "If that account exists, a reset link is on its way.");
    }
    setBusy(false);
  };
  const label = { in: "Sign in", up: "Create admin account", reset: "Send reset link" }[mode];
  return (
    <main className="gate"><h1>{label}</h1>
      <form onSubmit={go}>
        <label>Email<input name="email" type="email" required autoComplete="username" /></label>
        {mode !== "reset" && <label>Password<input name="password" type="password" required minLength={mode === "up" ? 10 : 1} autoComplete={mode === "up" ? "new-password" : "current-password"} />{mode === "up" && <small>At least 10 characters.</small>}</label>}
        <button className="button" disabled={busy}>{label}</button><p role="status">{note}</p>
      </form>
      <p className="switch">
        {mode !== "in" && <button onClick={() => setMode("in")}>Sign in</button>}
        {mode !== "up" && <button onClick={() => setMode("up")}>Create admin account</button>}
        {mode !== "reset" && <button onClick={() => setMode("reset")}>Forgot password</button>}
      </p></main>
  );
}

function Password({ db, done }: { db: SupabaseClient; done?: () => void }) {
  const [note, setNote] = useState("");
  return (
    <form className="stack" onSubmit={async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const { error } = await db.auth.updateUser({ password: String(new FormData(form).get("password")) });
      setNote(error ? error.message : "Password changed");
      if (!error) { form.reset(); done?.(); }
    }}>
      <label>New password<input name="password" type="password" minLength={10} required autoComplete="new-password" /></label>
      <button className="button">Change password</button><p role="status">{note}</p>
    </form>
  );
}

function Panel({ db, session }: { db: SupabaseClient; session: Session }) {
  const [tab, setTab] = useState<Tab>("profile");
  const [menu, setMenu] = useState(false);
  const [content, setContent] = useState<Content>();
  const [empty, setEmpty] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [toast, setToast] = useState<{ text: string; bad?: boolean }>();
  const [busy, setBusy] = useState(false);
  const dirty = useRef(false);

  const load = useCallback(async () => {
    const [s, i, m] = await Promise.all([
      db.from("settings").select("data").eq("id", 1).maybeSingle(),
      db.from("items").select("id,collection,data,position,published").order("position"),
      db.from("messages").select("*").order("created_at", { ascending: false }),
    ]);
    fail(s.error); fail(i.error); fail(m.error);
    setEmpty(!s.data);
    setMessages(m.data as Message[]);
    setContent({ settings: withDefaults(s.data?.data), items: i.data as Item[] });
  }, [db]);
  useEffect(() => { load().catch((e) => setToast({ text: e.message, bad: true })); }, [load]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, []);

  /** Run a change, reload, and refresh the public page. Returns whether it worked. */
  const act: Act = async (done, job, publicChange = true) => {
    setBusy(true); setToast(undefined);
    try {
      await job();
      await load();
      let out = done;
      if (publicChange) {
        dirty.current = false;
        const token = (await db.auth.getSession()).data.session?.access_token;
        const r = await fetch("/api/revalidate", { method: "POST", headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
        if (!r?.ok) out += ". The public page will update within a minute.";
      }
      setToast({ text: out });
      return true;
    } catch (e) {
      setToast({ text: `Not saved. ${(e as Error).message}`, bad: true });
      return false;
    } finally { setBusy(false); }
  };
  const upload = async (file: File) => {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Use a JPG, PNG or WebP picture.");
    if (file.size > 8 * 1024 * 1024) throw new Error("The picture must be under 8 MB.");
    const path = `${crypto.randomUUID()}.${file.type.split("/")[1]}`;
    fail((await db.storage.from("media").upload(path, file, { contentType: file.type, cacheControl: "31536000" })).error);
    return db.storage.from("media").getPublicUrl(path).data.publicUrl;
  };
  const putSettings = async (s: Settings) => fail((await db.from("settings").upsert({ id: 1, data: s, updated_at: now() })).error);
  /** New rows go in before old ones come out, so a failure never leaves the site empty. */
  const replaceAll = async (c: Content) => {
    const old = await db.from("items").select("id");
    fail(old.error);
    const rows = c.items.map(({ collection, data, position, published }) => ({ collection, data, position, published }));
    if (rows.length) fail((await db.from("items").insert(rows)).error);
    if (old.data!.length) fail((await db.from("items").delete().in("id", old.data!.map((r) => r.id))).error);
    await putSettings(c.settings);
  };

  const open = (t: Tab) => {
    if (dirty.current && !confirm("Leave without saving your changes?")) return;
    dirty.current = false; setToast(undefined); setTab(t);
  };
  const unread = messages.filter((m) => !m.read).length;
  const names: [Tab, string][] = [
    ["profile", "Profile"], ["layout", "Sections and design"], ["experience", "Internships"], ["projects", "Projects"], ["skills", "Skills"],
    ["certifications", "Certificates"], ["education", "Education"], ["extras", "Achievements"], ["resumeEdit", "Resume"], ["resume", "Resume check"],
    ["messages", unread ? `Messages (${unread})` : "Messages"], ["backup", "Backup"], ["account", "Account"],
  ];
  const common: Common = { upload, busy, touch: () => { dirty.current = true; }, clear: () => { dirty.current = false; }, notify: (t) => setToast({ text: t, bad: true }) };

  let view: ReactNode = <p role="status">Loading</p>;
  if (content && empty) view = (
    <section><div className="bar"><h1>Load the starting content</h1></div><p>The database is empty. Load the content now on the site so you can edit it.</p>
      <button className="button" disabled={busy} onClick={() => act("Content loaded", () => replaceAll(DEFAULTS))}>Load content</button></section>
  );
  else if (content) {
    if (tab === "profile") view = <SettingsForm key="p" title="Profile" groups={PROFILE} settings={content.settings} save={(s) => act("Saved", () => putSettings(s))} {...common} />;
    else if (tab === "layout") view = <SettingsForm key="l" title="Sections and design" groups={DESIGN} settings={content.settings} save={(s) => act("Saved", () => putSettings(s))} sections="site" {...common} />;
    else if (tab === "resumeEdit") view = <SettingsForm key="r" title="Resume" groups={RESUME} settings={content.settings} save={(s) => act("Saved", () => putSettings(s))} sections="resume" links={<a href="/resume.pdf" target="_blank">View resume</a>} {...common} />;
    else if (tab === "resume") view = <Resume content={content} />;
    else if (tab === "messages") view = <Messages rows={messages}
      mark={(m) => act(m.read ? "Marked as unread" : "Marked as read", async () => fail((await db.from("messages").update({ read: !m.read }).eq("id", m.id)).error), false)}
      remove={(m) => confirm(`Delete the message from ${m.name}?`) && act("Deleted", async () => fail((await db.from("messages").delete().eq("id", m.id)).error), false)} />;
    else if (tab === "backup") view = <Backup content={content} busy={busy} restore={(c) => act("Backup restored", () => replaceAll({ ...c, settings: withDefaults(c.settings) }))} notify={common.notify} />;
    else if (tab === "account") view = <Account db={db} email={session.user.email ?? ""} act={act} />;
    else view = <Items key={tab} kind={tab} items={content.items.filter((i) => i.collection === tab)} {...common}
      save={(i) => act("Saved", async () => {
        const row = { collection: i.collection, data: i.data, position: i.position, published: i.published, updated_at: now() };
        fail((i.id ? await db.from("items").update(row).eq("id", i.id) : await db.from("items").insert(row)).error);
      })}
      remove={(i) => act("Deleted", async () => fail((await db.from("items").delete().eq("id", i.id)).error))}
      reorder={(rows) => act("Order saved", async () => {
        for (const r of await Promise.all(rows.map((i, position) => db.from("items").update({ position }).eq("id", i.id)))) fail(r.error);
      })} />;
  }
  return (
    <div className="admin">
      <aside className={menu ? "open" : ""}><p className="admin-name">Portfolio admin</p>
        <button className="menu-button" aria-expanded={menu} aria-controls="admin-menu" onClick={() => setMenu(!menu)}><i aria-hidden="true" />{menu ? "Close" : "Menu"}</button>
        <nav id="admin-menu" aria-label="Admin">{names.map(([k, n]) => <button key={k} aria-current={tab === k ? "page" : undefined} onClick={() => { open(k); setMenu(false); }}>{n}</button>)}</nav>
        <p className="aside-links"><a href="/" target="_blank">View site</a><a href="/resume.pdf" target="_blank">View resume</a><a href="/resume.pdf?download">Download resume</a><button onClick={() => db.auth.signOut()}>Sign out</button></p></aside>
      <main>{view}</main>
      <p role="status" className={`toast ${toast ? "show" : ""} ${toast?.bad ? "bad" : ""}`}>{toast?.text}</p>
    </div>
  );
}

function Input({ field, value, set, upload, notify }: { field: Field; value: Value | undefined; set: (v: Value) => void } & Pick<Common, "upload" | "notify">) {
  const str = typeof value === "string" ? value : "";
  const [raw, setRaw] = useState(Array.isArray(value) ? value.join(field.type === "tags" ? ", " : "\n") : "");
  const [loading, setLoading] = useState(false);
  if (field.type === "bool") return <label className="check"><input type="checkbox" checked={value === undefined ? true : value === true} onChange={(e) => set(e.target.checked)} />{field.label}</label>;
  if (field.type === "file") return (
    <div className="wide file"><span className="file-label">{field.label}</span>
      {str && <img src={str} alt="" />}
      <span><input value={str} placeholder="Paste a link, or choose a picture" onChange={(e) => set(e.target.value)} aria-label={`${field.label} link`} />
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={loading} aria-label={`Upload ${field.label}`} onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setLoading(true);
          try { set(await upload(f)); } catch (x) { notify((x as Error).message); }
          setLoading(false);
        }} />{loading && "Uploading"}</span></div>
  );
  return (
    <label className={field.type === "text" ? "" : "wide"}>{field.label}
      {field.type === "text" && <input value={str} onChange={(e) => set(e.target.value)} />}
      {field.type === "long" && <textarea rows={4} value={str} onChange={(e) => set(e.target.value)} />}
      {(field.type === "list" || field.type === "tags") && <textarea rows={field.type === "list" ? 5 : 3} value={raw} onChange={(e) => {
        setRaw(e.target.value);
        set(e.target.value.split(field.type === "tags" ? /[,\n]/ : "\n").map((x) => x.trim()).filter(Boolean));
      }} />}
      {field.help && <small>{field.help}</small>}</label>
  );
}

const F = (name: keyof Settings, label: string, type: Field["type"] = "text", help?: string): Field => ({ name, label, type, help });
const PROFILE: [string, Field[]][] = [
  ["Introduction", [F("name", "Name"), F("role", "Role"), F("headline", "Headline"), F("location", "Location"), F("about", "About", "long"), F("photo", "Photo", "file"), F("logo", "Logo, used in the header and browser tab", "file"), F("available", "Show availability", "bool"), F("availableText", "Availability text")]],
  ["Contact and links", [F("email", "Email"), F("phone", "Phone", "text", "Choose where it shows: the switch below for the website, and Resume for the PDF."), F("showPhone", "Show phone on the website", "bool"), F("linkedin", "LinkedIn address", "text", "Example: https://www.linkedin.com/in/your-name"), F("github", "GitHub address"), F("cloudProfile", "Google Cloud profile"), F("website", "Other website")]],
  ["Search results", [F("seoTitle", "Page title"), F("seoDescription", "Page description", "long")]],
];
const RESUME: [string, Field[]][] = [["Top of the resume", [F("resumeTitle", "Job title"), F("resumeSummary", "Summary", "long", "30 to 80 words works best."), F("resumePhone", "Show phone on the resume", "bool")]]];
const DESIGN: [string, Field[]][] = [["Video, 3D and motion", [F("showVideo", "Show the background video", "bool"), F("heroVideo", "Background video link", "text", "An MP4 address. It plays once and stops on its last frame."), F("heroPoster", "Still picture for visitors who turn motion off", "file"), F("show3d", "Show the 3D surface", "bool"), F("calmMotion", "Turn off animation", "bool")]]];

const Move = ({ n, last, move, name }: { n: number; last: number; move: (n: number, by: number) => void; name: string }) => (
  <span className="move"><button type="button" disabled={n === 0} aria-label={`Move ${name} up`} onClick={() => move(n, -1)}>Up</button>
    <button type="button" disabled={n === last} aria-label={`Move ${name} down`} onClick={() => move(n, 1)}>Down</button></span>
);

function SettingsForm({ title, groups, settings, save, sections, links, ...c }: { title: string; groups: [string, Field[]][]; settings: Settings; save: (s: Settings) => Promise<boolean>; sections?: "site" | "resume"; links?: ReactNode } & Common) {
  const [s, setS] = useState(settings);
  const set = (k: string, v: unknown) => { c.touch(); setS((o) => ({ ...o, [k]: v })); };
  const key = sections === "resume" ? "resumeSections" : "sections";
  const rows: { key: string; title: string; visible: boolean }[] = s[key];
  const move = (n: number, by: number) => { const a = [...rows]; [a[n], a[n + by]] = [a[n + by], a[n]]; set(key, a); };
  const change = (k: string, part: object) => set(key, rows.map((y) => (y.key === k ? { ...y, ...part } : y)));
  return (
    <form onSubmit={(e) => { e.preventDefault(); save(s); }}>
      <div className="bar"><h1>{title}</h1><span className="move">{links}<button className="button" disabled={c.busy}>Save changes</button></span></div>
      {sections && <>
        <fieldset><legend>{sections === "resume" ? "Resume sections" : "Sections"}</legend>
          {sections === "resume" && <p className="note">Set the order, heading and visibility of each section. Keep plain headings such as Experience and Skills, because resume scanners look for them.</p>}
          <ol className="rows">{rows.map((x, n) => (
          <li key={x.key}>
            <label className="check"><input type="checkbox" checked={x.visible} onChange={(e) => change(x.key, { visible: e.target.checked })} />Show</label>
            <input aria-label={`Title of ${x.key}`} value={x.title} required onChange={(e) => change(x.key, { title: e.target.value })} />
            <Move n={n} last={rows.length - 1} move={move} name={x.title} /></li>
        ))}</ol></fieldset>
        {sections === "site" && <fieldset><legend>Colours</legend><div className="fields">
          <label>Main colour<input type="color" value={s.accent} onChange={(e) => set("accent", e.target.value)} /></label>
          <label>Highlight colour<input type="color" value={s.highlight} onChange={(e) => set("highlight", e.target.value)} /></label></div></fieldset>}</>}
      {groups.map(([g, fields]) => (
        <fieldset key={g}><legend>{g}</legend><div className="fields">{fields.map((f) => (
          <Input key={f.name} field={f} value={s[f.name as keyof Settings] as Value} set={(v) => set(f.name, v)} upload={c.upload} notify={c.notify} />
        ))}</div></fieldset>
      ))}
    </form>
  );
}

const HEADINGS: Record<Collection, string> = { experience: "Internships", projects: "Projects", skills: "Skills", education: "Education", certifications: "Certificates", extras: "Achievements" };

function Items({ kind, items, save, remove, reorder, ...c }: { kind: Collection; items: Item[]; save: (i: Item) => Promise<boolean>; remove: (i: Item) => Promise<boolean>; reorder: (i: Item[]) => void } & Common) {
  const [edit, setEdit] = useState<Item>();
  const form = FORMS[kind];
  if (edit) return (
    <form onSubmit={async (e) => { e.preventDefault(); if (await save(edit)) setEdit(undefined); }}>
      <div className="bar"><h1>{edit.id ? "Edit" : "Add"} {form.one}</h1><span className="move"><button type="button" onClick={() => { c.clear(); setEdit(undefined); }}>Cancel</button><button className="button" disabled={c.busy}>Save changes</button></span></div>
      <div className="fields">
        <label className="check"><input type="checkbox" checked={edit.published} onChange={(e) => { c.touch(); setEdit({ ...edit, published: e.target.checked }); }} />Show on the website</label>
        {form.fields.map((f) => <Input key={f.name} field={f} value={edit.data[f.name]} upload={c.upload} notify={c.notify}
          set={(v) => { c.touch(); setEdit((o) => o && { ...o, data: { ...o.data, [f.name]: v } }); }} />)}
      </div></form>
  );
  const add = () => setEdit({ id: "", collection: kind, data: { onResume: true }, position: items.length ? Math.max(...items.map((i) => i.position)) + 1 : 0, published: true });
  return (
    <section><div className="bar"><h1>{HEADINGS[kind]}</h1><button className="button" onClick={add}>Add {form.one}</button></div>
      {items.length === 0 ? <p>Nothing here yet. The section stays hidden on the site until you add something.</p> :
        <ol className="rows">{items.map((i, n) => {
          const name = text(i, form.title) || "Untitled";
          const facts = [!i.published && "Hidden from the site", i.data.onResume === false && "Not on the resume", kind === "skills" && `${list(i, "skills").length} skills`, text(i, "period")];
          return <li key={i.id}><div className="grow"><strong>{name}</strong><small>{facts.filter(Boolean).join(", ")}</small></div>
            <Move n={n} last={items.length - 1} name={name} move={(a, by) => { const r = [...items]; [r[a], r[a + by]] = [r[a + by], r[a]]; reorder(r); }} />
            <span className="move"><button onClick={() => setEdit(i)}>Edit</button><button disabled={c.busy} onClick={() => save({ ...i, published: !i.published })}>{i.published ? "Hide" : "Show"}</button>
              <button className="danger" onClick={() => confirm(`Delete ${name}? This cannot be undone.`) && remove(i)}>Delete</button></span></li>;
        })}</ol>}</section>
  );
}

function Resume({ content }: { content: Content }) {
  const checks = checkResume(content);
  const [advert, setAdvert] = useState("");
  const m = useMemo(() => matchJob(content, advert), [content, advert]);
  return (
    <section><div className="bar"><h1>Resume check</h1><span className="move"><a href="/resume.pdf" target="_blank">View resume</a><a className="button" href="/resume.pdf?download">Download resume</a></span></div>
      <p className="total"><strong>{score(checks)}</strong> out of 100</p>
      <p>This checks the things resume scanners commonly look for. Each employer's scanner scores differently, so match the resume to each job below.</p>
      <ul className="rows checks">{checks.map((c) => <li key={c.label} className={c.pass ? "" : "todo"}><div className="grow"><strong>{c.label}</strong><small>{c.pass ? "Done" : c.fix}</small></div><span>{c.pass ? c.points : 0}/{c.points}</span></li>)}</ul>
      <h2>Match a job advert</h2><label>Paste the advert<textarea rows={7} value={advert} onChange={(e) => setAdvert(e.target.value)} /></label>
      {advert.trim() && <div className="match"><p><strong>Already on the resume:</strong> {m.found.join(", ") || "none yet"}</p><p><strong>Missing:</strong> {m.missing.join(", ") || "none"}</p><p>Add a missing word only if it is true for you.</p></div>}</section>
  );
}

function Messages({ rows, mark, remove }: { rows: Message[]; mark: (m: Message) => void; remove: (m: Message) => void }) {
  return (
    <section><div className="bar"><h1>Messages</h1></div>
      {rows.length === 0 ? <p>No messages yet. They arrive here from the contact form.</p> :
        <ul className="rows">{rows.map((m) => (
          <li key={m.id}><div className="grow"><strong>{m.name}{!m.read && " (new)"}</strong><small>{m.email}, {new Date(m.created_at).toLocaleString()}</small><p className="body">{m.message}</p></div>
            <span className="move"><a href={`mailto:${encodeURIComponent(m.email)}`}>Reply</a><button onClick={() => mark(m)}>{m.read ? "Mark unread" : "Mark read"}</button><button className="danger" onClick={() => remove(m)}>Delete</button></span></li>
        ))}</ul>}</section>
  );
}

function Backup({ content, busy, restore, notify }: { content: Content; busy: boolean; restore: (c: Content) => void; notify: (t: string) => void }) {
  const download = () => {
    const u = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = u; a.download = `portfolio-${now().slice(0, 10)}.json`; a.click();
    URL.revokeObjectURL(u);
  };
  const read = async (f?: File) => {
    if (!f) return;
    try {
      const c = JSON.parse(await f.text()) as Content;
      const ok = c?.settings?.name && Array.isArray(c.settings.sections) && Array.isArray(c.items) && c.items.every((i) => COLLECTIONS.includes(i.collection) && i.data && typeof i.data === "object");
      if (!ok) throw new Error();
      if (confirm("Replace everything on the site with this backup?")) restore(c);
    } catch { notify("That file is not a portfolio backup."); }
  };
  return (
    <section><div className="bar"><h1>Backup</h1></div><p>Download a copy of all content before big changes. Uploaded pictures stay in storage and are not inside the file.</p>
      <p><button className="button" onClick={download}>Download backup</button></p>
      <h2>Restore</h2><label>Choose a backup file<input type="file" accept="application/json" disabled={busy} onChange={(e) => { read(e.target.files?.[0]); e.target.value = ""; }} /></label></section>
  );
}

function Account({ db, email, act }: { db: SupabaseClient; email: string; act: Act }) {
  const [emails, setEmails] = useState<string[]>([]);
  const load = useCallback(async () => {
    const { data } = await db.from("admin_emails").select("email").order("email");
    setEmails((data ?? []).map((r) => r.email));
  }, [db]);
  useEffect(() => { load(); }, [load]);
  const remove = async (x: string) => {
    if (!confirm(`Remove admin access for ${x}?`)) return;
    await act("Removed", async () => fail((await db.from("admin_emails").delete().eq("email", x)).error), false);
    load();
  };
  return (
    <section><div className="bar"><h1>Account</h1></div><p>Signed in as {email}</p><h2>Password</h2><Password db={db} />
      <h2>Who can use this admin</h2>
      <ul className="rows">{emails.map((x) => <li key={x}><span className="grow">{x}</span>{x !== email.toLowerCase() && <button className="danger" onClick={() => remove(x)}>Remove</button>}</li>)}</ul>
      <form className="stack" onSubmit={async (e) => {
        e.preventDefault();
        const f = e.currentTarget, v = String(new FormData(f).get("email")).trim().toLowerCase();
        if (await act("Admin added", async () => fail((await db.from("admin_emails").insert({ email: v })).error), false)) { f.reset(); load(); }
      }}><label>Add an email<input name="email" type="email" required /></label><button className="button">Add admin</button></form></section>
  );
}
