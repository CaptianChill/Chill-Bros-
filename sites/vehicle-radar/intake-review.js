async function load(){
  const status=document.getElementById('status'),records=document.getElementById('records'),pin=sessionStorage.getItem('vr_pin');
  if(!pin){status.textContent='Sign in on the owner console first.';return;}
  status.textContent='Loading...';records.replaceChildren();
  try{const response=await fetch('/api/intake',{headers:{'x-admin-pin':pin}}),data=await response.json();if(!response.ok)throw Error(data.error||'Unable to load records.');
    for(const record of data.records){const article=document.createElement('article'),title=document.createElement('h2'),meta=document.createElement('p'),list=document.createElement('dl');title.textContent=record.form_id;meta.textContent=`Receipt ${record.id} · Account ${record.buyer_id??'Internal owner'} · ${record.status} · ${new Date(record.created_at).toLocaleString()}`;for(const [key,value]of Object.entries(record.answers)){const term=document.createElement('dt'),answer=document.createElement('dd');term.textContent=key.replaceAll('_',' ');answer.textContent=value||'Not supplied';list.append(term,answer);}article.append(title,meta,list);records.append(article);}status.textContent=`${data.records.length} submitted records.`;
  }catch(e){status.textContent=e.message;}
}
document.getElementById('refresh').addEventListener('click',load);load();
