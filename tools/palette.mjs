// A printable reference, built from the very same finish library as the renderer.
const labels = {
  plaster: '暖白灰泥',
  rim: '瓷白压顶',
  oak: '自然橡木',
  walnut: '烟色胡桃木',
  tile: '浅色石砖',
  limestone: '米色石灰岩',
  marble: '白纹大理石',
  brass: '香槟拉丝金属',
  linen: '亚麻布',
  sage: '鼠尾草织物',
  veil: '半透纱帘',
  glass: '浅灰玻璃',
};
const leading = Object.keys(labels);
const fmt = (n) => n.toFixed(2);

export function palette(finishes, patterns) {
  const css = [...patterns.entries()]
    .map(
      ([name, bytes]) =>
        `.map-${name}{background-image:url("data:image/png;base64,${bytes.toString('base64')}")}`,
    )
    .join('');
  const featured = leading
    .map((name, index) => {
      const m = finishes[name],
        tex = m.texture?.split('/')[1].split('.')[0] || 'plain';
      return `<article>
      <div class="swatch ${name}"><div class="finish map-${tex}" style="background-color:${m.color};opacity:${m.opacity}"></div>
        <span>${String(index + 1).padStart(2, '0')}</span>
      </div>
      <h2>${labels[name]} <code>${m.color}</code></h2>
      <div class="spec"><b>${name}</b><span>R ${fmt(m.roughness)} · M ${fmt(m.metalness)} · A ${fmt(m.opacity)}</span></div>
    </article>`;
    })
    .join('');
  const rows = Object.entries(finishes)
    .map(
      ([key, m]) => `<tr><td><i style="background:${m.color}"></i> ${key}</td>
    <td>${m.color}</td><td>${fmt(m.roughness)}</td><td>${fmt(m.metalness)}</td><td>${fmt(m.opacity)}</td>
    <td>${m.texture ? m.texture.slice(9) : '—'}</td></tr>`,
    )
    .join('');
  return `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'; form-action 'none'">
<title>材质手册 · Lumen House</title>
<style>
*{box-sizing:border-box}
body{max-width:1440px;margin:auto;padding:28px 4vw 54px;background:#f6f4ef;color:#143832;font:15px/1.55 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}
header{display:flex;align-items:end;justify-content:space-between;gap:12px;margin-bottom:28px;border-bottom:1px solid #d9dfd4;padding-bottom:20px}
h1,h2,p{margin:0}h1{font-size:32px;letter-spacing:.08em}header b{font-size:12px;letter-spacing:.26em}
header p{color:#495f58;text-align:right}main{display:grid;grid-template-columns:repeat(4,1fr);gap:24px 19px}
.swatch{position:relative;aspect-ratio:1.82;background:#e7e4d8;overflow:hidden;border-radius:15px;box-shadow:0 1px 2px #2f271917}
.swatch:after,.finish{position:absolute;inset:0}
.swatch:after{content:"";background:linear-gradient(115deg,#fff3,transparent 45%,#211a1217);box-shadow:inset 0 0 0 1px #43362412;border-radius:inherit}
.finish{background-size:cover;background-blend-mode:multiply}
.swatch span{position:absolute;top:12px;left:12px;padding:4px 9px;border-radius:20px;color:#182e29;background:#fffcf4df;font:12px ui-monospace,monospace;z-index:1}
.glass,.veil{background:linear-gradient(126deg,#9ea79e 27%,#ced6d0 27%,#f5f5e9 61%,#86988d 61%)}
.brass:after{background:linear-gradient(115deg,#412a0b21,#ffeec146 36%,#fff1cc95 47%,#45290a22 71%,#fff3cd33)}
h2,.spec{display:flex;align-items:center;justify-content:space-between;gap:4px;flex-wrap:wrap}
h2{font-size:17px;margin:10px 0 3px}code,.spec{font:12px ui-monospace,Menlo,monospace;color:#48605a}
.spec b{font-weight:550}
details{margin-top:36px;border-top:1px solid #d4d9cd;padding:16px 0}
summary{cursor:pointer;font-size:17px;font-weight:600;padding:10px 0}
.wrap{overflow:auto}table{width:100%;border-collapse:collapse;text-align:left;font:14px ui-monospace,Menlo,monospace}
th,td{white-space:nowrap;border-bottom:1px solid #d4d9cd;padding:12px 9px}
i{display:inline-block;width:22px;height:22px;border-radius:7px;box-shadow:inset 0 0 0 1px #0001;vertical-align:middle}
footer{color:#495f58;font-size:13px}
@media(max-width:1100px){main{grid-template-columns:repeat(3,1fr)}}
@media(max-width:740px){header{display:block}header p{text-align:left;font-size:12px;margin-top:8px}h1{font-size:26px}main{grid-template-columns:1fr 1fr;gap:20px 12px}.swatch{aspect-ratio:1.3}.spec,code{font-size:10px}h2{font-size:14px}.swatch span{left:7px;top:7px}}
@media print{body{print-color-adjust:exact;-webkit-print-color-adjust:exact}article{break-inside:avoid}main{grid-template-columns:repeat(3,1fr)}}
${css}
</style></head>
<body><header><div><b>LUMEN HOUSE</b><h1>材质手册</h1></div>
  <p>${leading.length} 种主材 · ${Object.keys(finishes).length} 款表面<br>R 粗糙度　M 金属度　A 不透明度</p></header>
<main>${featured}</main>
<details><summary>查看全部材质参数</summary><div class="wrap"><table>
<thead><tr><th>材质名</th><th>基色</th><th>R</th><th>M</th><th>A</th><th>纹理</th></tr></thead>
<tbody>${rows}</tbody></table></div></details>
<footer>屏幕色样供选材参考。模型使用 sRGB 基色与程序纹理，实际观感随环境光和渲染器变化。精确参数见 materials.json。</footer>
</body></html>\n`;
}
