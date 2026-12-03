import { db,body,noStore,rateLimit,clientIp,setupPending } from './_util.js';
import { ownerAuthorized } from './_intake.js';
import { policyInput,salesPlan,researchBusiness } from './_flowbrain.js';
export default async function handler(req,res){
  noStore(res);res.setHeader('Referrer-Policy','no-referrer');
  if(!['GET','POST'].includes(req.method))return res.status(405).json({error:'Method not allowed.'});
  if(!ownerAuthorized(req)){
    // Same failed-PIN budget as the owner console (api/owner.js) so this endpoint cannot be used to guess the PIN.
    if(!rateLimit(`owner:${clientIp(req)}`,10,10*60*1000))return res.status(429).json({error:'Too many attempts. Please wait a few minutes and try again.'});
    return res.status(401).json({error:'Owner access required. Representatives cannot change approved claims or pricing.'});
  }
  if(process.env.FLOWBRAIN_ENABLED!=='true')return res.status(503).json({error:'FlowBrain is awaiting isolated preview verification.'});
  if(!rateLimit(`flowbrain:${clientIp(req)}`,10,60000))return res.status(429).json({error:'Please wait before requesting more research.'});
  try{
    const sql=db();
    if(req.method==='GET'){const [policy]=await sql`SELECT policy,approved_at FROM vr_flowbrain_policy ORDER BY id DESC LIMIT 1`;return res.status(200).json({policy:policy?.policy||null,approved_at:policy?.approved_at||null,ai_connected:Boolean(process.env.OPENAI_API_KEY)});}
    let input;try{input=body(req);if(!input||typeof input!=='object'||Array.isArray(input))throw Error();}catch{return res.status(400).json({error:'Invalid request.'});}
    if(input.action==='approve_policy'){
      let policy;try{policy=policyInput(input.policy);}catch(e){return res.status(400).json({error:e.message});}
      const [saved]=await sql`INSERT INTO vr_flowbrain_policy(policy) VALUES(${JSON.stringify(policy)}::jsonb) RETURNING id,approved_at`;
      return res.status(200).json({ok:true,policy_id:saved.id,approved_at:saved.approved_at});
    }
    if(input.action==='research'){
      try{return res.status(200).json(await researchBusiness(input));}catch(e){return res.status(e.status||400).json({error:e.message});}
    }
    if(input.action==='plan'){
      const [record]=await sql`SELECT policy FROM vr_flowbrain_policy ORDER BY id DESC LIMIT 1`;
      try{return res.status(200).json(salesPlan(input,record?.policy));}catch(e){return res.status(400).json({error:e.message});}
    }
    return res.status(400).json({error:'Choose a supported action.'});
  }catch(e){if(setupPending(e))return res.status(503).json({error:'FlowBrain storage is awaiting isolated setup.'});console.error('[flowbrain]',e.code||e.name);return res.status(500).json({error:'Unable to process FlowBrain request.'});}
}
