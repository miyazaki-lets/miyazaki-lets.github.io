// Claudeのページ(index.html)を、このサイト用に変換する
// 使い方: node tools/convert.js <元のindex.html> 。写真は photos/<ID>.jpg 、動画は photos/<ID>.raw 、PDFは photos/<ID>.pdf として置く
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
let h = fs.readFileSync(process.argv[2], 'utf8');
const rep = (a, b) => { if (!h.includes(a)) throw new Error('見つかりません: ' + a.slice(0, 60)); h = h.replace(a, () => b); };

const data = JSON.parse(h.match(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/)[1]);
const esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
// 公開アドレス（最後は / ）
const url = 'https://miyazaki-lets.github.io/';

// 写真の場所を置き換える
// 動画の元ファイルは photos/<ID>.raw として置く。ここで、どのスマホでも見られるMP4（音なし）に作り直す
const photos = new Set(), videos = new Set(), pdfs = new Set();
h = h.replace(/"pdf":"\/_blob\/([\w-]+)"/g, (_, id) => { pdfs.add(id); return `"pdf":"photos/${id}.pdf"`; });
h = h.replace(/"vid":"\/_blob\/([\w-]+)"/g, (_, id) => { videos.add(id); return `"vid":"photos/${id}.mp4"`; });
h = h.replace(/"\/_blob\/([\w-]+)"/g, (_, id) => { photos.add(id); return `"photos/${id}.jpg"`; });
rep('/^\\/_blob\\/[\\w-]{8,80}$|', '/^photos\\/[\\w-]{8,80}\\.jpg$|');

// 編集用の番号は公開ページに載せない。メールアドレスが入っていたら止める
h = h.replace(/TRIG='trig_\w+'/, "TRIG=''");
const mail = h.match(/[\w.+-]+@[\w-]+(\.[\w-]+)*\.[a-z]{2,}/i);
if (mail) throw new Error('メールアドレスらしい文字が入っているため、中止しました');

// 検索やLINEでの紹介に使われる説明
h = h.replace(/<meta name="claude:search"[^>]*>/, () =>
  `<meta name="description" content="${esc(data.site.lead)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(data.site.name)}">
<meta property="og:description" content="${esc(data.site.lead)}">` + (url ? `
<meta property="og:url" content="${url}">
<meta property="og:image" content="${url}ogp.png">` : ''));

fs.writeFileSync(path.join(root, 'index.html'), h);
const at = f => path.join(root, 'photos', f), has = f => fs.existsSync(at(f));
for (const id of videos) if (has(id + '.raw')) {
  if (!has(id + '.mp4')) {
    const r = require('child_process').spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', at(id + '.raw'), '-an', '-vf', 'fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-crf', '25', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', at(id + '.mp4')], { stdio: 'inherit' });
    if (r.status !== 0) { fs.rmSync(at(id + '.mp4'), { force: true }); throw new Error('動画をMP4に作り直せませんでした: ' + id + '（ffmpegが必要です）'); }
  }
  fs.rmSync(at(id + '.raw'));
}
// ページで使わなくなった写真と動画は、置き場からも消す（元のファイルは編集用ページに残る）
if (fs.existsSync(at(''))) for (const f of fs.readdirSync(at(''))) {
  const m = /^([\w-]+)\.(jpg|mp4|pdf)$/.exec(f);
  if (m && !({ jpg: photos, mp4: videos, pdf: pdfs })[m[2]].has(m[1])) { fs.rmSync(at(f)); console.log('使わなくなったので消しました:', f); }
}
const lost = [...photos].filter(id => !has(id + '.jpg')).map(id => id + '.jpg').concat([...videos].filter(id => !has(id + '.mp4')).map(id => id + '.raw'), [...pdfs].filter(id => !has(id + '.pdf')).map(id => id + '.pdf'));
console.log('写真', photos.size, '枚・動画', videos.size, '本・PDF', pdfs.size, '件 / 足りないファイル:', lost.join(' ') || 'なし');
if (lost.length) {
  console.log('編集用ページのアセットを同じ番号で取り出し、写真は photos/<番号>.jpg 、動画は photos/<番号>.raw 、PDFは photos/<番号>.pdf に置いて、もう一度実行する（動画はMP4に作り直され、.raw は消える）');
  process.exitCode = 1;
}
