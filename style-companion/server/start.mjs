import { homedir } from 'node:os';
import { join } from 'node:path';
import { mkdir, readFile, writeFile, chmod } from 'node:fs/promises';
import { hashPasscode, goodHash } from './auth.mjs';
import { service, token } from './service.mjs';
import { firestore, localStore } from './storage.mjs';
import { web } from './http.mjs';

const env = process.env;
const port = Number(env.PORT ?? 7476);
const secure = Boolean(env.FIRESTORE_DB);
let store, adminHash, sampleHash, secret;
// 不填就认访客当前打开的网址。只有要限定唯一网址时才填。
const origin = env.PUBLIC_ORIGIN && new URL(env.PUBLIC_ORIGIN).origin;
async function localHash(path, pass) {
  try {
    const value = (await readFile(path, 'utf8')).trim();
    if (!goodHash(value)) throw new Error('本地口令摘要文件格式无效。');
    return value;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const value = await hashPasscode(pass);
    try { await writeFile(path, value + '\n', { mode: 0o600, flag: 'wx' }); }
    catch (race) { if (race.code !== 'EEXIST') throw race; return (await readFile(path, 'utf8')).trim(); }
    await chmod(path, 0o600);
    return value;
  }
}
if (secure) {
  secret = env.SESSION_SECRET;
  adminHash = env.ADMIN_HASH;
  const hashes = { s1: env.S1_HASH, s2: env.S2_HASH, s3: env.S3_HASH };
  const given = Object.values(hashes).filter(Boolean);
  if ((origin && !origin.startsWith('https://')) || !goodHash(adminHash) || !secret || secret.length < 32
    || (given.length && !Object.values(hashes).every(goodHash))) {
    throw new Error('配置不全：需要管理员口令摘要、三位示例搭配师的口令摘要和独立会话密钥。请用 prepare.mjs 生成。');
  }
  // 三个都不给，就不放示例搭配师和示例单。
  if (given.length) sampleHash = hashes;
  store = await firestore(env.FIRESTORE_DB);
} else {
  if (env.NODE_ENV === 'production' || env.K_SERVICE) throw new Error('生产环境缺少 FIRESTORE_DB。');
  const dir = env.DABIAN_DIR || join(homedir(), '.dabian-local');
  await mkdir(dir, { recursive: true, mode: 0o700 });
  store = localStore(join(dir, 'orders.json'));
  const secretFile = join(dir, 'session.secret');
  try {
    secret = (await readFile(secretFile, 'utf8')).trim();
    if (!/^[a-f0-9]{64}$/.test(secret)) throw new Error('本机会话密钥文件格式无效。');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    secret = token();
    await writeFile(secretFile, secret + '\n', { mode: 0o600, flag: 'wx' }).catch(async race => {
      if (race.code !== 'EEXIST') throw race;
      secret = (await readFile(secretFile, 'utf8')).trim();
    });
  }
  await chmod(secretFile, 0o600);
  adminHash = await localHash(join(dir, 'admin.hash'), 'local-owner-476');
  sampleHash = await localHash(join(dir, 'sample.hash'), 'local-style-476');
}

const run = service({ store, secure, adminHash, secret, sampleHash, payment: env.DEMO_PAYMENT !== '0', demo: env.DEMO_JUMP !== '0' });
if (!secure) await run('tick');
const server = web(run, { origin, proxy: secure });
server.listen(port, secure ? '0.0.0.0' : '127.0.0.1', () => {
  if (!secure) {
    console.log('搭伴本机示例 http://127.0.0.1:' + server.address().port + '/');
    console.log('管理员 local-owner-476 · 示例搭配师 s1 / s2 / s3 共用 local-style-476');
  }
});
// 云端先开门再读数据库。一时连不上，网页会说明打不开，日志里有错误代码；权限补好后不用重新部署。
if (secure) run('tick').catch(error => console.error('数据库连不上', error.code ?? error.name));
setInterval(() => run('tick').catch(() => console.error('清理未完成，下次重试。')), 60000).unref();
