"use client";
import dynamic from "next/dynamic";
import { Component, useEffect, useState, type FormEvent, type PointerEvent, type ReactNode } from "react";
import { browserClient } from "@/lib/supabase";

const Landscape = dynamic(() => import("./Landscape"), { ssr: false });

/** If a device cannot draw 3D, the page simply goes without it. */
class Safe extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? null : this.props.children; }
}

export const Surface = (p: { accent: string; highlight: string; calm: boolean }) => <Safe><Landscape {...p} /></Safe>;

/** Plays once and rests on its last frame. Skipped for reduced motion and data saver, which keep the still picture. */
export function HeroVideo({ src, poster, calm }: { src: string; poster: string; calm: boolean }) {
  const [play, setPlay] = useState(false);
  useEffect(() => {
    const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    setPlay(!calm && !saver && !matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, [calm]);
  return (
    <div className="hero-video" aria-hidden="true">
      {play ? <video src={src} autoPlay muted playsInline preload="auto" disablePictureInPicture tabIndex={-1} /> : poster && <img src={poster} alt="" />}
    </div>
  );
}

/** One row of links on wide screens, a Menu button with a panel on small ones. Marks the section being read. */
export function Menu({ links }: { links: { key: string; title: string }[] }) {
  const [open, setOpen] = useState(false);
  const [here, setHere] = useState("");
  const keys = links.map((l) => l.key).join(" ");
  useEffect(() => {
    const all = keys.split(" ");
    const read = () => {
      const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
      const passed = all.filter((k) => (document.getElementById(k)?.getBoundingClientRect().top ?? Infinity) < innerHeight * 0.3);
      setHere((atEnd && scrollY > 0 ? all.at(-1) : passed.at(-1)) ?? "");
    };
    read();
    addEventListener("scroll", read, { passive: true });
    addEventListener("resize", read);
    return () => { removeEventListener("scroll", read); removeEventListener("resize", read); };
  }, [keys]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const away = (e: globalThis.PointerEvent) => { if (!(e.target as Element).closest(".top")) setOpen(false); };
    addEventListener("keydown", key); addEventListener("pointerdown", away);
    return () => { removeEventListener("keydown", key); removeEventListener("pointerdown", away); };
  }, [open]);
  return <>
    <button className="menu-button" aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen(!open)}><i aria-hidden="true" />{open ? "Close" : "Menu"}</button>
    <nav id="site-menu" aria-label="Sections" className={open ? "open" : ""}>{links.map((l) => <a key={l.key} href={`#${l.key}`} aria-current={here === l.key ? "true" : undefined} onClick={() => setOpen(false)}>{l.title}</a>)}</nav>
  </>;
}

export function Tilt({ children, className = "", calm }: { children: ReactNode; className?: string; calm: boolean }) {
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (calm || e.pointerType === "touch" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 12}deg`);
    e.currentTarget.style.setProperty("--rx", `${(0.5 - (e.clientY - r.top) / r.height) * 10}deg`);
  };
  const leave = (e: PointerEvent<HTMLDivElement>) => { e.currentTarget.style.removeProperty("--rx"); e.currentTarget.style.removeProperty("--ry"); };
  return <div className={`tilt ${className}`} onPointerMove={move} onPointerLeave={leave}><div className="tilt-inner">{children}</div></div>;
}

export function ContactForm({ email }: { email: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const send = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    if (f.get("company")) return setState("sent");
    const row = { name: String(f.get("name")).trim(), email: String(f.get("email")).trim(), message: String(f.get("message")).trim() };
    const db = browserClient();
    if (!db) return setState("error");
    setState("sending");
    const { error } = await db.from("messages").insert(row);
    if (error) return setState("error");
    form.reset(); setState("sent");
  };
  return (
    <form className="contact-form" onSubmit={send}>
      <label>Your name<input name="name" required maxLength={120} autoComplete="name" /></label>
      <label>Your email<input name="email" type="email" required maxLength={200} autoComplete="email" /></label>
      <label className="wide">Message<textarea name="message" required minLength={5} maxLength={4000} rows={4} /></label>
      <input className="trap" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <button className="button" disabled={state === "sending"}>{state === "sending" ? "Sending" : "Send message"}</button>
      <p role="status">{state === "sent" && "Message sent. Thank you."}{state === "error" && <>The message could not be sent. Please email <a href={`mailto:${email}`}>{email}</a>.</>}</p>
    </form>
  );
}
