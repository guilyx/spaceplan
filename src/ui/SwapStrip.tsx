import { useEffect, useRef } from 'react';
import { slotOptions, type Product } from '../model/products';
import { store, useStore } from '../model/store';
import { slottedProduct, swapProduct } from '../model/swap';

const short = (p: Product) => p.title.split(',')[0].replace(/ gaming /i, ' ');

/** Swipe through products that fit the selected item's slot; picking one swaps it in place (also in photo-real). */
export function SwapStrip({ compact = false }: { compact?: boolean }) {
  const it = useStore((s) => s.doc.items.find((i) => i.id === s.selected));
  const cur = it ? slottedProduct(it) : undefined;
  const opts = slotOptions(cur?.slot);
  const row = useRef<HTMLDivElement>(null);
  const idx = opts.findIndex((o) => o.id === cur?.id);

  const pick = (p: Product) => { if (it && p.id !== cur?.id) store.updateItem(it.id, swapProduct(it, p.id)); };
  const step = (dir: number) => { if (opts.length) pick(opts[(idx + dir + opts.length) % opts.length]); };

  useEffect(() => { row.current?.querySelector('.on')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }, [cur?.id]);
  useEffect(() => {
    if (compact) return;
    const k = (e: KeyboardEvent) => {
      const t = (e.target as HTMLElement).tagName; if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') return;
      if (e.key === 'ArrowRight') { e.preventDefault(); step(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });

  if (!it || opts.length < 2) return null;
  return (
    <div className={`swap ${compact ? 'compact' : ''}`}>
      {!compact && <div className="swap-h">{opts.length} options for {it.name} · swipe or use ← →</div>}
      <div className="swap-row">
        <button className="ib swap-nav" aria-label="Previous option" onClick={() => step(-1)}>‹</button>
        <div className="swap-cards" ref={row}>
          {opts.map((p) => (
            <button key={p.id} className={`swap-card ${p.id === cur?.id ? 'on' : ''}`} onClick={() => pick(p)}>
              <i style={{ background: `linear-gradient(135deg, ${p.look?.color || '#888'} 60%, ${p.look?.accent || p.look?.color || '#888'} 60%)` }} />
              <b>{short(p)}</b>
              <span>AED {p.price.toLocaleString()}{p.dims ? ` · ${Math.round(p.dims.w * 100)}×${Math.round(p.dims.d * 100)}` : ''}</span>
              {p.stock === 'out' && <em>out of stock online</em>}
            </button>
          ))}
        </div>
        <button className="ib swap-nav" aria-label="Next option" onClick={() => step(1)}>›</button>
      </div>
    </div>
  );
}
