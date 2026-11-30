// BookedUp (powered by Chill Pros) shop software plans. DRAFT prices for the owner to edit: change them here and redeploy.
// The plan picked during shop setup is recorded on the shop. Nothing bills automatically yet.
export const PLANS = Object.freeze([
  { id: 'starter', name: 'Starter', price_month: 99, setup_fee: 0,
    blurb: 'Leads and quotes for a one-bay shop.',
    modules: ['customers', 'estimates'],
    includes: ['Private lead portal', 'Customer list', 'Online estimates with customer approval', 'Email support'] },
  { id: 'pro', name: 'Pro', price_month: 199, setup_fee: 149,
    blurb: 'The full loop, from lead to paid invoice.',
    modules: ['customers', 'estimates', 'jobs', 'invoices'],
    includes: ['Everything in Starter', 'Job board and calendar', 'Customer self-booking', 'Invoices and payment tracking', 'Text and email updates to customers'] },
  { id: 'performance', name: 'Performance', price_month: 349, setup_fee: 299,
    blurb: 'For busy multi-bay shops that want the numbers.',
    modules: ['customers', 'estimates', 'jobs', 'invoices', 'reports'],
    includes: ['Everything in Pro', 'Reports and money dashboard', 'Multiple bays per time slot', 'Priority setup and phone support'] },
]);
export const planById = (id) => PLANS.find((p) => p.id === id) || null;
