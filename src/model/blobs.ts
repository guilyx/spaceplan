// Tiny IndexedDB store for files the user uploads (3D models). They stay in this browser.
const DB = 'spaceplan', STORE = 'blobs';

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

export async function putBlob(key: string, data: ArrayBuffer) {
  const db = await open();
  await new Promise<void>((res, rej) => { const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(data, key); t.oncomplete = () => res(); t.onerror = () => rej(t.error); });
}

export async function getBlob(key: string): Promise<ArrayBuffer | undefined> {
  const db = await open();
  return new Promise((res, rej) => { const r = db.transaction(STORE).objectStore(STORE).get(key); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
