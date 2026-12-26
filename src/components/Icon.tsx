/** Icons downloaded by the font link in index.html. Keep both lists the same (a test checks it). */
export const ICONS = [
  "add", "add_circle", "admin_panel_settings", "air_purifier", "arrow_back", "arrow_forward", "calculate",
  "category", "check_circle", "chevron_right", "close", "contrast", "dark_mode", "dashboard", "delete", "edit", "error", "expand_more",
  "favorite", "gpp_bad", "headphones", "image", "inventory_2", "laptop_mac", "light_mode", "local_shipping", "menu",
  "more_horiz", "open_in_new", "person", "photo_camera", "refresh", "schedule", "search", "search_off",
  "smartphone", "speaker", "sports_esports", "stadia_controller", "star", "steps", "sync", "travel_explore",
  "tune", "tv", "upload", "verified", "verified_user", "watch", "wifi_off",
] as const;

export function Icon({ name, className = "", fill = false }: { name: string; className?: string; fill?: boolean }) {
  return (
    <span
      className={`material-symbols-outlined shrink-0 ${className}`}
      style={fill ? { fontVariationSettings: "'FILL' 1" } : undefined}
      aria-hidden="true"
    >
      {(ICONS as readonly string[]).includes(name) ? name : "category"}
    </span>
  );
}
