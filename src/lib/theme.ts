import { useSyncExternalStore } from "react";

export type Theme = "system" | "light" | "dark";
export const THEMES: { value: Theme; label: string; icon: string }[] = [
  { value: "system", label: "System", icon: "contrast" },
  { value: "light", label: "Light", icon: "light_mode" },
  { value: "dark", label: "Dark", icon: "dark_mode" },
];

// index.html reads the same key before the first paint, so the page never flashes.
const KEY = "dealglovia-theme";
const device = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set<() => void>();

function read(): Theme {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === "light" || saved === "dark" ? saved : "system";
  } catch {
    return "system";
  }
}
let theme = read();

function apply() {
  document.documentElement.classList.toggle("dark", theme === "dark" || (theme === "system" && device.matches));
  listeners.forEach((listener) => listener());
}
apply();
device.addEventListener("change", apply);
window.addEventListener("storage", () => {
  theme = read();
  apply();
});

export function setTheme(next: Theme) {
  theme = next;
  try {
    if (next === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
  } catch {
    // Storage is blocked: the choice still works until the page is closed.
  }
  apply();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useTheme = () => useSyncExternalStore(subscribe, () => theme);
