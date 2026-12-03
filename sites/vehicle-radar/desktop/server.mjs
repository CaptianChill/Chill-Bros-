import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,scryptSync,timingSafeEqual,createHash} from 'node:crypto';
import {readFileSync,mkdirSync,existsSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {FORMS,validateSubmission} from '../api/_intake.js';
import {policyInput,salesPlan} from '../api/_flowbrain.js';
import {localResearch} from './local-ai.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const hash=x=>createHash('sha256').update(x).digest('hex');
const secret=()=>randomBytes(32).toString('base64url');
const clean=(x,n=1000)=>typeof x==='string'?x.trim().slice(0,n):'';
const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
// Validators throw plain Errors with user-facing text; give them a 400 so the message reaches the screen.
const checked=fn=>{try{return fn();}catch(e){if(e.status)throw e;fail(400,e.message);}};
export function createApp({dbPath=path.join(here,'data','flowhq.sqlite'),port=47842}={}){
 if(dbPath!==':memory:')mkdirSync(path.dirname(dbPath),{recursive:true});
 const db=new DatabaseSync(dbPath);db.exec(`PRAGMA foreign_keys=ON;PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,salt TEXT NOT NULL,password_hash TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN('owner','rep','client')),client_id INTEGER,active INTEGER NOT NULL DEFAULT 1);
 CREATE TABLE IF NOT EXISTS clients(id INTEGER PRIMARY KEY,name TEXT NOT NULL,rep_id INTEGER REFERENCES users(id),status TEXT NOT NULL DEFAULT 'prospect',updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,user_id INTEGER REFERENCES users(id),expires_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS invites(token_hash TEXT PRIMARY KEY,role TEXT NOT NULL,client_id INTEGER REFERENCES clients(id),email TEXT NOT NULL,expires_at INTEGER NOT NULL,used_at TEXT);
 CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY,client_id INTEGER NOT NULL REFERENCES clients(id),sender_id INTEGER NOT NULL REFERENCES users(id),target TEXT NOT NULL,subject TEXT NOT NULL,body TEXT NOT NULL,approval INTEGER NOT NULL DEFAULT 0,decision TEXT NOT NULL DEFAULT 'pending',created_at TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS message_views(message_id INTEGER REFERENCES messages(id),user_id INTEGER REFERENCES users(id),created_at TEXT DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(message_id,user_id));
 CREATE TABLE IF NOT EXISTS intakes(id INTEGER PRIMARY KEY,client_id INTEGER REFERENCES clients(id),user_id INTEGER REFERENCES users(id),form_id TEXT NOT NULL,version TEXT NOT NULL,answers TEXT NOT NULL,nonce TEXT NOT NULL,created_at TEXT DEFAULT CURRENT_TIMESTAMP,UNIQUE(user_id,nonce));
 CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,client_id INTEGER REFERENCES clients(id),kind TEXT NOT NULL,subject TEXT NOT NULL,attention INTEGER NOT NULL DEFAULT 0,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS preferences(user_id INTEGER PRIMARY KEY REFERENCES users(id),seen_event INTEGER NOT NULL DEFAULT 0,notify_open INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS policies(id INTEGER PRIMARY KEY,policy TEXT NOT NULL,created_at TEXT DEFAULT CURRENT_TIMESTAMP);`);
 const get=(sql,...v)=>db.prepare(sql).get(...v),all=(sql,...v)=>db.prepare(sql).all(...v),run=(sql,...v)=>db.prepare(sql).run(...v);
 const setupToken=secret(),loginAttempts=new Map();let aiBusy=false;
 function event(client,kind,subject,attention=0){run('INSERT INTO events(client_id,kind,subject,attention) VALUES(?,?,?,?)',client,kind,subject,attention);}
 function canClient(user,id){return user.role==='owner'||(user.role==='client'?user.client_id===id:Boolean(get('SELECT id FROM clients WHERE id=? AND rep_id=?',id,user.id)));}
 function requireClient(user,id){if(!Number.isSafeInteger(id)||!canClient(user,id))fail(404,'Account not found.');return get('SELECT * FROM clients WHERE id=?',id)||fail(404,'Account not found.');}
 function visibleMessage(user,m){return user.role==='owner'||(canClient(user,m.client_id)&&(m.sender_id===user.id||m.target===user.role||user.role==='rep'&&m.target==='client'));}
 function owner(user){if(user.role!=='owner')fail(403,'Owner access required.');}
 function createUser(email,name,password,role,client){
   email=clean(email,160).toLowerCase();name=clean(name,120);if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!name||typeof password!=='string'||password.length<12||password.length>128)fail(400,'Enter a name, valid email and password of 12 to 128 characters.');
   const salt=randomBytes(16).toString('hex'),digest=scryptSync(password,salt,64).toString('hex');
   if(get('SELECT id FROM users WHERE email=?',email))fail(409,'That email already has an account.');
   const id=Number(run('INSERT INTO users(email,name,salt,password_hash,role,client_id) VALUES(?,?,?,?,?,?)',email,name,salt,digest,role,client).lastInsertRowid);
   run('INSERT INTO preferences(user_id) VALUES(?)',id);return id;
 }
 function session(res,id){const token=secret();run('INSERT INTO sessions VALUES(?,?,?)',hash(token),id,Date.now()+8*3600000);res.setHeader('Set-Cookie',`flowhq_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800`);}
 const server=http.createServer(async(req,res)=>{
   const host=req.headers.host,allowed=new Set([`127.0.0.1:${port}`,`localhost:${port}`]);
   res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');
   res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
   const json=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
   try{
    if(!allowed.has(host))fail(403,'Unrecognized host.');
    const url=new URL(req.url,`http://${host}`);
    if(!url.pathname.startsWith('/api/')){
      if(req.method!=='GET')fail(405,'Method not allowed.');
      const names={'/':'app.html','/app.js':'app.js','/app.css':'app.css'};const file=names[url.pathname];if(!file)fail(404,'Page not found.');
      res.writeHead(200,{'Content-Type':file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.js')?'text/javascript':'text/css'});res.end(readFileSync(path.join(here,file)));return;
    }
    if(!['GET','POST'].includes(req.method))fail(405,'Method not allowed.');
    if(req.method==='POST'&&req.headers.origin!==`http://${host}`)fail(403,'Open this request from FlowHQ.');
    let b={};if(req.method==='POST'){
      if(!String(req.headers['content-type']).startsWith('application/json'))fail(415,'JSON required.');
      let text='';for await(const chunk of req){text+=chunk;if(Buffer.byteLength(text)>80000)fail(413,'Request is too large.');}
      try{b=JSON.parse(text);}catch{fail(400,'Invalid request.');}if(!b||typeof b!=='object'||Array.isArray(b))fail(400,'Invalid request.');
    }
    const ready=Boolean(get("SELECT id FROM users WHERE role='owner'"));
    if(url.pathname==='/api/auth/status'&&req.method==='GET')return json(200,{setup_required:!ready});
    if(url.pathname==='/api/auth/setup'&&req.method==='POST'){
      if(ready)fail(409,'Owner account already exists.');if(typeof b.setup_token!=='string'||hash(b.setup_token)!==hash(setupToken))fail(403,'Use the private first-run setup link.');
      const id=createUser(b.email,b.name,b.password,'owner',null);session(res,id);return json(200,{ok:true});
    }
    if(url.pathname==='/api/auth/join'&&req.method==='POST'){
      const invite=get('SELECT * FROM invites WHERE token_hash=? AND used_at IS NULL AND expires_at>?',hash(String(b.token||'')),Date.now());
      if(!invite)fail(401,'This invitation is invalid or expired.');
      db.exec('BEGIN IMMEDIATE');try{const id=createUser(invite.email,b.name,b.password,invite.role,invite.client_id);run('UPDATE invites SET used_at=CURRENT_TIMESTAMP WHERE token_hash=?',invite.token_hash);db.exec('COMMIT');session(res,id);return json(200,{ok:true});}catch(e){db.exec('ROLLBACK');throw e;}
    }
    if(url.pathname==='/api/auth/login'&&req.method==='POST'){
      const key=clean(b.email,160).toLowerCase(),attemptKey=req.socket.remoteAddress+':'+key,attempts=(loginAttempts.get(attemptKey)||[]).filter(t=>t>Date.now()-600000);
      if(attempts.length>=10)fail(429,'Too many sign-in attempts. Try again in 10 minutes.');attempts.push(Date.now());loginAttempts.set(attemptKey,attempts);if(loginAttempts.size>1000)loginAttempts.delete(loginAttempts.keys().next().value);
      if(typeof b.password!=='string'||b.password.length>128)fail(401,'Email or password is incorrect.');
      const u=get('SELECT * FROM users WHERE email=? AND active=1',key);const digest=scryptSync(b.password,u?.salt||'invalid-user-salt',64);
      if(!u||!timingSafeEqual(digest,Buffer.from(u.password_hash,'hex')))fail(401,'Email or password is incorrect.');loginAttempts.delete(attemptKey);session(res,u.id);return json(200,{ok:true});
    }
    const cookie=String(req.headers.cookie||'').match(/(?:^|;\s*)flowhq_session=([A-Za-z0-9_-]+)/)?.[1];
    const user=cookie?get('SELECT u.id,u.name,u.email,u.role,u.client_id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND u.active=1',hash(cookie),Date.now()):null;
    if(!user)fail(401,'Sign in to FlowHQ.');
    if(url.pathname==='/api/auth/logout'&&req.method==='POST'){run('DELETE FROM sessions WHERE token_hash=?',hash(cookie));res.setHeader('Set-Cookie','flowhq_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');return json(200,{ok:true});}
    if(url.pathname==='/api/dashboard'&&req.method==='GET'){
      const clients=user.role==='owner'?all('SELECT * FROM clients ORDER BY id DESC'):user.role==='rep'?all('SELECT * FROM clients WHERE rep_id=? ORDER BY id DESC',user.id):all('SELECT * FROM clients WHERE id=?',user.client_id);
      const events=all('SELECT * FROM events ORDER BY id DESC LIMIT 500').filter(e=>e.client_id===null?user.role==='owner':canClient(user,e.client_id)).slice(0,50);
      const pref=get('SELECT * FROM preferences WHERE user_id=?',user.id);
      const reps=user.role==='owner'?all("SELECT id,name,email,active FROM users WHERE role='rep'"):[];
      return json(200,{user,clients,events,preferences:pref,reps,notification_count:events.filter(e=>e.id>pref.seen_event&&e.attention).length,local_review:true});
    }
    if(url.pathname==='/api/preferences'&&req.method==='POST'){
      const latest=get('SELECT coalesce(max(id),0) id FROM events').id;
      run('UPDATE preferences SET seen_event=?,notify_open=? WHERE user_id=?',b.mark_seen?latest:get('SELECT seen_event FROM preferences WHERE user_id=?',user.id).seen_event,b.notify_open===true?1:0,user.id);return json(200,{ok:true});
    }
    if(url.pathname==='/api/clients'&&req.method==='POST'){
      owner(user);const name=clean(b.name,160);if(!name)fail(400,'Enter the business name.');
      const rep=Number(b.rep_id)||null;if(rep&&!get("SELECT id FROM users WHERE id=? AND role='rep' AND active=1",rep))fail(400,'Choose an active salesperson.');
      const id=Number(run('INSERT INTO clients(name,rep_id) VALUES(?,?)',name,rep).lastInsertRowid);event(id,'client_created',`New account: ${name}`);return json(200,{id});
    }
    if(url.pathname==='/api/client/status'&&req.method==='POST'){
      owner(user);const c=requireClient(user,Number(b.client_id)),order=['prospect','intake','review','approved','onboarding','launch_ready'];
      if(!order.includes(b.status)&&b.status!=='cancelled')fail(400,'Choose a valid stage.');
      if(b.status!=='cancelled'&&order.indexOf(b.status)!==order.indexOf(c.status)+1)fail(409,'Move one stage at a time after its checks pass.');
      if(!clean(b.evidence,1500))fail(400,'Record the evidence supporting this stage change.');
      if(b.status==='review'&&!get('SELECT id FROM intakes WHERE client_id=?',c.id))fail(409,'A customer intake must be submitted before review.');
      if(b.status==='approved'&&!get("SELECT id FROM messages WHERE client_id=? AND approval=1 AND decision='approved'",c.id))fail(409,'A recipient approval is required.');
      run('UPDATE clients SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?',b.status,c.id);event(c.id,'stage_changed',`${c.name}: ${b.status}. ${clean(b.evidence,1500)}`);return json(200,{ok:true});
    }
    if(url.pathname==='/api/invites'&&req.method==='POST'){
      owner(user);if(!['rep','client'].includes(b.role))fail(400,'Choose salesperson or client access.');
      const email=clean(b.email,160).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail(400,'Enter the intended recipient email.');
      const client=b.role==='client'?Number(b.client_id):null;if(client)requireClient(user,client);if(b.role==='client'&&!client)fail(400,'Choose an account.');
      const token=secret();run('INSERT INTO invites VALUES(?,?,?,?,?,NULL)',hash(token),b.role,client,email,Date.now()+48*3600000);
      return json(200,{invitation:`http://${host}/#invite=${token}`,expires_in_hours:48,delivery:'Not sent. Copy and share through an authorized channel. Localhost links work only on this computer.'});
    }
    if(url.pathname==='/api/users/disable'&&req.method==='POST'){
      owner(user);const id=Number(b.user_id);if(id===user.id||!get('SELECT id FROM users WHERE id=?',id))fail(400,'Choose another account.');run('UPDATE users SET active=0 WHERE id=?',id);run('DELETE FROM sessions WHERE user_id=?',id);return json(200,{ok:true});
    }
    if(url.pathname==='/api/client'&&req.method==='GET'){
      const c=requireClient(user,Number(url.searchParams.get('id')));
      const messages=all('SELECT id,client_id,sender_id,target,subject,approval,decision,created_at FROM messages WHERE client_id=? ORDER BY id DESC',c.id).filter(m=>visibleMessage(user,m));
      const intakes=all('SELECT id,form_id,version,answers,created_at FROM intakes WHERE client_id=? ORDER BY id DESC',c.id).map(i=>({...i,answers:JSON.parse(i.answers)}));
      return json(200,{client:c,messages,intakes});
    }
    if(url.pathname==='/api/messages'&&req.method==='POST'){
      const c=requireClient(user,Number(b.client_id));const target=clean(b.target,10);
      if(!['owner','rep','client'].includes(target)||user.role==='client'&&target!=='owner'&&target!=='rep')fail(400,'Choose a permitted recipient.');
      const subject=clean(b.subject,160),text=clean(b.body,12000);if(!subject||!text)fail(400,'Enter a subject and message.');
      const approval=b.approval===true?1:0;if(approval&&user.role==='client')fail(403,'Only staff can request an approval.');
      const id=Number(run('INSERT INTO messages(client_id,sender_id,target,subject,body,approval) VALUES(?,?,?,?,?,?)',c.id,user.id,target,subject,text,approval).lastInsertRowid);
      event(c.id,approval?'approval_requested':'message_received',`${c.name}: ${approval?'approval requested':'new portal message'} - ${subject}`,1);return json(200,{id});
    }
    if(url.pathname==='/api/message'&&req.method==='GET'){
      const m=get('SELECT * FROM messages WHERE id=?',Number(url.searchParams.get('id')));if(!m||!visibleMessage(user,m))fail(404,'Message not found.');
      if(m.sender_id!==user.id&&m.target===user.role){const saved=run('INSERT OR IGNORE INTO message_views(message_id,user_id) VALUES(?,?)',m.id,user.id);if(saved.changes)event(m.client_id,'message_opened',`Portal message viewed by its ${user.role} recipient: ${m.subject}`);}
      return json(200,{message:m,can_decide:Boolean(m.approval&&m.target===user.role&&m.sender_id!==user.id&&m.decision==='pending')});
    }
    if(url.pathname==='/api/message/decision'&&req.method==='POST'){
      const m=get('SELECT * FROM messages WHERE id=?',Number(b.message_id));if(!m||!visibleMessage(user,m))fail(404,'Message not found.');
      if(!m.approval||m.target!==user.role||m.sender_id===user.id)fail(403,'Only the intended recipient can decide.');
      if(!['approved','declined'].includes(b.decision))fail(400,'Choose approve or decline.');
      const changed=run("UPDATE messages SET decision=? WHERE id=? AND decision='pending'",b.decision,m.id);if(!changed.changes)fail(409,'This request was already decided.');
      event(m.client_id,'approval_decision',`${m.subject}: ${b.decision}`,1);return json(200,{ok:true});
    }
    if(url.pathname==='/api/forms'&&req.method==='GET')return json(200,{forms:FORMS.filter(f=>user.role==='owner'||f.group!=='company')});
    if(url.pathname==='/api/intake'&&req.method==='POST'){
      const parsed=checked(()=>validateSubmission(b,user.role==='owner')),client=parsed.form.group==='company'?null:Number(b.client_id);
      if(client)requireClient(user,client);if(parsed.form.group!=='company'&&!client)fail(400,'Choose an account.');
      if(user.role==='rep')fail(403,'The customer must submit their own intake.');
      const answers=JSON.stringify(parsed.answers),previous=get('SELECT * FROM intakes WHERE user_id=? AND nonce=?',user.id,b.submission_key);
      if(previous){if(previous.answers!==answers||previous.form_id!==parsed.form.id||previous.client_id!==client)fail(409,'That reference was used for a different submission.');return json(200,{id:previous.id,duplicate:true});}
      const id=Number(run('INSERT INTO intakes(client_id,user_id,form_id,version,answers,nonce) VALUES(?,?,?,?,?,?)',client,user.id,parsed.form.id,parsed.form.version,answers,b.submission_key).lastInsertRowid);
      event(client,'intake_submitted',`${parsed.form.title} submitted for review`,1);return json(200,{id});
    }
    if(url.pathname==='/api/brain/policy'){
      if(req.method==='GET'){const p=get('SELECT policy FROM policies ORDER BY id DESC LIMIT 1');return json(200,{policy:p?JSON.parse(p.policy):null});}
      owner(user);const p=checked(()=>policyInput(b.policy));run('INSERT INTO policies(policy) VALUES(?)',JSON.stringify(p));return json(200,{ok:true});
    }
    if(url.pathname==='/api/brain/plan'&&req.method==='POST'){
      if(user.role==='client')fail(403,'Sales access required.');requireClient(user,Number(b.client_id));const p=get('SELECT policy FROM policies ORDER BY id DESC LIMIT 1');return json(200,checked(()=>salesPlan(b,p?JSON.parse(p.policy):null)));
    }
    if(url.pathname==='/api/brain/research'&&req.method==='POST'){
      if(user.role==='client')fail(403,'Sales access required.');requireClient(user,Number(b.client_id));if(aiBusy)fail(409,'The brain is working on another request. Please wait.');aiBusy=true;
      try{return json(200,await localResearch(b));}finally{aiBusy=false;}
    }
    fail(404,'Action not found.');
   }catch(e){if(!res.headersSent)json(e.status||400,{error:e.status?e.message:'Unable to complete this request. Check the entered details.'});}
 });
 return{server,db,setupToken,port,close:()=>new Promise(resolve=>server.close(()=>{db.close();resolve();}))};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const app=createApp();app.server.listen(app.port,'127.0.0.1',()=>{
  const owner=app.db.prepare("SELECT id FROM users WHERE role='owner'").get();
  const url=`http://127.0.0.1:${app.port}/`+(owner?'':`#setup=${app.setupToken}`);
  writeFileSync(path.join(here,'Open FlowHQ.url'),'[InternetShortcut]\nURL='+url+'\n');
  console.log('FlowHQ local review is running at http://127.0.0.1:'+app.port+'. Open the Open FlowHQ shortcut in this folder.');
 });
}
