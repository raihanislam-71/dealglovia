import { useState } from "react";
import { Dialog } from "../../components/ui";
import { useToast } from "../../context/Toast";
import { adminError, deleteProduct } from "../../lib/admin";
import type { Product } from "../../lib/types";
import { useAdmin } from "./Admin";

export function DeleteProduct({ product, onClose, onDeleted }: { product: Product; onClose: () => void; onDeleted?: () => void }) {
  const { refresh } = useAdmin();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    setBusy(true);
    try {
      const { imageCleaned } = await deleteProduct(product);
      toast(imageCleaned ? "Product deleted" : "Product deleted, but some pictures are still in Cloudinary", imageCleaned ? "success" : "error");
      onClose();
      onDeleted?.();
      await refresh();
    } catch (error) {
      toast(adminError(error), "error");
      setBusy(false);
    }
  };
  return (
    <Dialog title="Delete this product?" onClose={onClose}>
      <p className="text-body-md text-light-on-surface-variant"><strong className="text-light-on-surface">{product.title}</strong> will be removed from the website, with its offers and pictures. This cannot be undone.</p>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
        <button type="button" disabled={busy} className="btn-primary !bg-error hover:!bg-red-700" onClick={remove}>{busy ? "Deleting…" : "Delete"}</button>
      </div>
    </Dialog>
  );
}
