import {publicOrigin,publicServiceLimit,speechText,receptionistSpeech} from '@/lib/chillbros/public-receptionist';
export const runtime='nodejs';export const maxDuration=30;
export async function POST(request:Request){
 if(!publicOrigin(request))return new Response(null,{status:403});
 try{
  const raw=await request.text();if(raw.length>6000)return new Response(null,{status:413});
  const body=JSON.parse(raw),text=typeof body.token==='string'?speechText(body.token):null;
  if(!text)return Response.json({error:'Ask the receptionist for a fresh answer first.'},{status:400});
  if(!await publicServiceLimit(request,'speech'))return Response.json({error:'Voice limit reached. The answer is available as text.'},{status:429});
  const audio=await receptionistSpeech(text);if(!audio?.body)return Response.json({error:'Voice is temporarily unavailable. The answer is available as text.'},{status:503});
  return new Response(audio.body,{headers:{'Content-Type':'audio/mpeg','Cache-Control':'no-store','X-Chill-Voice':'receptionist-elevenlabs'}});
 }catch{return Response.json({error:'Voice could not play. The answer is available as text.'},{status:503});}
}
