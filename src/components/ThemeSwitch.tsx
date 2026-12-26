import { setTheme, THEMES, useTheme } from "../lib/theme";
import { Icon } from "./Icon";

/** Three buttons: follow the device, light, dark. */
export function ThemeSwitch() {
  const theme = useTheme();
  return (
    <div role="group" aria-label="Theme" className="grid grid-cols-3 gap-1 p-1 rounded-DEFAULT bg-light-surface border border-light-outline-variant">
      {THEMES.map(({ value, label, icon }) => (
        <button key={value} type="button" aria-pressed={theme === value} onClick={() => setTheme(value)} className={`flex items-center justify-center gap-1 px-2 py-1.5 rounded-sm font-label text-label-sm transition-colors ${theme === value ? "bg-light-primary-container text-light-on-primary-container" : "text-light-on-surface-variant hover:text-light-on-surface"}`}>
          <Icon name={icon} className="text-[16px]" />{label}
        </button>
      ))}
    </div>
  );
}

/** One header button that steps through the same three choices. */
export function ThemeButton({ className, labelClassName }: { className: string; labelClassName: string }) {
  const theme = useTheme();
  const index = THEMES.findIndex((t) => t.value === theme);
  const next = THEMES[(index + 1) % THEMES.length];
  return (
    <button type="button" className={className} onClick={() => setTheme(next.value)} aria-label={`Theme: ${THEMES[index].label}. Change to ${next.label}`}>
      <Icon name={THEMES[index].icon} className="text-[22px]" />
      <span className={labelClassName}>{THEMES[index].label}</span>
    </button>
  );
}
