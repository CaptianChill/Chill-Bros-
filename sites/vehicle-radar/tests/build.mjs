import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const site=process.argv[2]?path.resolve(process.argv[2]):fileURLToPath(new URL('../',import.meta.url));
let failures=0, checked=0;
const files=[...(await fs.readdir(site)).filter(f=>f.endsWith('.html')),...(await fs.readdir(path.join(site,'vperformance'))).filter(f=>f.endsWith('.html')).map(f=>'vperformance/'+f)];
const inventory=[];
for(const file of files){
 const source=await fs.readFile(path.join(site,file),'utf8');
 const ids=new Set([...source.matchAll(/\bid=["']([^"']+)["']/g)].map(x=>x[1]));
 const links=[...source.matchAll(/\b(?:href|src|poster)=["']([^"']+)["']/g)].map(x=>x[1]);
 const broken=[];
 for(const link of links){
  if(link.includes('${'))continue;
  if(link.startsWith('#')){const h=link.slice(1);const hashRoute=source.includes('location.hash')&&new RegExp(`['"]${h.replace(/[^\w-]/g,'')}['"]`).test(source);if(!ids.has(h)&&!hashRoute)broken.push(link);continue;}
  if(!link.startsWith('/')||link.includes('${'))continue;
  const local=link.split(/[?#]/)[0];
  if(local==='/'||local.startsWith('/p/'))continue;
  const candidates=path.extname(local)?[local]:[local+'.html',local.replace(/\/$/,'')+'/index.html'];let ok=false;for(const c of candidates){try{await fs.access(path.join(site,c));ok=true;break;}catch{}}if(ok)checked++;else broken.push(link);
 }
 const scripts=[...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(x=>x[1]).filter(x=>x.trim());
 for(const [i,script] of scripts.entries()){
  // JSON-LD is structured data, not executable JavaScript.
  try{new vm.Script(script,{filename:`${file}:inline-${i+1}`});}
  catch(e){try{JSON.parse(script);}catch{broken.push(`inline script syntax: ${e.message}`);}}
 }
 failures+=broken.length;
 inventory.push({file,links:links.length,inlineScripts:scripts.length,broken});
}
for(const file of (await fs.readdir(path.join(site,'api'))).filter(f=>f.endsWith('.js'))){const r=spawnSync(process.execPath,['--check',path.join(site,'api',file)],{encoding:'utf8'});if(r.status!==0){failures++;console.log(r.stderr);}}
console.log(JSON.stringify({inventory,localAssetsChecked:checked,failures},null,2));
process.exitCode=failures?1:0;
