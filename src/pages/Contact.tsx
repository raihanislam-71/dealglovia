import { useState, type FormEvent } from "react";
import { SITE } from "../components/ui";
import { useToast } from "../context/Toast";
import { NOT_CONNECTED, supabase } from "../lib/supabase";
import { InfoPage } from "./Info";

const TOPICS = ["General question", "Wrong price or link", "Wishlist or account", "Retailer partnership"];
const EMPTY = { name: "", email: "", topic: TOPICS[0], message: "" };

export function Contact() {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const bind = (key: keyof typeof EMPTY) => ({ value: form[key], onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }) });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return toast(NOT_CONNECTED, "error");
    setBusy(true);
    const { error } = await supabase.from("contact_messages").insert(form);
    setBusy(false);
    if (error) return toast("Your message could not be sent. Please check the form and try again.", "error");
    setForm(EMPTY);
    setSent(true);
  };
  return (
    <InfoPage eyebrow="Help & Support" title={`Contact ${SITE}`}>
      <p>Questions about {SITE}, your wishlist or a retailer link? Send us a message. For an order you already placed, please contact the store where you bought it.</p>
      {sent ? (
        <div role="status" className="rounded-lg bg-light-primary-container p-4 text-light-on-primary-container flex flex-wrap items-center justify-between gap-3">
          Thanks — your message was sent.
          <button type="button" className="btn-outline" onClick={() => setSent(false)}>Send another</button>
        </div>
      ) : (
        <form onSubmit={submit} className="grid sm:grid-cols-2 gap-4 font-label text-label-md text-light-on-surface">
          <label className="flex flex-col gap-1.5">Name<input required maxLength={120} autoComplete="name" className="field font-body" {...bind("name")} /></label>
          <label className="flex flex-col gap-1.5">Email<input required type="email" maxLength={254} autoComplete="email" className="field font-body" {...bind("email")} /></label>
          <label className="flex flex-col gap-1.5 sm:col-span-2">Topic<select className="field font-body" {...bind("topic")}>{TOPICS.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label className="flex flex-col gap-1.5 sm:col-span-2">Message<textarea required minLength={5} maxLength={4000} rows={5} className="field font-body" {...bind("message")} /></label>
          <button type="submit" disabled={busy} className="btn-primary sm:col-span-2 sm:justify-self-end">{busy ? "Sending…" : "Send message"}</button>
        </form>
      )}
    </InfoPage>
  );
}
