// 部署時才跑（vercel.json 的 buildCommand），產生 dist/：
// 1. 壓縮 js（去註解空白、縮短區域變數；最外層的名字不動，各檔照舊互相呼叫）
// 2. index.html 裡的 js、css 加上內容指紋 ?v=…，瀏覽器可以長期保存；檔案一改指紋就變，不會拿到舊的
// 本機開發不用跑，直接開原始檔。想在本機看壓縮後的樣子：npm install 後 node tools/stamp.mjs，再開 dist/
import { readFileSync, writeFileSync, rmSync, mkdirSync, cpSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { minify } from 'terser';
const OUT = 'dist', SKIP = new Set([OUT, 'node_modules', 'tools', 'package.json', 'package-lock.json', 'vercel.json']);
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT);
for (const f of readdirSync('.')) if (!SKIP.has(f) && !f.startsWith('.') && !f.endsWith('.md')) cpSync(f, `${OUT}/${f}`, { recursive: true });
let a = 0, b = 0;
for (const f of readdirSync('js').filter(f => f.endsWith('.js'))) {
  const src = readFileSync('js/' + f, 'utf8'), r = await minify(src, { ecma: 2020, compress: { passes: 1 }, mangle: true, format: { comments: false } });
  a += src.length; b += r.code.length; writeFileSync(`${OUT}/js/${f}`, r.code);
}
// 不要把 js 併成一包：有些檔案靠「後面的檔案還沒載入」判斷（例如 isPaved、fundNext），併起來會開不了機
let n = 0;
const html = readFileSync('index.html', 'utf8').replace(/(src|href)="((?:js\/[\w.-]+\.js)|(?:[\w.-]+\.css))"/g, (_, k, f) => { n++; return `${k}="${f}?v=${createHash('sha256').update(readFileSync(`${OUT}/${f}`)).digest('hex').slice(0, 10)}"`; });
if (n < 8) throw new Error('index.html 只找到 ' + n + ' 支檔案，格式可能變了');
writeFileSync(`${OUT}/index.html`, html); console.log(`stamped ${n}，js ${Math.round(a / 1024)} → ${Math.round(b / 1024)} K 字`);
