// 打上传包：node server/pack.mjs 输出文件夹。只装网页用得到的文件和服务器运行要的代码。
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { allowed } from './http.mjs';

const out = resolve(process.argv[2] || '.'), root = fileURLToPath(new URL('../', import.meta.url));
const runtime = ['start', 'service', 'storage', 'http', 'auth', 'html', 'samples'].map(name => 'server/' + name + '.mjs');
const files = execFileSync('git', ['ls-files', '.'], { cwd: root, encoding: 'utf8' }).trim().split('\n')
  .filter(name => (allowed(name) && !/\.json$/.test(name)) || runtime.includes(name));
const stage = await mkdtemp(join(tmpdir(), 'dabian-pack-'));
try {
  const app = join(stage, 'dabian');
  for (const name of files) {
    const to = join(app, 'style-companion', name);
    await mkdir(dirname(to), { recursive: true });
    await copyFile(join(root, name), to);
  }
  const { default: { dependencies, engines } } = await import('./package.json', { with: { type: 'json' } });
  await writeFile(join(app, 'package.json'), JSON.stringify({ name: 'dabian', private: true, type: 'module', engines, scripts: { start: 'node server.js' }, dependencies }, null, 2) + '\n');
  await copyFile(join(root, 'server/package-lock.json'), join(app, 'package-lock.json'));
  await writeFile(join(app, 'server.js'), "import './style-companion/server/start.mjs';\n");
  // node_modules 要一起传，云端不再安装。
  await writeFile(join(app, '.gcloudignore'), ['.git', '.gitignore', '.gcloudignore', '.deploy', '*.md', '*.test.mjs'].join('\n') + '\n');
  await mkdir(out, { recursive: true });
  execFileSync('tar', ['--no-xattrs', '-czf', join(out, 'dabian-upload.tar.gz'), '-C', stage, 'dabian'], { env: { ...process.env, COPYFILE_DISABLE: '1' } });
  console.log('打好了 ' + join(out, 'dabian-upload.tar.gz') + '，' + (files.length + 4) + ' 个文件');
} finally { await rm(stage, { recursive: true, force: true }); }
