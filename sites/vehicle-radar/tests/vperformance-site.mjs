// Regression checks for the public V Performance site and brand kit.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const site=fileURLToPath(new URL('../',import.meta.url));
let pass=0, fail=0;
const ok=(cond,name)=>{if(cond){pass++;console.log('PASS',name);}else{fail++;console.log('FAIL',name);}};
const read=f=>fs.readFile(path.join(site,f),'utf8');
const exists=async f=>{try{await fs.access(path.join(site,f));return true;}catch{return false;}};
const pages={'':'index','/services':'services','/work':'work','/about':'about','/contact':'contact','/quote':'quote'};
ok(!(await exists('vperformance.html')),'no legacy vperformance.html shadows the new /vperformance home');
ok(!(await exists('option-a')),'no /option-a preview copy left in the build');
for(const [route,file] of Object.entries(pages)){
  const h=await read(`vperformance/${file}.html`);
  ok(!/noindex/i.test(h),`${file}: indexable`);
  ok(!/VP_PREVIEW|option-a/.test(h),`${file}: no preview mode or preview paths`);
  ok(/<title>[^<]{10,}<\/title>/.test(h)&&/name="description"/.test(h)&&/og:image/.test(h)&&/rel="canonical"/.test(h),`${file}: SEO metadata`);
  ok(h.includes('/brand/brand.css')&&h.includes('/vperformance/site.css'),`${file}: brand tokens + site stylesheet`);
  ok(h.includes('/brand/vp-logo-full-480.webp')&&h.includes('/brand/favicon.ico')&&h.includes('/vp.webmanifest'),`${file}: official logo, favicon and manifest`);
  for(const [r] of Object.entries(pages)) if(r!=='/quote') ok(h.includes(`href="/vperformance${r}"`),`${file}: nav links to /vperformance${r||' (home)'}`);
  ok(h.includes('href="/vperformance/quote"'),`${file}: quote CTA`);
  ok(h.includes('href="tel:+12108573456"'),`${file}: phone link`);
  ok(h.includes('https://www.instagram.com/vperformanceusa/')&&h.includes('https://www.facebook.com/VPerformanceUSA'),`${file}: social links`);
  ok(h.includes("13850 O'Connor Rd, Ste 102")&&h.includes('78233'),`${file}: address`);
  ok((h.match(/aria-current="page"/g)||[]).length===1,`${file}: exactly one active nav item`);
}
const q=await read('vperformance/quote.html');
ok(q.includes('id="quote"')&&q.includes('id="consent"')&&q.includes('class="hp"'),'quote page has the live form, consent and honeypot');
const js=await read('vperformance/site.js');
ok(js.includes("fetch('/api/lead'")&&js.includes("data.site = 'vperformance'"),'quote form posts to /api/lead as site=vperformance');
ok(!js.includes('VP_PREVIEW'),'quote form has no preview/simulation branch');
const m=JSON.parse(await read('vp.webmanifest'));
for(const i of m.icons) ok(await exists(i.src.slice(1)),`manifest icon exists: ${i.src}`);
ok(m.icons.some(i=>i.sizes==='192x192')&&m.icons.some(i=>i.sizes==='512x512')&&m.icons.some(i=>i.purpose==='maskable'),'manifest has 192, 512 and maskable icons');
for(const f of ['vp-logo-full.png','vp-logo-full.webp','vp-logo-v.png','vp-logo-v.webp','favicon.ico','apple-touch-icon.png','icon-192.png','icon-512.png','og-image.jpg','brand.css','tokens.json','README.md','source/vp-logo-full-original.png','source/vp-logo-v-original.png','fonts/Exo2-italic.woff2','fonts/Inter-normal.woff2'])
  ok(await exists('brand/'+f),`brand kit: ${f}`);
const png=async f=>{const b=await fs.readFile(path.join(site,f));return [b.readUInt32BE(16),b.readUInt32BE(20),b[25]];};
for(const [f,w] of [['brand/apple-touch-icon.png',180],['brand/icon-192.png',192],['brand/icon-512.png',512]]){const [W,H]=await png(f);ok(W===w&&H===w,`${f} is ${w}x${w}`);}
for(const f of ['brand/vp-logo-full.png','brand/vp-logo-v.png']){const [,,ct]=await png(f);ok(ct===6,`${f} has an alpha channel (transparent)`);}
for(const f of ['portal.html','business.html','customer.html','onboarding.html','audit.html']){
  const h=await read(f);
  ok(h.includes('/brand/brand.css')&&h.includes('/brand/platform.css')&&h.includes('/brand/favicon.ico'),`${f}: brand tokens, platform layer and favicon`);
  ok(!h.includes('/img/official-logo.png'),`${f}: no superseded logo`);
}
{ // The BookedUp owner console is the platform owner's own page: plain, never shop-branded.
  const h=await read('owner.html');
  ok(h.includes('/console.css')&&!h.includes('/brand/')&&!/V Performance ·|vp-logo/.test(h),'owner.html: neutral BookedUp console, no shop logo or brand kit');
  ok(h.includes('/pin.js')&&!/maxlength="12"/.test(h),'owner.html: remembered sign-in, PIN not cut at 12 characters');
  for(const t of ['overview','new','quotes','buyers','billing','cards','pages'])ok(h.includes(`data-t="${t}"`)&&h.includes(`'${t}'`),`owner.html: tab ${t} has a button and a view`);
}
for(const f of ['onboarding.html','audit.html']) ok((await read(f)).includes('/pin.js'),`${f}: uses the remembered owner sign-in`);
for(const f of []){
  const h=await read(f);
  ok(!h.includes('/img/official-logo.png'),`${f}: no superseded logo`);
}
const v=JSON.parse(await read('vercel.json'));
ok(v.redirects.some(r=>r.source==='/'&&r.destination==='/vperformance'),'root redirects to /vperformance');
ok(v.redirects.some(r=>r.source==='/option-a/:path*'),'old preview URLs redirect to the live pages');
ok(v.headers.some(h=>h.source.includes('owner')&&h.headers.some(x=>/noindex/.test(x.value))),'admin pages stay noindex');
console.log(`RESULT ${pass}/${pass+fail} site checks passed`);
process.exitCode=fail?1:0;
