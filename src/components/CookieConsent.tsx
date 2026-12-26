import { useEffect, useState } from "react";
import { Dialog } from "./ui";

const KEY = "dealglovia-cookies";
const OPEN = "open-cookie-preferences";
export const openCookiePreferences = () => window.dispatchEvent(new Event(OPEN));

/** Read this before adding any analytics script: load it only when it returns true. */
export function analyticsAllowed(): boolean {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}").analytics === true;
  } catch {
    return false;
  }
}

function Row({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 p-3.5 rounded-lg bg-light-surface border border-light-outline-variant">
      <div>
        <div className="font-label text-label-lg">{title}</div>
        <div className="text-body-md text-light-on-surface-variant">{text}</div>
      </div>
      {children}
    </div>
  );
}

export function CookieConsent() {
  const [decided, setDecided] = useState(() => localStorage.getItem(KEY) !== null);
  const [editing, setEditing] = useState(false);
  const [analytics, setAnalytics] = useState(analyticsAllowed);
  useEffect(() => {
    const open = () => setEditing(true);
    window.addEventListener(OPEN, open);
    return () => window.removeEventListener(OPEN, open);
  }, []);

  const save = (allow: boolean) => {
    localStorage.setItem(KEY, JSON.stringify({ analytics: allow }));
    setAnalytics(allow);
    setDecided(true);
    setEditing(false);
  };

  return (
    <>
      {!decided && !editing && (
        <section aria-label="Cookie notice" className="fixed bottom-0 inset-x-0 z-40 bg-light-surface-bright border-t border-light-outline-variant shadow-[0_-8px_24px_rgba(15,27,45,0.08)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-body-md text-light-on-surface-variant flex-1 min-w-[240px]">We use essential storage for sign-in and your preferences. Stores you visit may set their own cookies.</p>
            <div className="flex gap-2">
              <button type="button" className="btn-outline" onClick={() => setEditing(true)}>Preferences</button>
              <button type="button" className="btn-outline" onClick={() => save(false)}>Essential only</button>
              <button type="button" className="btn-primary !px-4 !py-2" onClick={() => save(true)}>Accept</button>
            </div>
          </div>
        </section>
      )}
      {editing && (
        <Dialog title="Cookie preferences" onClose={() => setEditing(false)}>
          <Row title="Essential" text="Required for sign-in, wishlist and site preferences">
            <span className="font-label text-label-md text-success whitespace-nowrap">Always on</span>
          </Row>
          <Row title="Analytics" text="Would help us improve search. Not in use today.">
            <input type="checkbox" aria-label="Allow analytics" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} className="w-5 h-5 rounded text-teal-green focus:ring-teal-green" />
          </Row>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-outline" onClick={() => save(analytics)}>Save preferences</button>
            <button type="button" className="btn-primary" onClick={() => save(true)}>Accept all</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
