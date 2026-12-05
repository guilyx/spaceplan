import { useMemo, useState } from 'react';
import { productById, type Product } from '../model/products';
import { store, useStore } from '../model/store';

const aed = (n: number) => `AED ${n.toLocaleString('en-AE', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

interface Line { p: Product; qty: number; items: string[]; ids: string[] }

export function ShopPanel() {
  const doc = useStore((s) => s.doc);
  const [copied, setCopied] = useState(false);
  const { buy, owned, unsourced, total, byRetailer } = useMemo(() => {
    const buy = new Map<string, Line>(), owned: { name: string; p?: Product; id: string }[] = [], unsourced: { name: string; id: string }[] = [];
    for (const it of doc.items) {
      if (it.hidden || it.fixed) continue;
      const prods = it.products || [];
      if (it.owned) { owned.push({ name: it.name, p: prods[0] ? productById(prods[0].id) : undefined, id: it.id }); continue; }
      if (!prods.length) { unsourced.push({ name: it.name, id: it.id }); continue; }
      for (const ip of prods) {
        const p = productById(ip.id); if (!p) continue;
        const l = buy.get(p.id) || { p, qty: 0, items: [], ids: [] };
        l.qty += ip.qty; l.items.push(it.name); l.ids.push(it.id); buy.set(p.id, l);
      }
    }
    const lines = [...buy.values()];
    const byRetailer = new Map<string, Line[]>();
    for (const l of lines) byRetailer.set(l.p.retailer, [...(byRetailer.get(l.p.retailer) || []), l]);
    return { buy: lines, owned, unsourced, byRetailer, total: lines.reduce((a, l) => a + l.p.price * l.qty, 0) };
  }, [doc]);

  const csv = () => ['Retailer,Product,Qty,Unit AED,Subtotal AED,Price checked,How checked,URL',
    ...buy.map((l) => [l.p.retailer, `"${l.p.title.replace(/"/g, '""')}"`, l.qty, l.p.price, (l.p.price * l.qty).toFixed(2), l.p.checked, l.p.check === 'page' ? 'retailer page' : 'Amazon listing', l.p.url].join(','))].join('\n');

  return (
    <div className="pane">
      <div className="total"><div><span className="sub" style={{ margin: 0 }}>To buy · {buy.reduce((a, l) => a + l.qty, 0)} pieces</span></div><b>{aed(total)}</b></div>
      {[...byRetailer].map(([r, ls]) => (
        <div key={r}>
          <div className="ret"><span>{r}</span><span>{aed(ls.reduce((a, l) => a + l.p.price * l.qty, 0))}</span></div>
          <table className="shop"><tbody>
            {ls.map((l) => (
              <tr key={l.p.id}>
                <td>
                  <a href={l.p.url} target="_blank" rel="noreferrer">{l.p.title}</a>
                  <small style={{ cursor: 'pointer' }} onClick={() => store.set({ selected: l.ids[0], panel: 'inspect' })}>For: {l.items.join(', ')}</small>
                  <span className={`badge ${l.p.check}`} title={l.p.check === 'page' ? 'Price read on the retailer page' : 'Price as listed on Amazon.ae; confirm before buying'}>
                    {l.p.check === 'page' ? 'Price checked' : 'Listing price'} {new Date(l.p.checked).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                  </span>
                  {l.p.stock === 'out' && <span className="badge out">Out of stock online</span>}
                  {l.p.note && <small>{l.p.note}</small>}
                </td>
                <td className="num">{l.qty} ×<br />{aed(l.p.price)}</td>
                <td className="num"><b>{aed(l.p.price * l.qty)}</b></td>
              </tr>
            ))}
          </tbody></table>
        </div>
      ))}
      {owned.length > 0 && <>
        <div className="ret"><span>Already yours (not in the total)</span></div>
        {owned.map((o) => <div key={o.id} className="layer" onClick={() => store.set({ selected: o.id, panel: 'inspect' })}><span className="nm">{o.name}</span>{o.p && <a className="k" href={o.p.url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>buy new: {aed(o.p.price)}</a>}</div>)}
      </>}
      {unsourced.length > 0 && <>
        <div className="ret"><span>No product linked yet</span></div>
        {unsourced.map((o) => <div key={o.id} className="layer" onClick={() => store.set({ selected: o.id, panel: 'inspect' })}><span className="nm">{o.name}</span><span className="k">link one in Item</span></div>)}
      </>}
      <div className="row" style={{ marginTop: 14 }}>
        <button className="ib" onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv()], { type: 'text/csv' })); a.download = `${doc.name || 'room'} shopping list.csv`; a.click(); }}>Download CSV</button>
        <button className="ib" onClick={async () => { try { await navigator.clipboard.writeText(csv()); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ } }}>{copied ? 'Copied' : 'Copy as CSV'}</button>
      </div>
      <p className="sub" style={{ marginTop: 12 }}>IKEA UAE prices were read on ikea.com/ae. Amazon.ae prices are as listed on Amazon and move often, so check the page before you buy. Prices include VAT.</p>
    </div>
  );
}
