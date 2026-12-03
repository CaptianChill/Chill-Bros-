const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
// Strip private tokens from the address immediately; keep only in this tab's memory.
const token = params.get('t') || '';
if (token) { params.delete('t'); history.replaceState(null,'',location.pathname+(params.size?'?'+params:'')); }
const pin = token ? '' : sessionStorage.getItem('vr_pin') || '';
const owner = Boolean(pin && !token);
const headers = token ? {'x-portal-token':token} : {'x-admin-pin':pin};
let forms = [], current, submissionKey = crypto.randomUUID();
const drafts = new Map(); // Never put customer answers or tokens in persistent storage.
function capture() { if(current) drafts.set(current.id,Object.fromEntries(new FormData($('intake-form')))); }
function render(id) {
  capture(); current = forms.find(f=>f.id===id) || forms[0];
  submissionKey = crypto.randomUUID(); $('fields').replaceChildren(); $('intro').replaceChildren(); $('receipt').textContent='';
  const title = document.createElement('h1'); title.textContent=current.title;
  const purpose = document.createElement('p'); purpose.textContent=current.purpose;
  const meta = document.createElement('p'); meta.textContent=`${current.documentId} · Revision ${current.version}. Required fields are marked *.`;
  $('intro').append(title,purpose,meta);
  if(current.legalReview){const warning=document.createElement('p');warning.className='notice';warning.textContent='Attorney review draft. This schedule is not an approved agreement. Record the approved agreement reference before using it commercially.';$('intro').append(warning);}
  for(const section of current.sections){
    const fieldset=document.createElement('fieldset'),legend=document.createElement('legend'); legend.textContent=section.title;fieldset.append(legend);
    for(const field of section.fields){const label=document.createElement('label'),input=document.createElement('textarea');input.id=field.id;input.name=field.id;input.required=field.required;input.maxLength=field.maxLength;input.value=drafts.get(current.id)?.[field.id]||'';label.htmlFor=field.id;label.textContent=field.label+(field.required?' *':'');fieldset.append(label,input);}
    $('fields').append(fieldset);
  }
  $('submit').disabled=!token&&!owner;
  $('status').textContent=token||owner?'Answers stay in this tab until you submit. Save the receipt reference after submission.':'Private account access is required to submit. You may inspect the full forms here.';
}
async function start(){
  try{const response=await fetch('/forms/catalog.json');if(!response.ok)throw Error('Forms are unavailable.');const data=await response.json();forms=data.forms.filter(f=>owner?f.group==='company':f.group!=='company');$('form-choice').replaceChildren();for(const f of forms){const option=document.createElement('option');option.value=f.id;option.textContent=f.title;$('form-choice').append(option);}const selected=forms.find(f=>f.id===params.get('form'))||forms[0];$('form-choice').value=selected.id;render(selected.id);}
  catch(e){$('status').textContent=e.message;$('submit').disabled=true;}
}
$('form-choice').addEventListener('change',()=>render($('form-choice').value));
$('intake-form').addEventListener('submit',async event=>{
  event.preventDefault();if(!current||!event.target.reportValidity())return;
  $('submit').disabled=true;$('status').textContent='Saving securely...';
  try{const response=await fetch('/api/intake',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({form_id:current.id,version:current.version,submission_key:submissionKey,answers:Object.fromEntries(new FormData(event.target))})});const data=await response.json();if(!response.ok)throw Error(data.error||'Unable to save.');$('receipt').textContent=`Saved for review. Receipt ${data.record.id}, ${new Date(data.record.created_at).toLocaleString()}. This is not approval, a charge or a completed signature process.`;$('status').textContent='Submission saved.';submissionKey=crypto.randomUUID();}
  catch(e){$('status').textContent=e.message+' Your answers remain on this page.';}
  finally{$('submit').disabled=false;}
});
start();
