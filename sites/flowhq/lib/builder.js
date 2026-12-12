// FlowBuilt Website Builder: the same chat-and-samples process used to build V Performance and the towing sample.
// Owner chats; Claude replies and drops complete single-file HTML drafts the owner opens, compares and picks.
// Key: ANTHROPIC_API_KEY (Vercel env). Model: FLOWHQ_BUILDER_MODEL (default claude-sonnet-5-5).
import { q, one } from './db.js';

export const BUILDER_SCHEMA = `
CREATE TABLE IF NOT EXISTS builder_projects(id serial PRIMARY KEY,title text NOT NULL,client_id integer,stage text NOT NULL DEFAULT 'intake',brief text NOT NULL DEFAULT '{}',picked integer,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS builder_messages(id serial PRIMARY KEY,project_id integer NOT NULL REFERENCES builder_projects(id) ON DELETE CASCADE,role text NOT NULL,content text NOT NULL,created_at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS builder_drafts(id serial PRIMARY KEY,project_id integer NOT NULL REFERENCES builder_projects(id) ON DELETE CASCADE,message_id integer,label text NOT NULL,html text NOT NULL,created_at timestamptz DEFAULT now());
`;

export const STAGES = ['intake', 'options', 'refine', 'final', 'launched'];

const SYSTEM = `CUSTOMER PRIVACY: Never include the FlowBuilt owner name, personal biography or private contact information in generated customer sites or drafts. Use FlowBuilt team.
You are FlowBuilt's website builder, working with the FlowBuilt owner to build a website for one of his service-business clients. Work the way the owner builds sites with you: short plain-English messages, then real samples he can open.

THE PROCESS (move one step at a time, say which step you're on):
1. Intake. Collect: business name, trade, city and service area, services, what makes them different, their vision and must-haves, brand colors or "pick for me", logo (the owner may attach it), contact phone/email, hours, licenses, real reviews if any, and what they want customers to DO (call, text, book, request a quote, pay). Ask only for what's missing, at most 5 questions at a time. Also note what FlowBuilt can improve for them (booking, quotes, follow-up, reviews, leads).
2. Three options. Make 3 clearly different directions (layout, type and color), each a complete single-file HTML page. Every option must be phone-first and laptop-friendly, include a light/dark (day/night) toggle, a sticky call/text bar on phones, a quote or booking form, services, service area, FAQ and a strong call to action.
3. Refine. When the owner picks one, apply their changes and return the updated full page. Keep what they liked.
4. Final. Produce the polished final page, then list a launch checklist (domain, form alerts, Google profile, analytics, legal footer).

RULES
- Use only facts the owner gives you. Never invent reviews, awards, years in business, license numbers, prices or guarantees. Use clearly marked placeholders like [Add license #] instead.
- No real third-party trademarks or logos except the client's own. Images: CSS shapes, gradients, inline SVG icons only (no external image URLs). Fonts: system font stacks only.
- Each page is fully self-contained: inline <style> and <script>, no external requests, forms use onsubmit with preventDefault and show a "Request received" message.
- Accessible: real labels, good contrast, 44px tap targets.

OUTPUT FORMAT
Write your message first (short). Then for each sample:
### Draft: <short label, e.g. "Option A · Bold Texas">
\`\`\`html
<!doctype html>...complete page...
\`\`\`
Only include drafts when you're producing or changing a page.`;

export async function project(id) { return one('SELECT * FROM builder_projects WHERE id=$1', id); }

export async function view(id) {
  const p = await project(id);
  if (!p) return null;
  const [messages, drafts] = await Promise.all([
    q('SELECT id,role,content,created_at FROM builder_messages WHERE project_id=$1 ORDER BY id', id),
    q('SELECT id,message_id,label,created_at FROM builder_drafts WHERE project_id=$1 ORDER BY id', id)]);
  return { project: p, messages: messages.map(m => ({ ...m, content: m.role === 'assistant' ? stripDrafts(m.content) : m.content })), drafts };
}

const stripDrafts = t => t.replace(/###\s*Draft:[^\n]*\n```html[\s\S]*?```/g, '').trim();

export function extractDrafts(text) {
  const out = [];
  const re = /###\s*Draft:\s*([^\n]+)\n```html\n?([\s\S]*?)```/g;
  let m;
  while ((m = re.exec(text))) out.push({ label: m[1].trim().slice(0, 120), html: m[2].trim() });
  return out;
}

export async function send(id, text, logo) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw Object.assign(Error('Add ANTHROPIC_API_KEY in Vercel (FlowBuilt project → Settings → Environment Variables) to turn on the builder.'), { status: 503 });
  const p = await project(id);
  if (!p) throw Object.assign(Error('Project not found.'), { status: 404 });
  await q('INSERT INTO builder_messages(project_id,role,content) VALUES($1,$2,$3)', id, 'user', text);
  const history = await q('SELECT role,content FROM builder_messages WHERE project_id=$1 ORDER BY id', id);
  // Keep the newest full drafts; older assistant turns are sent without their HTML to save tokens.
  const lastDraftTurn = history.map(m => m.role).lastIndexOf('assistant');
  const messages = history.map((m, i) => ({ role: m.role, content: m.role === 'assistant' && i !== lastDraftTurn ? stripDrafts(m.content) || '(samples sent)' : m.content }));
  if (logo) {
    const [, type, data] = logo.match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/) || [];
    if (type) messages[messages.length - 1] = { role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: type, data } }, { type: 'text', text: text + '\n\n(Attached: the client\'s logo. Match the site\'s colors to it.)' }] };
  }
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: process.env.FLOWHQ_BUILDER_MODEL || 'claude-sonnet-5-5', max_tokens: 32000, system: SYSTEM + `\n\nProject: ${p.title}. Current step: ${p.stage}.`, messages }),
    signal: AbortSignal.timeout(280000),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(Error('Claude: ' + (data.error?.message || r.status)), { status: 502 });
  const reply = (data.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n');
  const { id: messageId } = await one('INSERT INTO builder_messages(project_id,role,content) VALUES($1,$2,$3) RETURNING id', id, 'assistant', reply);
  const drafts = extractDrafts(reply);
  for (const d of drafts) await q('INSERT INTO builder_drafts(project_id,message_id,label,html) VALUES($1,$2,$3,$4)', id, messageId, d.label, d.html);
  const stage = drafts.length >= 2 && p.stage === 'intake' ? 'options' : drafts.length && p.stage === 'options' && p.picked ? 'refine' : p.stage;
  await q('UPDATE builder_projects SET stage=$1,updated_at=now() WHERE id=$2', stage, id);
  return view(id);
}
