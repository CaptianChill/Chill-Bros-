const usd=cents=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
for(const mount of document.querySelectorAll('[data-b2b-pricing]')){
  mount.textContent='Loading research packages…';
  try{
    const response=await fetch('/site/b2b-prospect-pricing.json',{cache:'no-cache'});
    if(!response.ok)throw Error('Catalog unavailable');
    const catalog=await response.json();
    if(!Array.isArray(catalog.packages)||!catalog.packages.length)throw Error('Invalid catalog');
    const table=document.createElement('table'),head=table.createTHead().insertRow();
    for(const label of ['Package','Total','Upfront','Delivery target']){const th=document.createElement('th');th.scope='col';th.textContent=label;head.append(th);}
    const body=table.createTBody();
    for(const p of catalog.packages){
      if(!Number.isSafeInteger(p.priceCents)||p.priceCents<=0||!Number.isSafeInteger(p.quantity)||p.quantity<=0)throw Error('Invalid package');
      const row=body.insertRow();
      for(const value of [p.quantity+' '+p.name,usd(p.priceCents),usd(p.priceCents<12000?p.priceCents:Math.round(p.priceCents/2)),p.deliveryBusinessDays+' business day(s)'])row.insertCell().textContent=value;
    }
    mount.replaceChildren(table);
  }catch{mount.textContent='Pricing is temporarily unavailable. Request a written quote before paying.';}
}
