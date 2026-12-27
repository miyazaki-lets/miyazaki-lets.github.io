// Claudeのページ(index.html)を、このサイト用に変換する
// 使い方: node tools/convert.js <元のindex.html> 。写真は photos/<ID>.jpg として置く
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
let h = fs.readFileSync(process.argv[2], 'utf8');
const rep = (a, b) => { if (!h.includes(a)) throw new Error('見つかりません: ' + a.slice(0, 60)); h = h.replace(a, () => b); };

const data = JSON.parse(h.match(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/)[1]);
const esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
// 公開アドレス（最後は / ）
const url = 'https://miyazaki-lets.github.io/';

// 写真の場所を置き換える
const photos = new Set();
h = h.replace(/"\/_blob\/([\w-]+)"/g, (_, id) => { photos.add(id); return `"photos/${id}.jpg"`; });
rep('/^\\/_blob\\/[\\w-]{8,80}$|', '/^photos\\/[\\w-]{8,80}\\.jpg$|');

// 検索やLINEでの紹介に使われる説明
h = h.replace(/<meta name="claude:search"[^>]*>/, () =>
  `<meta name="description" content="${esc(data.site.lead)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(data.site.name)}">
<meta property="og:description" content="${esc(data.site.lead)}">` + (url ? `
<meta property="og:url" content="${url}">
<meta property="og:image" content="${url}ogp.png">` : ''));

fs.writeFileSync(path.join(root, 'index.html'), h);
const missing = [...photos].filter(id => !fs.existsSync(path.join(root, 'photos', id + '.jpg')));
console.log('写真', photos.size, '枚 / 足りない写真:', missing.join(' ') || 'なし');
if (missing.length) process.exitCode = 1;
