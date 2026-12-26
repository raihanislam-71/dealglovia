import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Icon } from "./Icon";

export const SITE = "DealGlovia";
export const DISCLOSURE =
  "Prices checked recently and may change. We may earn a commission when you buy through links on this site — at no extra cost to you.";

export function Logo({ small = false, light = false, tagline = false }: { small?: boolean; light?: boolean; tagline?: boolean }) {
  return (
    <span className="flex items-center gap-2.5 text-left">
      <span className={`${small ? "w-8 h-8" : "w-9 h-9"} rounded-DEFAULT ${light ? "bg-teal-green text-white" : "bg-light-primary text-light-on-primary"} flex items-center justify-center shrink-0`}>
        <Icon name="travel_explore" className={small ? "text-[18px]" : "text-[20px]"} />
      </span>
      <span className="flex flex-col">
        <span className={`font-headline text-title-lg !leading-none ${light ? "text-white" : "text-light-on-surface"}`}>{SITE}</span>
        {tagline && <span className="font-label text-label-sm text-light-on-surface-variant mt-0.5">Compare total price</span>}
      </span>
    </span>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-20 font-label text-label-lg text-light-on-surface-variant">
      <span className="w-5 h-5 rounded-full border-2 border-light-primary border-t-transparent animate-spin" />
      {label}
    </div>
  );
}

/** Sets the browser tab title and the description search engines show. */
export function PageMeta({ title, description }: { title: string; description?: string }) {
  useEffect(() => {
    document.title = title === SITE ? `${SITE} — Compare total prices across online stores` : `${title} | ${SITE}`;
    const tag = document.querySelector('meta[name="description"]');
    const previous = tag?.getAttribute("content") ?? "";
    if (description) tag?.setAttribute("content", description.slice(0, 160));
    return () => tag?.setAttribute("content", previous);
  }, [title, description]);
  return null;
}

export function BackHome() {
  return (
    <Link to="/" className="btn-outline shrink-0">
      <Icon name="arrow_back" className="text-[18px]" />
      <span className="hidden sm:inline">Back to Home</span>
      <span className="sm:hidden">Home</span>
    </Link>
  );
}

export function Empty({ icon, title, children }: { icon?: string; title: string; children?: ReactNode }) {
  return (
    <div className="card p-10 text-center flex flex-col items-center gap-3">
      {icon && <Icon name={icon} className="text-[40px] text-light-outline" />}
      <p className="font-headline text-title-lg">{title}</p>
      {children}
    </div>
  );
}

/** Native dialog: Escape, focus trap and backdrop come from the browser. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
      className="w-[calc(100%-2rem)] max-w-lg p-0 rounded-xl border border-light-outline-variant bg-light-surface-bright text-light-on-surface shadow-[0_24px_60px_rgba(15,27,45,0.25)] backdrop:bg-ink-navy/45"
    >
      <div className="p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-headline text-headline-md">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-DEFAULT text-light-on-surface-variant hover:bg-light-surface-container-low flex">
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="w-[18px] h-[18px]" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6C44.4 38 47 31.8 47 24.6z" />
      <path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-8-6.2a24 24 0 0 0 0 21.6l8-6.2z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.2C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}
