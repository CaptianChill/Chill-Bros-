// Owner-approved retail catalog, December 13, 2026. Existing accepted quote amounts remain stored on their customer records.
import {leadPlans} from '../public/site/industry-pricing.js';
import b2bCatalog from '../public/site/b2b-prospect-pricing.json' with {type:'json'};
const PREVIOUS_PLANS = [
  {
    "id": "gcheck",
    "group": "google",
    "name": "Free preliminary Google check",
    "setup": 0,
    "monthly": 0,
    "note": "Capacity and scope confirmed in writing. Under $120 paid in full up front, otherwise 50% down / 50% on approval; recurring terms separate."
  },
  {
    "id": "audit",
    "group": "services",
    "name": "Business audit",
    "setup": 25,
    "monthly": 0,
    "note": "Free with any other paid service. Capacity and scope confirmed in writing. Under $120 paid in full up front, otherwise 50% down / 50% on approval; recurring terms separate."
  },
  {
    "id": "forms",
    "group": "services",
    "name": "Custom intake forms",
    "setup": 49,
    "monthly": 0,
    "note": "Capacity and scope confirmed in writing. Paid in full up front."
  },
  {
    "id": "facebook",
    "group": "services",
    "name": "Facebook page refresh",
    "setup": 99,
    "monthly": 0,
    "note": "Capacity and scope confirmed in writing. Paid in full up front."
  },
  {
    "id": "gfound",
    "group": "google",
    "name": "Google listing setup",
    "setup": 125,
    "monthly": 0,
    "note": "First 10 customers: $99, paid in full. Capacity and scope confirmed in writing. Under $120 paid in full up front, otherwise 50% down / 50% on approval; recurring terms separate."
  },
  {
    "id": "package",
    "group": "site",
    "name": "One-page website",
    "setup": 299,
    "monthly": 0,
    "note": "First 10 customers: $249. Capacity and scope confirmed in writing. Under $120 paid in full up front, otherwise 50% down / 50% on approval; recurring terms separate."
  },
  {
    "id": "refresh",
    "group": "site",
    "name": "Minor website repair",
    "setup": 75,
    "monthly": 0,
    "note": "Capacity and scope confirmed in writing. Under $120 paid in full up front, otherwise 50% down / 50% on approval; recurring terms separate."
  },
  {
    "id": "fivepage",
    "group": "site",
    "name": "Starter website",
    "setup": 600,
    "monthly": 0,
    "note": "Capacity and scope confirmed in writing. Under $120 paid in full up front, otherwise 50% down / 50% on approval; recurring terms separate."
  },
  {
    "id": "page",
    "group": "site",
    "name": "Additional website page",
    "setup": 125,
    "monthly": 0,
    "note": "Not on the public price list: quote in writing. Capacity and scope confirmed in writing. Under $120 paid in full up front, otherwise 50% down / 50% on approval; recurring terms separate."
  },
  {
    "id": "fresh",
    "group": "monthly",
    "name": "Google maintenance",
    "setup": 0,
    "monthly": 249,
    "note": "Not on the public price list: quote in writing. Capacity and scope confirmed in writing. Under $120 paid in full up front, otherwise 50% down / 50% on approval; recurring terms separate."
  },
  {
    "id": "care",
    "group": "monthly",
    "name": "Website maintenance",
    "setup": 0,
    "monthly": 89,
    "note": "Not on the public price list: quote in writing. Capacity and scope confirmed in writing. Under $120 paid in full up front, otherwise 50% down / 50% on approval; recurring terms separate."
  },
  {
    "id": "standard_1",
    "group": "leads",
    "name": "Standard inquiries \u2014 1",
    "setup": 15,
    "monthly": 0,
    "note": "Capacity and scope confirmed in writing. Under $120 paid in full up front, otherwise 50% down / 50% on approval; recurring terms separate."
  },
  {
    "id": "standard_5",
    "group": "leads",
    "name": "Standard inquiries \u2014 5",
    "setup": 65,
    "monthly": 0,
    "note": "Capacity and scope confirmed in writing. Under $120 paid in full up front, otherwise 50% down / 50% on approval; recurring terms separate."
  },
  {
    "id": "standard_10",
    "group": "leads",
    "name": "Standard inquiries \u2014 10",
    "setup": 120,
    "monthly": 0,
    "note": "Capacity and scope confirmed in writing. Under $120 paid in full up front, otherwise 50% down / 50% on approval; recurring terms separate."
  },
  {
    "id": "exclusive_1",
    "group": "leads",
    "name": "Verified exclusive leads \u2014 1",
    "setup": 35,
    "monthly": 0,
    "note": "Capacity and scope confirmed in writing. Under $120 paid in full up front, otherwise 50% down / 50% on approval; recurring terms separate."
  },
  {
    "id": "exclusive_5",
    "group": "leads",
    "name": "Verified exclusive leads \u2014 5",
    "setup": 150,
    "monthly": 0,
    "note": "Capacity and scope confirmed in writing. Under $120 paid in full up front, otherwise 50% down / 50% on approval; recurring terms separate."
  },
  {
    "id": "exclusive_10",
    "group": "leads",
    "name": "Verified exclusive leads \u2014 10",
    "setup": 280,
    "monthly": 0,
    "note": "Capacity and scope confirmed in writing. Under $120 paid in full up front, otherwise 50% down / 50% on approval; recurring terms separate."
  },
  {
    "id": "appointment_1",
    "group": "leads",
    "name": "Premium secured appointments \u2014 1",
    "setup": 65,
    "monthly": 0,
    "note": "Capacity and scope confirmed in writing. Under $120 paid in full up front, otherwise 50% down / 50% on approval; recurring terms separate."
  },
  {
    "id": "appointment_5",
    "group": "leads",
    "name": "Premium secured appointments \u2014 5",
    "setup": 295,
    "monthly": 0,
    "note": "Capacity and scope confirmed in writing. Under $120 paid in full up front, otherwise 50% down / 50% on approval; recurring terms separate."
  },
  {
    "id": "appointment_10",
    "group": "leads",
    "name": "Premium secured appointments \u2014 10",
    "setup": 550,
    "monthly": 0,
    "note": "Capacity and scope confirmed in writing. Under $120 paid in full up front, otherwise 50% down / 50% on approval; recurring terms separate."
  },
  {
    "id": "starter_subscription",
    "group": "monthly",
    "name": "Starter",
    "setup": 0,
    "monthly": 119,
    "note": "Capacity and scope confirmed in writing. Under $120 paid in full up front, otherwise 50% down / 50% on approval; recurring terms separate."
  },
  {
    "id": "growth_subscription",
    "group": "monthly",
    "name": "Growth",
    "setup": 0,
    "monthly": 219,
    "note": "Capacity and scope confirmed in writing. Under $120 paid in full up front, otherwise 50% down / 50% on approval; recurring terms separate."
  },
  {
    "id": "pro_subscription",
    "group": "monthly",
    "name": "Pro",
    "setup": 0,
    "monthly": 399,
    "note": "Capacity and scope confirmed in writing. Under $120 paid in full up front, otherwise 50% down / 50% on approval; recurring terms separate."
  },
  {
    "id": "appointment_subscription",
    "group": "monthly",
    "name": "Appointment Plus",
    "setup": 0,
    "monthly": 549,
    "note": "Capacity and scope confirmed in writing. Under $120 paid in full up front, otherwise 50% down / 50% on approval; recurring terms separate."
  }
];

// Retain old IDs for historical reads, but block their use for new sales.
export const CURRENT_PLANS = [...PREVIOUS_PLANS.map(p=>p.group==='leads'||p.id.endsWith('_subscription')?{...p,group:'retired'}:p),...leadPlans(),...b2bCatalog.packages.map(p=>({id:p.id,group:'leads',kind:'b2b_prospect',name:p.quantity+' '+p.name,setup:p.priceCents/100,monthly:0,note:'Research only; no confirmed buying intent. Confirm source rights, scope, costs and delivery capacity in writing.'}))];
