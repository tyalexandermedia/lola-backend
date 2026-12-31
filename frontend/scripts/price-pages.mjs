/**
 * Preview price pages: /for/<company>
 *
 * One page per company Ty has built a sample instant price page for. The tool
 * on top is what that company's customers would use, on sample prices. Ty's
 * 60-second video and one next step sit under it.
 *
 * ── The company list is NOT in this repo, on purpose ─────────────────────
 * This repo is public. The list comes from the PRICE_PAGES build variable
 * in Vercel, so names never land in git. No variable means no pages, and the
 * rest of the site builds as usual. For a local run, point PRICE_PAGES_FILE at
 * a file outside the repo.
 *
 * One company per line, eight fields split by "|":
 *   slug|full name|short name|logo part 1|logo part 2|phone|area|services
 * Services are comma separated: a key of SERVICES below, then optionally
 * "=its name" and "=its detail". Inside those, ";" stands for a comma.
 *
 * ── Rules for these pages ────────────────────────────────────────────────
 *   • Never indexed: robots meta here, X-Robots-Tag in vercel.json. Never
 *     linked from a menu, never in sitemap.xml or scripts/routes.mjs.
 *   • The sample-price banner stays, so nobody takes a page for the company's
 *     real one. Nothing typed here is saved or sent: no form, no analytics.
 *   • No promise of leads or results.
 *   • Never fails the build.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = process.env.PRICE_PAGES_OUT || path.join(ROOT, 'dist');

/** Default name, sample prices by home size, the two-story add-on, and the default detail. */
const SERVICES = {
  house: { n: 'House washing', p: [249, 299, 379, 459], t: 75, d: 'Siding, soffits, entry' },
  roof: { n: 'Roof cleaning', p: [399, 499, 599, 699], t: 100, d: 'Tile, shingle or metal' },
  drive: { n: 'Driveway and sidewalks', p: [149, 169, 199, 229], d: 'Surface cleaned and rinsed' },
  pavers: { n: 'Paver sealing', p: [449, 549, 649, 749], d: 'Patio or driveway pavers' },
  windows: { n: 'Window cleaning', p: [149, 179, 219, 259], t: 60, d: 'Outside glass and screens' },
  gutters: { n: 'Gutter cleaning', p: [119, 139, 159, 179], t: 40, d: 'Cleared and brightened' },
  cage: { n: 'Pool cage and lanai', p: [199, 229, 269, 299], d: 'Screen frame and deck' },
  pool: { n: 'Pool deck cleaning', p: [129, 149, 179, 209], d: 'Deck and coping' },
  patio: { n: 'Patio cleaning', p: [129, 149, 179, 209], d: 'Patio and walkways' },
  fence: { n: 'Fence cleaning', p: [129, 149, 179, 209], d: 'Vinyl or wood' },
  deck: { n: 'Deck cleaning', p: [179, 209, 239, 269], d: 'Boards and rails' },
  rust: { n: 'Rust removal', p: [99, 119, 139, 159], d: 'Rust and irrigation stains' },
  gum: { n: 'Gum and stain removal', p: [99, 119, 139, 159], d: 'Walkways and storefronts' },
  solar: { n: 'Solar panel cleaning', p: [99, 129, 159, 189], d: 'Panels rinsed and cleaned' },
  treat: { n: 'Roof treatment plan', p: [149, 179, 209, 239], t: 40, d: 'Keeps the roof clean longer' },
};

/** What the video says, for people who read instead. Same lines as src/HomeVideo.tsx. */
const VIDEO_LINES = [
  'My first soft wash client got 20 paid jobs, $15,109 in 10 weeks. All through the website I built.',
  'Homeowners want a price tonight, not a callback tomorrow.',
  'They pick the job, see your price and book a day. The job lands on your phone.',
  "While you're on a roof, missed calls get a text back, every lead goes to your phone, and reviews get asked for.",
  "What's one more job a month worth to you? My first client's average paid job: $755.",
  "I won't promise a number of leads. I promise the work gets done.",
  'You do the jobs. I run the marketing that brings them in. From $497 a month plus setup.',
];

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** One line of the list → one company. */
export function parseLine(line) {
  const f = line.split('|').map((x) => x.trim());
  if (f.length !== 8) throw new Error('expected 8 fields');
  const [slug, name, short, logoA, logoB, phone, area, list] = f;
  const services = list.split(',').map((x) => {
    const [k, n, d] = x.split('=').map((y) => y.trim().replace(/;/g, ','));
    return { k, n: n || SERVICES[k]?.n, d };
  });
  return { slug, name, short, logo: [logoA, logoB], phone, area, services };
}

