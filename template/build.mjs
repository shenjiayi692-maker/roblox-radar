// Roblox 游戏计算器站模板：一份 sites/<slug>/game.json → dist/<slug>/ 静态站（Cloudflare Pages 直接部署）。
// 用法：node template/build.mjs <slug>
// 生成：首页（计算器 + FAQ）、每张数据表一页、codes 页、sitemap.xml、robots.txt、404.html。
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const slug = process.argv[2];
if (!slug) { console.error('用法：node template/build.mjs <slug>'); process.exit(1); }
const data = JSON.parse(readFileSync(join(ROOT, 'sites', slug, 'game.json'), 'utf8'));
const OUT = join(ROOT, 'dist', slug);

// ---------- 校验：缺关键字段直接失败，别生成半成品 ----------
const problems = [];
for (const k of ['name', 'developer', 'placeId']) if (!data.game?.[k]) problems.push(`game.${k}`);
for (const k of ['domain', 'title', 'description', 'lastVerified']) if (!data.site?.[k]) problems.push(`site.${k}`);
if (!data.sources?.length) problems.push('sources（至少一条来源）');
const tableIds = new Set((data.tables ?? []).map((t) => t.id));
for (const i of data.calculator?.inputs ?? []) for (const ref of [i.from, i.presetsFrom]) if (ref && !tableIds.has(ref)) problems.push(`calculator 引用了不存在的表 ${ref}`);
if (data.calculator?.table?.from && !tableIds.has(data.calculator.table.from)) problems.push(`calculator.table.from=${data.calculator.table.from} 不存在`);
if (problems.length) { console.error('game.json 缺少：\n- ' + problems.join('\n- ')); process.exit(1); }

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const G = data.game, S = data.site;
const base = `https://${S.domain}`;
const robloxUrl = `https://www.roblox.com/games/${G.placeId}`;
const year = S.lastVerified.slice(0, 4);
const month = new Date(S.lastVerified + 'T00:00:00Z').toLocaleString('en-US', { month: 'long', timeZone: 'UTC' });

const pages = [{ path: '/', nav: 'Calculator' }];
for (const t of data.tables ?? []) pages.push({ path: `/${t.id}/`, nav: t.title, table: t });
pages.push({ path: '/codes/', nav: 'Codes' });

const CSS = `
:root{--bg:#f7f7f4;--card:#fff;--ink:#1c1c1a;--muted:#6b6b66;--line:#e3e2dc;--accent:#2f7d4f;--accent-ink:#fff}
*{box-sizing:border-box}body{margin:0;font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--ink)}
a{color:var(--accent)}header{background:var(--card);border-bottom:1px solid var(--line)}
.wrap{max-width:880px;margin:0 auto;padding:0 16px}
.top{display:flex;align-items:center;gap:8px 16px;flex-wrap:wrap;padding:12px 16px}
.brand{font-weight:700;text-decoration:none;color:var(--ink)}
nav a{margin-right:14px;text-decoration:none;color:var(--muted);font-size:15px}nav a[aria-current]{color:var(--ink);font-weight:600}
h1{font-size:28px;line-height:1.2;margin:28px 0 6px}h2{font-size:20px;margin:32px 0 10px}
.lede{color:var(--muted);margin:0 0 20px}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:18px;margin:16px 0}
label{display:block;font-weight:600;font-size:14px;margin:12px 0 4px}
select,input{width:100%;padding:10px;border:1px solid var(--line);border-radius:8px;font:inherit;background:#fff}
.presets{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.presets button{border:1px solid var(--line);background:#fff;border-radius:999px;padding:4px 10px;font-size:13px;cursor:pointer}
.result{font-size:26px;font-weight:700;margin:16px 0 4px}.result small{font-size:14px;color:var(--muted);font-weight:400;display:block}
.note{font-size:13px;color:var(--muted)}
table{width:100%;border-collapse:collapse;background:var(--card);font-size:15px}
th,td{text-align:left;padding:8px 10px;border-bottom:1px solid var(--line)}th{font-size:13px;color:var(--muted);font-weight:600}
.scroll{overflow-x:auto;border:1px solid var(--line);border-radius:10px}
.ad{min-height:100px;margin:20px 0}
footer{color:var(--muted);font-size:13px;margin:40px 0 30px;border-top:1px solid var(--line);padding-top:16px}
details{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:10px 14px;margin:8px 0}summary{font-weight:600;cursor:pointer}
code{background:#eef3ee;padding:2px 6px;border-radius:4px;font-weight:600}`;

