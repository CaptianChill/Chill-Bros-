// Canonical FlowBuilt lead retail rate card. USD; 2026-12-15 owner-directed rollout.
export const PRICE_VERSION = '2026-12-15.1';
export const INDUSTRIES = Object.freeze([
  {
    "id": "barber",
    "name": "Barber shops",
    "standard": 9,
    "exclusive": 19,
    "appointment": 29
  },
  {
    "id": "salon",
    "name": "Hair salons",
    "standard": 15,
    "exclusive": 29,
    "appointment": 49
  },
  {
    "id": "laundromat",
    "name": "Laundromats",
    "standard": 9,
    "exclusive": 19,
    "appointment": 29
  },
  {
    "id": "phone",
    "name": "Cell phone repair",
    "standard": 15,
    "exclusive": 29,
    "appointment": 59
  },
  {
    "id": "computer",
    "name": "Computer repair",
    "standard": 19,
    "exclusive": 39,
    "appointment": 69
  },
  {
    "id": "tire",
    "name": "Tire shops",
    "standard": 15,
    "exclusive": 35,
    "appointment": 59
  },
  {
    "id": "tattoo",
    "name": "Tattoo shops",
    "standard": 19,
    "exclusive": 49,
    "appointment": 89
  },
  {
    "id": "fitness",
    "name": "Gyms and fitness",
    "standard": 25,
    "exclusive": 59,
    "appointment": 99
  },
  {
    "id": "detailing",
    "name": "Automotive detailing",
    "standard": 19,
    "exclusive": 39,
    "appointment": 69
  },
  {
    "id": "auto",
    "name": "General automotive repair",
    "standard": 19,
    "exclusive": 49,
    "appointment": 89
  },
  {
    "id": "towing",
    "name": "Towing",
    "standard": 25,
    "exclusive": 49,
    "appointment": 89
  },
  {
    "id": "auto_ac",
    "name": "Automotive AC repair",
    "standard": 25,
    "exclusive": 59,
    "appointment": 99
  },
  {
    "id": "catering",
    "name": "Catering and events",
    "standard": 29,
    "exclusive": 69,
    "appointment": 129
  },
  {
    "id": "transmission",
    "name": "Transmission repair",
    "standard": 39,
    "exclusive": 79,
    "appointment": 149
  },
  {
    "id": "engine",
    "name": "Engine repair",
    "standard": 39,
    "exclusive": 79,
    "appointment": 149
  },
  {
    "id": "collision",
    "name": "Auto body and collision",
    "standard": 39,
    "exclusive": 89,
    "appointment": 169
  },
  {
    "id": "dealer",
    "name": "Automotive dealerships",
    "standard": 29,
    "exclusive": 69,
    "appointment": 129
  },
  {
    "id": "pest",
    "name": "Pest control",
    "standard": 19,
    "exclusive": 49,
    "appointment": 89
  },
  {
    "id": "landscaping",
    "name": "Landscaping",
    "standard": 25,
    "exclusive": 49,
    "appointment": 89
  },
  {
    "id": "appliance",
    "name": "Appliance repair",
    "standard": 25,
    "exclusive": 49,
    "appointment": 89
  },
  {
    "id": "hvac",
    "name": "Residential HVAC",
    "standard": 39,
    "exclusive": 79,
    "appointment": 149
  },
  {
    "id": "plumbing",
    "name": "Plumbing",
    "standard": 39,
    "exclusive": 89,
    "appointment": 179
  },
  {
    "id": "electrical",
    "name": "Electrical",
    "standard": 39,
    "exclusive": 89,
    "appointment": 179
  },
  {
    "id": "hvac_emergency",
    "name": "Emergency HVAC",
    "standard": 49,
    "exclusive": 109,
    "appointment": 199
  },
  {
    "id": "cooking",
    "name": "Commercial cooking equipment",
    "standard": 49,
    "exclusive": 129,
    "appointment": 249
  },
  {
    "id": "commercial_hvac",
    "name": "Commercial HVAC",
    "standard": 59,
    "exclusive": 149,
    "appointment": 399
  },
  {
    "id": "refrigeration",
    "name": "Commercial refrigeration",
    "standard": 69,
    "exclusive": 179,
    "appointment": 399
  },
  {
    "id": "hvac_replacement",
    "name": "HVAC replacement",
    "standard": 79,
    "exclusive": 179,
    "appointment": 299
  },
  {
    "id": "roofing",
    "name": "Roofing",
    "standard": 69,
    "exclusive": 179,
    "appointment": 349
  },
  {
    "id": "foundation",
    "name": "Foundation repair",
    "standard": 79,
    "exclusive": 199,
    "appointment": 399
  },
  {
    "id": "water_damage",
    "name": "Water damage restoration",
    "standard": 79,
    "exclusive": 179,
    "appointment": 349
  },
  {
    "id": "maintenance",
    "name": "Commercial maintenance contracts",
    "standard": 99,
    "exclusive": 249,
    "appointment": 499
  },
  {
    "id": "commercial_project",
    "name": "Large commercial projects",
    "standard": 149,
    "exclusive": 349,
    "appointment": 699
  }
].map(Object.freeze));
export const TIERS = Object.freeze({standard:'Standard inquiry',exclusive:'Verified exclusive lead',appointment:'Confirmed appointment'});
export const DISCOUNTS = Object.freeze({1:0,5:5,10:10,15:10,20:15});
export const SUBSCRIPTIONS = Object.freeze([{id:'starter',name:'Starter',tier:'standard',quantity:10},{id:'growth',name:'Growth',tier:'standard',quantity:20},{id:'pro',name:'Pro',tier:'exclusive',quantity:15},{id:'appointment',name:'Appointment Plus',tier:'appointment',quantity:10}].map(Object.freeze));
export function quote(industry,tier,quantity=1) {
 const row=INDUSTRIES.find(r=>r.id===industry);
 if(!row||!Object.hasOwn(TIERS,tier)||!Number.isInteger(quantity)||!Object.hasOwn(DISCOUNTS,quantity))return null;
 const retailCents=row[tier]*100*quantity;
 const totalCents=Math.round(retailCents*(100-DISCOUNTS[quantity])/100);
 return {version:PRICE_VERSION,industry,tier,quantity,retailCents,totalCents,savingsCents:retailCents-totalCents,discount:DISCOUNTS[quantity]};
}
export function minimumPriceCents(costCents,margin=0.5) {
 if(!Number.isSafeInteger(costCents)||costCents<0||!Number.isFinite(margin)||margin<0||margin>=1)return null;
 return Math.ceil(costCents/(1-margin));
}
export const usd=cents=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
export function leadPlans(){
 return INDUSTRIES.flatMap(r=>[
 ...Object.keys(TIERS).flatMap(t=>[1,5,10,20].map(n=>({id:'industry_'+r.id+'_'+t+'_'+n,group:'leads',industry:r.id,tier:t,quantity:n,name:r.name+' · '+TIERS[t]+' × '+n,setup:quote(r.id,t,n).totalCents/100,monthly:0,note:'Confirm demand, permission, quality, availability and written scope before purchase.'}))),
 ...SUBSCRIPTIONS.map(p=>({id:'industry_'+r.id+'_'+p.id+'_subscription',group:'monthly',industry:r.id,tier:p.tier,quantity:p.quantity,name:r.name+' · '+p.name,setup:0,monthly:quote(r.id,p.tier,p.quantity).totalCents/100,note:'Verify monthly fulfillment capacity, opt-in and credit terms.'}))
 ]);
}
