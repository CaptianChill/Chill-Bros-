import {INDUSTRIES,TIERS,SUBSCRIPTIONS,quote,usd,PRICE_VERSION} from './industry-pricing.js';
for(const mount of document.querySelectorAll('[data-industry-pricing]')){
 const tier=mount.dataset.industryPricing;
 const select=document.createElement('select');select.setAttribute('aria-label','Select industry');
 select.append(new Option('Select your industry',''));
 for(const r of INDUSTRIES)select.append(new Option(r.name,r.id));
 select.append(new Option('Other industry — request a quote','other'));
 const result=document.createElement('div');result.setAttribute('aria-live','polite');
 const render=()=>{result.replaceChildren();if(!INDUSTRIES.some(r=>r.id===select.value)){result.textContent='Choose your industry for retail pricing. Other industries require a written quote.';return;}
 const table=document.createElement('table');const head=table.createTHead().insertRow();for(const label of ['Lead type','1','5','10','20']){const th=document.createElement('th');th.textContent=label;head.append(th);}
 const body=table.createTBody();for(const [key,label] of Object.entries(TIERS)){if(tier!=='all'&&tier!==key)continue;const row=body.insertRow();row.insertCell().textContent=label;for(const n of [1,5,10,20])row.insertCell().textContent=usd(quote(select.value,key,n).totalCents);}
 result.append(table);
 if(tier==='all'){const ul=document.createElement('ul');for(const p of SUBSCRIPTIONS){const li=document.createElement('li');li.textContent=p.name+' — '+usd(quote(select.value,p.tier,p.quantity).totalCents)+'/month, up to '+p.quantity+' '+TIERS[p.tier].toLowerCase()+'s';ul.append(li);}result.append(ul);}
 const note=document.createElement('p');note.textContent='Retail '+PRICE_VERSION+'. Pricing subject to verified availability, written scope and capacity. No charge is made here.';result.append(note);};
 select.addEventListener('change',render);mount.append(select,result);render();
}