function check(c) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(c.slug || '')) throw new Error('bad slug');
  for (const k of ['name', 'short', 'phone', 'area']) if (!c[k]) throw new Error(`${c.slug}: missing ${k}`);
  if (!Array.isArray(c.logo) || !Array.isArray(c.services) || !c.services.length) throw new Error(`${c.slug}: missing logo or services`);
  for (const s of c.services) if (!SERVICES[s.k] || !s.n) throw new Error(`${c.slug}: unknown service ${s.k}`);
}

export function renderPage(c) {
  check(c);
  const name = esc(c.name);
  const short = esc(c.short);
  const gap = c.name.replace(/\s/g, '').toLowerCase() === c.logo.join('').toLowerCase() && !/\s/.test(c.name) ? '' : ' ';
  const data = {};
  for (const s of c.services) data[s.k] = { n: s.n, p: SERVICES[s.k].p, t: SERVICES[s.k].t || 0 };
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  const boxes = c.services
    .map((s) => `<label><input type="checkbox" value="${s.k}"><span><b>${esc(s.n)}</b><small>${esc(s.d || SERVICES[s.k].d)}</small></span></label>`)
    .join('\n      ');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Instant price page preview for ${name} | Coach Ty Leads</title>
<meta name="description" content="A preview of an instant price page built for ${name}, with sample prices.">
<meta name="robots" content="noindex, nofollow">
<meta property="og:title" content="An instant price page, built for ${name}">
<meta property="og:description" content="Pick a service and a home size to see how it works. Sample prices.">
<meta property="og:site_name" content="Coach Ty Leads">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@600;700&display=swap" rel="stylesheet">
<style>
:root{--navy:#0b2545;--teal:#0f7c86;--aqua:#19b3c4;--green:#1a7f49;--ink:#1b1f24;--muted:#5b6470;--line:#dde3ea;--bg:#f4f7fa;--gold:#F4D47C}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--ink);line-height:1.5}
button,select,input{font-family:inherit;color:inherit}
:focus-visible{outline:3px solid var(--aqua);outline-offset:2px}
.demo{background:#ffe9a8;color:#5a4300;text-align:center;font-size:13px;padding:8px 16px;font-weight:600}
header{background:var(--navy);color:#fff;padding:14px 16px}
header .in{max-width:720px;margin:0 auto;display:flex;justify-content:space-between;align-items:center;gap:12px}
.logo{font-weight:800;font-size:17px;line-height:1.2}.logo span{color:var(--aqua)}.ph{font-size:14px;opacity:.88;white-space:nowrap}
main{max-width:720px;margin:0 auto;padding:22px 16px 28px}
h1{font-size:29px;line-height:1.15;margin:4px 0 8px;color:var(--navy);text-wrap:balance}.sub{color:var(--muted);margin:0 0 18px}
.card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:18px;margin-bottom:16px}
.step{font-size:15px;font-weight:700;color:var(--teal);margin:0 0 10px}
.svc{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.svc label{display:flex;gap:10px;align-items:flex-start;border:1.5px solid var(--line);border-radius:10px;padding:12px;cursor:pointer;background:#fff}
.svc label.on{border-color:var(--teal);background:#eefafb}.svc input{margin:3px 0 0;width:18px;height:18px;flex:none;accent-color:var(--teal)}
.svc b{display:block;font-size:15px;line-height:1.3}.svc small{color:var(--muted);font-size:13px}
.row{display:grid;grid-template-columns:1fr 1fr;gap:12px}
label.f{display:block;font-size:13.5px;font-weight:600;margin:0 0 4px}
select,input[type=text]{width:100%;padding:12px;border:1.5px solid var(--line);border-radius:10px;font-size:16px;background:#fff}
.btn{display:block;width:100%;border:0;border-radius:12px;padding:16px;font-size:17px;font-weight:800;cursor:pointer;margin-top:14px;text-align:center;text-decoration:none}
.go{background:var(--aqua);color:var(--navy)}.book{background:var(--green);color:#fff}.ghost{background:#fff;color:var(--navy);border:1.5px solid var(--line);font-weight:700}
.err{color:#7a4b00;font-size:14.5px;font-weight:600;margin-top:10px}
[hidden]{display:none!important}
.price{font-size:46px;font-weight:900;line-height:1.1;color:var(--navy);margin:4px 0}.was{color:var(--muted);text-decoration:line-through;font-size:18px;margin-right:8px}
.save{display:inline-block;background:#e7f6ec;color:var(--green);font-weight:700;border-radius:20px;padding:3px 10px;font-size:13px}
.lines{list-style:none;padding:0;margin:12px 0;border-top:1px solid var(--line)}.lines li{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid var(--line);font-size:15px}
.note{font-size:14px;color:var(--muted);margin:6px 0 0}.c{text-align:center}
.days{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.days button{padding:12px 4px;border:1.5px solid var(--line);border-radius:10px;background:#fff;font-size:14px;cursor:pointer}
.days button.on{border-color:var(--green);background:#e7f6ec;font-weight:700}
.big{font-size:22px;font-weight:800;color:var(--green)}
#done p{margin:8px 0}
.ty{background:#0B0D12;color:#C9CED8;padding:44px 16px 52px}
.ty .in{max-width:860px;margin:0 auto}
.who{display:flex;align-items:center;gap:12px;font-size:14px;color:#fff;font-weight:600}.who img{width:48px;height:48px;border-radius:50%;object-fit:cover;border:1px solid rgba(244,212,124,.5)}
.who small{display:block;color:var(--gold);font-weight:500;font-size:13px}
.ty h2{font-family:"Space Grotesk",Inter,sans-serif;font-size:31px;line-height:1.12;letter-spacing:-.02em;color:#fff;margin:20px 0 12px;text-wrap:balance}
.ty p{font-size:16.5px;margin:0 0 14px;max-width:62ch}
.vid{position:relative;margin:26px auto 0;aspect-ratio:4/5;width:100%;max-width:440px;border-radius:14px;overflow:hidden;background:#000;border:1px solid rgba(244,212,124,.28)}
.vid video{display:block;width:100%;height:100%;object-fit:cover;background:#000}
.snd{position:absolute;right:12px;top:12px;min-height:44px;padding:0 16px;border-radius:99px;border:1px solid rgba(244,212,124,.5);background:rgba(0,0,0,.76);color:#fff;font-size:13.5px;font-weight:600;cursor:pointer}
.gold{display:flex;align-items:center;justify-content:center;min-height:58px;width:100%;max-width:400px;margin:22px auto 0;padding:0 28px;border-radius:10px;background:linear-gradient(90deg,#D6A84A,#F4D47C);color:#1A1404;font-size:17px;font-weight:800;text-decoration:none}
.gold:hover{background:#F4D47C}.vid .gold{position:absolute;left:16px;right:16px;bottom:18px;width:auto;max-width:none;min-height:54px;margin:0}.ty .after{text-align:center;font-size:15px;margin:14px auto 0}.ty .after b{color:#fff}
.ty details{max-width:560px;margin:26px auto 0;border-top:1px solid rgba(255,255,255,.14)}.ty summary{cursor:pointer;padding:14px 0;text-align:center;font-size:14.5px;font-weight:600;color:#AEB5C2}.ty details p{font-size:15px}
footer{padding:22px 16px 34px;text-align:center;font-size:13.5px;color:var(--muted)}footer a{color:var(--teal);font-weight:700}
@media(max-width:520px){.row{grid-template-columns:1fr}.svc{gap:8px}.svc label{padding:12px 10px;gap:8px;align-items:center;min-height:62px}.svc input{margin:0}.svc b{font-size:14.5px}.svc small{display:none}}
@media(min-width:768px){h1{font-size:36px}.ty h2{font-size:42px}.ty{padding:64px 24px 72px}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
</style>
</head>
<body>
<div class="demo">PREVIEW built for ${name}. Prices are samples; yours go in at setup. Nothing you enter is saved or sent.</div>
<header><div class="in"><div class="logo">${esc(c.logo[0])}${gap}<span>${esc(c.logo[1])}</span></div><div class="ph">${esc(c.phone)}</div></div></header>
<main id="tool">
<h1>See your price in 30 seconds.</h1>
<p class="sub">Pick your services and get a price on the spot, day or night. Serving ${esc(c.area)}.</p>

<section class="card" id="form">
  <h2 class="step">1. What needs cleaning?</h2>
  <div class="svc" id="svc">
      ${boxes}
  </div>
  <h2 class="step" style="margin-top:20px">2. About your home</h2>
  <div class="row">
    <div><label class="f" for="size">Home size</label>
      <select id="size"><option value="0">Under 2,000 sq ft</option><option value="1" selected>2,000 to 3,000 sq ft</option><option value="2">3,000 to 4,000 sq ft</option><option value="3">Over 4,000 sq ft</option></select></div>
    <div><label class="f" for="stories">Stories</label>
      <select id="stories"><option value="1">One story</option><option value="2">Two stories</option></select></div>
  </div>
  <button type="button" class="btn go" id="calc">See my instant price</button>
  <div class="err" id="err" role="alert" hidden>Pick at least one service to see a price.</div>
</section>

<section class="card" id="result" tabindex="-1" hidden>
  <h2 class="step">Your instant price (sample)</h2>
  <div id="deal"><span class="was" id="was"></span><span class="save" id="save"></span></div>
  <div class="price" id="total"></div>
  <ul class="lines" id="lines"></ul>
  <p class="note" id="guar"></p>
  <h2 class="step" style="margin-top:18px">Pick your day</h2>
  <div class="days" id="days"></div>
  <button type="button" class="btn book" id="book">Accept price and book my day</button>
  <p class="note c">$0 due today. Pay after the job is done.</p>
  <button type="button" class="btn ghost" id="redo">Change my services</button>
</section>

<section class="card c" id="done" tabindex="-1" hidden>
  <div class="big">Booked (preview)</div>
  <p id="doneTxt"></p>
  <p class="note">On a live page, this is when the job goes on ${short}&#39;${/s$/.test(c.short) ? '' : 's'} calendar, your customer gets a text, and you get the address, the services and the price.</p>
  <a class="btn go" href="#ty">See how I&#39;d run this for you</a>
  <button type="button" class="btn ghost" id="again">Try it again</button>
</section>
</main>

<section class="ty" id="ty"><div class="in">
  <div class="who"><img src="/images/ty-lola-avatar.jpg" alt="" width="48" height="48" loading="lazy"><span>Coach Ty<small>Coach Ty Leads</small></span></div>
  <h2>You do the jobs. I run the marketing that brings them in.</h2>
  <p>This page is one piece of it. I build your whole website with your prices on it, run your Google profile, text back the calls you miss, follow up your leads and ask for the reviews. You send me your prices and a few job photos, and I do the work.</p>
  <div class="vid"><video id="v" muted loop playsinline preload="none" aria-label="Coach Ty Leads in 60 seconds"></video><button type="button" class="snd" id="snd">Tap for sound</button><a class="gold" href="/price">Get my price</a></div>
  <p class="after">See what it costs in about a minute. No call needed.<br>Or reply <b>&ldquo;price it&rdquo;</b> to my email.</p>
  <details><summary>Read what the video says</summary>${VIDEO_LINES.map((l) => `<p>${esc(l)}</p>`).join('')}</details>
</div></section>
<footer>A preview made for ${name} by <a href="/">Coach Ty Leads</a>. It isn&#39;t the company&#39;s own website.</footer>
<script>
const S=${json};
const $=id=>document.getElementById(id),money=n=>'$'+Math.round(n).toLocaleString('en-US');let day='';
const show=id=>{['form','result','done'].forEach(x=>$(x).hidden=x!==id);scrollTo(0,0);if(id!=='form')$(id).focus({preventScroll:true})};
const boxes=[...document.querySelectorAll('#svc input')];
const mark=()=>boxes.forEach(i=>i.closest('label').classList.toggle('on',i.checked));
boxes.forEach(i=>i.addEventListener('change',()=>{mark();$('err').hidden=true}));mark();
const li=(a,b)=>{const l=document.createElement('li');[a,b].forEach(t=>{const s=document.createElement('span');s.textContent=t;l.append(s)});return l};
$('calc').onclick=()=>{
  const ks=boxes.filter(i=>i.checked).map(i=>i.value);
  if(!ks.length){$('err').hidden=false;return}
  const z=+$('size').value,two=$('stories').value==='2',L=$('lines');let sub=0;L.textContent='';
  ks.forEach(k=>{const p=S[k].p[z]+(two?S[k].t:0);sub+=p;L.append(li(S[k].n,money(p)))});
  const pct=ks.length>2?15:ks.length===2?10:0,off=Math.round(sub*pct/100);
  if(pct){L.append(li('Bundle savings ('+pct+'%)','\\u2212'+money(off)));$('was').textContent=money(sub);$('save').textContent='You save '+money(off)}
  $('deal').hidden=!pct;$('total').textContent=money(sub-off);
  const g=new Date();g.setDate(g.getDate()+7);$('guar').textContent='Price held through '+g.toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'})+'.';
  const d=new Date(),D=$('days');D.textContent='';
  for(let n=0;n<3;){d.setDate(d.getDate()+1);if(!d.getDay())continue;
    const b=document.createElement('button');b.type='button';b.textContent=d.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
    b.onclick=()=>{[...D.children].forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',x===b)});day=b.textContent};D.append(b);n++}
  D.firstChild.click();show('result');
};
$('redo').onclick=$('again').onclick=()=>show('form');
$('book').onclick=()=>{$('doneTxt').textContent='A '+$('total').textContent+' job for '+day+'. Nothing was really booked or sent.';show('done')};
const v=$('v');v.poster='/video/coach-ty-leads-home-poster.webp';v.src='/video/coach-ty-leads-home.mp4';
if(!matchMedia('(prefers-reduced-motion:reduce)').matches&&!(navigator.connection&&navigator.connection.saveData)&&'IntersectionObserver'in window)
  new IntersectionObserver(([e])=>{if(e.isIntersecting)v.play().catch(()=>{});else if(v.muted)v.pause()},{threshold:.5}).observe(v);
let heard=false;const snd=$('snd');snd.onclick=()=>{v.muted=!v.muted;snd.textContent=v.muted?'Tap for sound':'Sound off';if(!v.muted){v.loop=false;if(!heard){heard=true;v.currentTime=0}v.play().catch(()=>{})}};
v.onclick=()=>{if(!heard)snd.click();else if(v.paused)v.play().catch(()=>{});else v.pause()};
</script>
</body>
</html>
`;
}

async function main() {
  const raw = process.env.PRICE_PAGES || (process.env.PRICE_PAGES_FILE ? await readFile(process.env.PRICE_PAGES_FILE, 'utf8') : '');
  if (!raw.trim()) {
    console.log('[price-pages] no company list set, no pages built.');
    return;
  }
  const seen = new Set();
  let ok = 0;
  let bad = 0;
  for (const line of raw.split('\n').filter((l) => l.trim())) {
    try {
      const c = parseLine(line);
      if (seen.has(c.slug)) throw new Error('duplicate slug');
      const html = renderPage(c);
      seen.add(c.slug);
      const dir = path.join(DIST, 'for', c.slug);
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, 'index.html'), html, 'utf8');
      ok += 1;
    } catch {
      bad += 1; // counts only: build logs shouldn't list company names
    }
  }
  console.log(`[price-pages] ${ok} page(s) built${bad ? `, ${bad} skipped for bad data` : ''}.`);
}

main().catch(() => console.warn('[price-pages] skipped: the company list could not be read.'));