const adSlot = () => (S.adsenseClient ? `<div class="ad"><ins class="adsbygoogle" style="display:block" data-ad-client="${esc(S.adsenseClient)}" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle=window.adsbygoogle||[]).push({});</script></div>` : '');

function layout({ path, title, description, body, jsonld }) {
  const nav = pages.map((p) => `<a href="${p.path}"${p.path === path ? ' aria-current="page"' : ''}>${esc(p.nav)}</a>`).join('');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${base}${path}">${S.noindex ? '<meta name="robots" content="noindex,nofollow">' : ''}
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="website">
<style>${CSS}</style>${S.adsenseClient ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${esc(S.adsenseClient)}" crossorigin="anonymous"></script>` : ''}
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>` : ''}</head>
<body><header><div class="wrap top"><a class="brand" href="/">${esc(G.name)} Tools</a><nav>${nav}</nav></div></header>
<main class="wrap">${body}</main>
<footer class="wrap">Unofficial fan site. Not affiliated with ${esc(G.developer)} or Roblox. Data last checked ${esc(S.lastVerified)}.
<a href="${robloxUrl}" rel="nofollow">Play ${esc(G.name)} on Roblox</a>.<br>Sources: ${data.sources.map((s) => `<a href="${esc(s.url)}" rel="nofollow">${esc(s.title)}</a>`).join(' · ')}</footer></body></html>`;
}

function staticTable(t) {
  return `<div class="scroll"><table><thead><tr>${t.columns.map((c) => `<th>${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${
    t.rows.map((r) => `<tr>${t.columns.map((c) => `<td>${esc(r[c.key])}${c.suffix && r[c.key] !== undefined ? esc(c.suffix) : ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

// ---------- 首页：计算器 ----------
function home() {
  const C = data.calculator;
  const tables = Object.fromEntries((data.tables ?? []).map((t) => [t.id, t.rows]));
  const inputs = (C?.inputs ?? []).map((i) => {
    if (i.type === 'select') {
      const opts = i.from ? tables[i.from].map((r) => ({ label: r[i.labelKey], value: r[i.valueKey] })) : i.options;
      return `<label for="${i.id}">${esc(i.label)}</label><select id="${i.id}">${opts.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('')}</select>`;
    }
    const presets = i.presetsFrom ? `<div class="presets">${tables[i.presetsFrom].map((r) => `<button type="button" data-for="${i.id}" data-v="${esc(r[i.presetValueKey])}">${esc(r[i.presetLabelKey])}</button>`).join('')}</div>` : '';
    return `<label for="${i.id}">${esc(i.label)}</label><input id="${i.id}" type="number" inputmode="decimal" value="${esc(i.default ?? '')}" min="${esc(i.min ?? '')}" step="any">${presets}`;
  }).join('');
  const calcHtml = C ? `<section class="card" id="calc"><h2 style="margin-top:0">${esc(C.title)}</h2><p class="note">${esc(C.intro)}</p>${inputs}
<div class="result" id="result">—<small>${esc(C.result.label)}</small></div><p class="note">${esc(C.assumption)}</p>
${C.table ? `<div class="scroll"><table><thead><tr>${C.table.columns.map((c) => `<th>${esc(c.label)}</th>`).join('')}</tr></thead><tbody id="rows"></tbody></table></div>` : ''}</section>
<script>(()=>{const C=${JSON.stringify(C).replace(/</g, '\\u003c')},T=${JSON.stringify(tables).replace(/</g, '\\u003c')};
const fmt=n=>{n=Number(n);if(!isFinite(n))return'—';const u=[[1e12,'T'],[1e9,'B'],[1e6,'M'],[1e3,'K']];for(const[v,s]of u)if(Math.abs(n)>=v)return(+(n/v).toFixed(2))+s;return(+n.toFixed(2)).toString()};
const ids=C.inputs.map(i=>i.id),res=new Function(...ids,'return ('+C.result.expr+')');
const cols=(C.table?.columns||[]).map(c=>new Function('row','result','fmt','return ('+c.expr+')'));
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
function run(){const v=ids.map(id=>parseFloat(document.getElementById(id).value)||0);const r=res(...v);
document.getElementById('result').firstChild.nodeValue=(C.result.format==='x'?fmt(r)+'×':fmt(r))+' ';
const tb=document.getElementById('rows');if(tb)tb.innerHTML=T[C.table.from].map(row=>'<tr>'+cols.map(f=>'<td>'+esc(f(row,r,fmt))+'</td>').join('')+'</tr>').join('')}
document.querySelectorAll('select,input').forEach(e=>e.addEventListener('input',run));
document.querySelectorAll('.presets button').forEach(b=>b.addEventListener('click',()=>{document.getElementById(b.dataset.for).value=b.dataset.v;run()}));run()})();</script>` : '';
  const faq = (data.faq ?? []).map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = (data.tables ?? []).map((t) => `<li><a href="/${t.id}/">${esc(t.title)}</a></li>`).join('') + `<li><a href="/codes/">${esc(G.name)} codes</a></li>`;
  const body = `<h1>${esc(G.name)} Calculator</h1><p class="lede">${esc(G.summary)}</p>${calcHtml}${adSlot()}
<h2>More ${esc(G.name)} data</h2><ul>${links}</ul>${faq ? `<h2>FAQ</h2>${faq}` : ''}`;
  const jsonld = data.faq?.length ? { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: data.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) } : null;
  return layout({ path: '/', title: S.title, description: S.description, body, jsonld });
}

function tablePage(t) {
  const title = `${G.name} ${t.title} (${month} ${year})`;
  const description = `Full ${G.name} ${t.title.toLowerCase()} list with every value in one table. Last checked ${S.lastVerified}.`;
  const body = `<h1>${esc(title)}</h1><p class="lede">${esc(description)} Use the <a href="/">${esc(G.name)} calculator</a> to work out your own numbers.</p>${staticTable(t)}${adSlot()}`;
  return layout({ path: `/${t.id}/`, title, description, body });
}

function codesPage() {
  const c = data.codes ?? {};
  const list = (arr) => `<div class="scroll"><table><thead><tr><th>Code</th><th>Reward</th></tr></thead><tbody>${arr.map((x) => `<tr><td><code>${esc(x.code)}</code></td><td>${esc(x.reward)}</td></tr>`).join('')}</tbody></table></div>`;
  const title = `${G.name} Codes (${month} ${year})`;
  const description = `Working ${G.name} codes${c.verified ? `, checked in-game on ${c.verified}` : ''}, and how to redeem them.`;
  const body = `<h1>${esc(title)}</h1><p class="lede">${esc(description)}</p>
${c.active?.length ? `<h2>Active codes</h2>${list(c.active)}` : `<div class="card">No codes have been verified in-game yet. Check back soon.</div>`}
${c.expired?.length ? `<h2>Expired codes</h2>${list(c.expired)}` : ''}${adSlot()}`;
  return layout({ path: '/codes/', title, description, body });
}

// ---------- 写文件 ----------
rmSync(OUT, { recursive: true, force: true });
const write = (rel, html) => { const f = join(OUT, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, html); };
write('index.html', home());
for (const t of data.tables ?? []) write(`${t.id}/index.html`, tablePage(t));
write('codes/index.html', codesPage());
write('404.html', layout({ path: '/404', title: `Page not found – ${G.name} Tools`, description: '', body: `<h1>Page not found</h1><p><a href="/">Back to the ${esc(G.name)} calculator</a></p>` }));
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map((p) => `<url><loc>${base}${p.path}</loc><lastmod>${S.lastVerified}</lastmod></url>`).join('')}</urlset>\n`);
write('robots.txt', S.noindex ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`);
if (S.adsenseClient) write('ads.txt', `google.com, ${S.adsenseClient.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`);
console.log(`built dist/${slug}: ${pages.length} pages`);
