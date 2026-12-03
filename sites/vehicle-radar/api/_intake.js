import crypto from 'node:crypto';
import catalog from '../forms/catalog.json' with { type: 'json' };

export const FORMS = catalog.forms;
export function ownerAuthorized(req) {
  const expected = process.env.ADMIN_PIN;
  const received = req.headers['x-admin-pin'];
  return Boolean(expected && typeof received === 'string' && crypto.timingSafeEqual(
    crypto.createHash('sha256').update(expected).digest(), crypto.createHash('sha256').update(received).digest()));
}
export function validateSubmission(input, owner = false) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('Invalid request.');
  const form = FORMS.find(f => f.id === input.form_id);
  if (!form || (!owner && form.group === 'company')) throw Error('Choose an available form.');
  if (input.version !== form.version) throw Error('This form has changed. Reload before submitting.');
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(input.submission_key || '')) throw Error('Missing submission reference. Reload this form.');
  if (!input.answers || typeof input.answers !== 'object' || Array.isArray(input.answers)) throw Error('Enter the form answers.');
  const allowed = new Map(form.sections.flatMap(s => s.fields).map(f => [f.id, f]));
  if (Object.keys(input.answers).some(k => !allowed.has(k))) throw Error('Unknown form field.');
  const answers = {};
  for (const [key, field] of allowed) {
    const value = input.answers[key];
    if (value !== undefined && typeof value !== 'string') throw Error(`Invalid answer: ${field.label}`);
    const text = (value || '').trim();
    if (text.length > field.maxLength) throw Error(`Answer too long: ${field.label}`);
    if (field.required && !text) throw Error(`Required: ${field.label}`);
    answers[key] = text;
  }
  if (JSON.stringify(answers).length > 60000) throw Error('This submission is too large.');
  return {form, answers};
}
