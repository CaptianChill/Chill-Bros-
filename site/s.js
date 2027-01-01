
window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};
const $=q=>document.querySelector(q),ev=n=>va('event',{name:n});
document.addEventListener('click',e=>{const a=e.target.closest('a');if(!a)return;if(a.href.startsWith('tel:'))ev('Call tap');else if(a.href.includes('google.com/maps'))ev('Directions tap')});
const mb=$('#mb');if(mb)mb.onclick=()=>{const o=$('.links').classList.toggle('open');mb.setAttribute('aria-expanded',o);mb.textContent=o?'Close':'Menu'};
// dated blocks hide themselves once they are over
const now=Date.now();document.querySelectorAll('[data-until]').forEach(x=>{x.hidden=now>=Date.parse(x.dataset.until)});document.querySelectorAll('[data-from]').forEach(x=>{x.hidden=now<Date.parse(x.dataset.from)});
// reservation planner: nothing typed here leaves the phone
const f=$('#plan');if(f){const d=f.date,n=new Date();d.min=new Date(n-n.getTimezoneOffset()*6e4).toISOString().slice(0,10);
f.onsubmit=e=>{e.preventDefault();const t=new Date(f.date.value+'T'+f.time.value),w=t.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'}),h=t.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
$('#say').textContent=`"Hi, this is ${f.who.value.trim()}. I'd like a VIP table on ${w} at ${h} for ${f.size.value}. It's for ${f.what.value}."`;
const p=x=>String(x).padStart(2,'0'),z=x=>`${x.getFullYear()}${p(x.getMonth()+1)}${p(x.getDate())}T${p(x.getHours())}${p(x.getMinutes())}00`,e2=new Date(+t+72e5);
const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Godfathers//EN','BEGIN:VEVENT','UID:'+Date.now()+'@godfathers','DTSTAMP:'+new Date().toISOString().replace(/[-:]|\.\d+/g,''),'DTSTART:'+z(t),'DTEND:'+z(e2),"SUMMARY:The Godfathers' Social Club (call to confirm)",'LOCATION:9500 Perrin Beitel\, San Antonio\, TX 78217','DESCRIPTION:Confirm your table: 210-367-5793. 21+ with valid ID.','END:VEVENT','END:VCALENDAR'].join('\r\n');
$('#ics').href=URL.createObjectURL(new Blob([ics],{type:'text/calendar'}));$('#done').hidden=false;$('#done').focus();ev('Table plan')}}
// header line appears once the page moves
const tb=$('.top'),sc=()=>tb.classList.toggle('on',scrollY>8);addEventListener('scroll',sc,{passive:true});sc();
// slow gold embers over the hero; stops when off screen or when motion is turned down
const cv=$('#embers');if(cv&&!matchMedia('(prefers-reduced-motion:reduce)').matches){const x=cv.getContext('2d');let W,H,on=false,raf;const size=()=>{const d=Math.min(devicePixelRatio,2);W=cv.clientWidth;H=cv.clientHeight;cv.width=W*d;cv.height=H*d;x.setTransform(d,0,0,d,0,0)};size();addEventListener('resize',size);
const P=Array.from({length:W<600?16:34},()=>({x:Math.random(),y:Math.random(),r:.6+Math.random()*1.6,v:.00025+Math.random()*.0005,p:Math.random()*6.3}));
const draw=t=>{x.clearRect(0,0,W,H);for(const q of P){q.y-=q.v;if(q.y<-.02){q.y=1.02;q.x=Math.random()}x.globalAlpha=(.25+.6*Math.abs(Math.sin(t/900+q.p)))*Math.min(1,q.y*4);x.fillStyle='#ffdf8a';x.beginPath();x.arc((q.x+Math.sin(t/4000+q.p)*.012)*W,q.y*H,q.r,0,6.3);x.fill()}if(on)raf=requestAnimationFrame(draw)};
new IntersectionObserver(e=>{const v=e[0].isIntersecting;if(v&&!on){on=true;raf=requestAnimationFrame(draw)}else if(!v){on=false;cancelAnimationFrame(raf)}}).observe(cv)}
// install
let ask;const ib=$('#install'),ih=$('#ioshint');window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;if(ib)ib.hidden=false});if(ib)ib.onclick=()=>{ask&&ask.prompt();ev('Install tap')};
if(ih&&/iPhone|iPad/.test(navigator.userAgent)&&!navigator.standalone)ih.hidden=false;
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('/sw.js');
