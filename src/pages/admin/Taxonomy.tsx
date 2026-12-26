import { useEffect, useState, type FormEvent } from "react";
import { Icon } from "../../components/Icon";
import { Dialog } from "../../components/ui";
import { useToast } from "../../context/Toast";
import { addBrand, addCategory, adminError, deleteItem, renameItem } from "../../lib/admin";
import { useAdmin } from "./Admin";

type Item = { id: string; name: string };

function Column({ title, noun, items, table, onAdd, note, selected, onSelect }: {
  title: string; noun: string; items: Item[]; table: "categories" | "brands"; note?: string;
  onAdd: ((name: string) => Promise<string>) | null; selected?: string; onSelect?: (id: string) => void;
}) {
  const { refresh } = useAdmin();
  const toast = useToast();
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<Item | null>(null);
  const [deleting, setDeleting] = useState<Item | null>(null);
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState("");
  // New items go to the end of a scrolling list: bring them into view.
  useEffect(() => void document.getElementById(`item-${added}`)?.scrollIntoView({ block: "nearest" }), [added]);

  const run = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await action();
      await refresh();
      toast(done);
      return true;
    } catch (error) {
      toast(adminError(error), "error");
      return false;
    } finally {
      setBusy(false);
    }
  };
  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!onAdd || !name.trim()) return;
    let id = "";
    if (!(await run(async () => { id = await onAdd(name); }, `${name.trim()} added`))) return;
    setName("");
    setAdded(id);
    onSelect?.(id);
  };
  const rename = async (e: FormEvent) => {
    e.preventDefault();
    if (editing?.name.trim() && (await run(() => renameItem(table, editing.id, editing.name), "Name changed"))) setEditing(null);
  };

  return (
    <section className="card p-4 flex flex-col gap-3">
      <h2 className="font-headline text-title-md">{title}</h2>
      <form onSubmit={add} className="flex gap-2">
        <input aria-label={`New ${noun} name`} maxLength={60} placeholder={`Add ${noun}…`} disabled={!onAdd} value={name} onChange={(e) => setName(e.target.value)} className="field !px-3 !py-2 min-w-0" />
        <button type="submit" disabled={busy || !onAdd || !name.trim()} className="btn-primary !px-4 !py-2">Add</button>
      </form>
      {note && <p className="font-label text-label-sm text-light-on-surface-variant">{note}</p>}
      <ul className="divide-y divide-light-outline-variant text-body-md max-h-[60vh] overflow-y-auto">
        {items.map((item) => (
          <li key={item.id} id={`item-${item.id}`} className={`py-1.5 flex items-center justify-between gap-1 ${added === item.id ? "bg-light-primary-container rounded-sm" : ""}`}>
            {editing?.id === item.id ? (
              <form onSubmit={rename} className="flex gap-2 w-full py-1">
                <input autoFocus aria-label={`New name for ${item.name}`} maxLength={60} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} onKeyDown={(e) => e.key === "Escape" && setEditing(null)} className="field !px-2 !py-1 min-w-0" />
                <button type="submit" disabled={busy} className="btn-primary !px-3 !py-1">Save</button>
              </form>
            ) : (
              <>
                {onSelect ? <button type="button" aria-pressed={selected === item.id} onClick={() => onSelect(item.id)} className={`flex-1 text-left px-2 py-1.5 rounded-sm ${selected === item.id ? "bg-purple-50 text-purple-800 font-medium" : "hover:bg-light-surface"}`}>{item.name}</button> : <span className="flex-1 px-2">{item.name}</span>}
                <button type="button" aria-label={`Rename ${item.name}`} onClick={() => setEditing(item)} className="p-1.5 flex rounded-sm text-light-on-surface-variant hover:bg-light-surface"><Icon name="edit" className="text-[18px]" /></button>
                <button type="button" aria-label={`Delete ${item.name}`} onClick={() => setDeleting(item)} className="p-1.5 flex rounded-sm text-light-on-surface-variant hover:text-error hover:bg-red-50"><Icon name="delete" className="text-[18px]" /></button>
              </>
            )}
          </li>
        ))}
        {items.length === 0 && <li className="py-3 text-light-on-surface-variant">Nothing here yet.</li>}
      </ul>
      {deleting && (
        <Dialog title={`Delete "${deleting.name}"?`} onClose={() => setDeleting(null)}>
          <p className="text-body-md text-light-on-surface-variant">
            {noun === "subcategory" ? "Products keep their category but lose this subcategory." : `A ${noun} can be deleted only when no product uses it.`}
            {noun === "category" && " Its subcategories are deleted too."}
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-outline" onClick={() => setDeleting(null)}>Cancel</button>
            <button type="button" disabled={busy} className="btn-primary !bg-error hover:!bg-red-700" onClick={async () => { await run(() => deleteItem(table, deleting.id), `${deleting.name} deleted`); setDeleting(null); }}>Delete</button>
          </div>
        </Dialog>
      )}
    </section>
  );
}

export function Taxonomy() {
  const { data } = useAdmin();
  const top = data.categories.filter((c) => !c.parent_id);
  const [chosen, setChosen] = useState("");
  const parent = top.find((c) => c.id === chosen) ?? top[0];
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-headline text-headline-md">Categories & brands</h1>
        <p className="text-body-md text-light-on-surface-variant">Used by header dropdowns and filters. New categories show on the website right away.</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        <Column title="Categories" noun="category" table="categories" items={top} onAdd={(name) => addCategory(name, data.categories)} selected={parent?.id} onSelect={setChosen} note="Tap a category to see its subcategories." />
        <Column title={parent ? `Subcategories of ${parent.name}` : "Subcategories"} noun="subcategory" table="categories" items={parent ? data.categories.filter((c) => c.parent_id === parent.id) : []} onAdd={parent ? (name) => addCategory(name, data.categories, parent) : null} />
        <Column title="Brands" noun="brand" table="brands" items={data.brands} onAdd={(name) => addBrand(name, data.brands)} />
      </div>
    </div>
  );
}
