import {publicOrigin,publicServiceLimit,receptionistAnswer} from '@/lib/chillbros/public-receptionist';
export const runtime='nodejs';export const maxDuration=30;
const headers={'Cache-Control':'no-store'};
export async function POST(request:Request){
 if(!publicOrigin(request))return Response.json({error:'Open this from the Chill Pros website.'},{status:403,headers});
 try{
  if(Number(request.headers.get('content-length'))>8000)return Response.json({error:'Please keep your question brief.'},{status:413,headers});
  const raw=await request.text();if(raw.length>8000)return Response.json({error:'Please keep your question brief.'},{status:413,headers});
  const body=JSON.parse(raw),question=typeof body.question==='string'?body.question.trim().slice(0,600):'';
  if(!question)return Response.json({error:'Tell us what equipment needs help.'},{status:400,headers});
  if(!await publicServiceLimit(request,'reception'))return Response.json({error:'Please wait a few minutes, or call 210-816-1372 for help.'},{status:429,headers});
  const history=(Array.isArray(body.history)?body.history:[]).filter((m:unknown)=>m&&typeof m==='object'&&'role'in m&&'content'in m&&['user','assistant'].includes(String(m.role))&&typeof m.content==='string').slice(-6).map((m:{role:'user'|'assistant';content:string})=>({role:m.role,content:m.content.slice(0,600)}));
  return Response.json(await receptionistAnswer(question,history),{headers});
 }catch{return Response.json({error:'Our assistant is temporarily unavailable. Use the service guide or call 210-816-1372.'},{status:503,headers});}
}
