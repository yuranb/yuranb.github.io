import { readFile, rename, writeFile } from 'node:fs/promises';

export class Refusal extends Error {
  constructor(message, status = 400, field, changed) {
    super(message);
    Object.assign(this, { status, field, changed });
  }
}
export function requireThat(ok, message = '没有操作权限。', status = 403, field) {
  if (!ok) throw new Refusal(message, status, field);
}

// A single local writer. Never acknowledge a failed disk write or reset unreadable data.
export function localStore(path) {
  let memory;
  return {
    async load() {
      if (!path) return memory;
      try { return JSON.parse(await readFile(path, 'utf8')); }
      catch (e) { if (e.code !== 'ENOENT') throw e; }
    },
    async save(previous, next) {
      if (!path) { memory = next; return; }
      await writeFile(path + '.new', JSON.stringify(next), { mode: 0o600, flush: true });
      await rename(path + '.new', path);
    },
  };
}

// Conservative sliding 24h caps per running instance, including failed attempts.
// Count empty pages too. No database calls for a normal state refresh.
export function meter(now = Date.now, limits = { reads: 15000, writes: 6000 }) {
  const count = { reads: 0, writes: 0 };
  const history = { reads: [], writes: [] };
  function reserve(kind, n) {
    const queue = history[kind], time = now();
    while (queue.length && queue[0] <= time - 86400000) queue.shift();
    requireThat(queue.length + n <= limits[kind], '今日访问较多，请稍后再试。', 429);
    for (let i = 0; i < n; i++) queue.push(time);
    count[kind] += n;
  }
  return { count, reserve };
}

// Firestore 不收 undefined。
const plain = row => JSON.parse(JSON.stringify(row));
const groups = ['people', 'orders', 'invites'];
export function cloudStore(db, usage = meter()) {
  const root = db.collection('apps').doc('dabian');
  const readRoot = async tx => {
    usage.reserve('reads', 1);
    return (await (tx ? tx.get(root) : root.get())).data();
  };
  return {
    count: usage.count,
    async load() {
      const data = await readRoot();
      if (!data) return;
      for (const group of groups) {
        const list = data[group] = [];
        let last;
        do {
          // Default ordering is document ID, including when several orders share a timestamp.
          const query = root.collection(group);
          const page = (last ? query.startAfter(last) : query).limit(200);
          usage.reserve('reads', 200);
          const { docs } = await page.get();
          list.push(...docs.map(d => d.data()));
          last = docs.length === 200 && docs.at(-1);
        } while (last);
      }
      requireThat((await readRoot())?.version === data.version, '数据有更新，请重试。', 409);
      return data;
    },
    async save(previous, next) {
      const changes = [];
      for (const group of groups) {
        const old = new Map((previous?.[group] ?? []).map(row => [row.id, row]));
        for (const row of next[group]) {
          if (row !== old.get(row.id)) changes.push([root.collection(group).doc(row.id), row]);
          old.delete(row.id);
        }
        for (const id of old.keys()) changes.push([root.collection(group).doc(id)]);
      }
      await db.runTransaction(async tx => {
        requireThat((await readRoot(tx))?.version === previous?.version, '数据有更新，请重试。', 409);
        usage.reserve('writes', changes.length + 1);
        tx.set(root, { version: next.version, config: next.config });
        for (const [ref, row] of changes) row ? tx.set(ref, plain(row)) : tx.delete(ref);
      }, { maxAttempts: 3 });
    },
  };
}

export async function firestore(database) {
  const { initializeApp } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  return cloudStore(getFirestore(initializeApp(), database));
}
