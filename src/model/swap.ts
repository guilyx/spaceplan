import { rotV } from './geom';
import { productById } from './products';
import type { Item } from './types';

/** The product on this item that can be swapped (the first one that has a slot). */
export function slottedProduct(it: Item) {
  for (const ip of it.products || []) { const p = productById(ip.id); if (p?.slot) return p; }
  return undefined;
}

/**
 * Swap the item's slotted product for another in the same slot: take its real size and look,
 * keep the back edge where it was (so wall-backed things stay on the wall).
 */
export function swapProduct(it: Item, productId: string): Partial<Item> {
  const next = productById(productId), cur = slottedProduct(it);
  if (!next) return {};
  const products = (it.products || []).map((ip) => (cur && ip.id === cur.id ? { ...ip, id: next.id } : ip));
  if (!cur) products.unshift({ id: next.id, qty: 1 });
  const dims = next.dims || { w: it.w, d: it.d, h: it.h };
  const shift = rotV({ x: 0, z: (dims.d - it.d) / 2 }, it.rot);
  return {
    products,
    w: dims.w, d: dims.d, h: dims.h,
    x: +(it.x + shift.x).toFixed(3), z: +(it.z + shift.z).toFixed(3),
    color: next.look?.color ?? it.color,
    props: { ...(it.props || {}), look: next.look, model: next.model ?? (it.props?.model?.startsWith('idb:') ? it.props.model : undefined) },
  };
}
