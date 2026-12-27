// 上线前在店主自己的电脑上跑一次：node style-companion/server/prepare.mjs
// 云端只拿到口令摘要和会话密钥，明文口令留在这台电脑。屏幕上只显示文件名。
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { randomBytes, randomInt } from 'node:crypto';
import { join } from 'node:path';
import { hashPasscode } from './auth.mjs';

const args = process.argv.slice(2), change = args.includes('--new-passcode');
const [database = 'sample-clay-studio-db', dir = '.deploy'] = args.filter(arg => !arg.startsWith('--'));
if (!/^(\(default\)|[a-z][a-z0-9-]{3,62})$/.test(database)) {
  console.error('用法：node prepare.mjs [数据库名] [存放文件夹]\n全部换新口令：加 --new-passcode');
  process.exit(1);
}
const env = join(dir, 'dabian.env'), codes = join(dir, 'dabian.passcode.txt'), only = join(dir, 'dabian.new-passcode.env');
const exists = await access(env).then(() => true, () => false);
if (exists && !change) {
  console.log(env + ' 已经有了，没有改动。要换口令就加 --new-passcode。');
  process.exit(0);
}
if (!exists && change) {
  console.error('还没有 ' + env + '，先不带参数跑一次。');
  process.exit(1);
}
const letters = 'abcdefghjkmnpqrstuvwxyz23456789';
const passcode = () => Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => letters[randomInt(letters.length)]).join('')).join('-');
const people = [['admin', '管理员', 'ADMIN_HASH'], ['s1', '示例搭配师 小禾', 'S1_HASH'], ['s2', '示例搭配师 阿蓝', 'S2_HASH'], ['s3', '示例搭配师 木木', 'S3_HASH']];
const lines = [], hashes = {};
for (const [id, name, key] of people) {
  const code = passcode();
  lines.push(id + '\t' + code + '\t' + name);
  hashes[key] = await hashPasscode(code);
}
const save = (file, text) => writeFile(file, text, { mode: 0o600 });
const pairs = values => Object.entries(values).map(([key, value]) => key + '=' + value).join(',');
await mkdir(dir, { recursive: true, mode: 0o700 });
if (change) {
  const old = Object.fromEntries((await readFile(env, 'utf8')).trim().split(',').map(item => item.split(/=(.*)/s)));
  await save(only, pairs(hashes));
  await save(env, pairs({ ...old, ...hashes }));
} else {
  await save(env, pairs({ FIRESTORE_DB: database, SESSION_SECRET: randomBytes(32).toString('base64url'), DEMO_PAYMENT: '1', ...hashes }));
}
await save(codes, '账号\t口令\t谁用（管理员登录页只要填口令）\n' + lines.join('\n') + '\n');
console.log('写好了 ' + (change ? only + '、' : '') + env + ' 和 ' + codes);
