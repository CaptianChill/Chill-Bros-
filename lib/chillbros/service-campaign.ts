export const CAMPAIGN_CODES=['SAVE25','SAVE50','CARE12'] as const;
export function serviceCampaignActive(now=new Date()){
 return now.getTime()>=Date.parse('2026-12-11T06:00:00Z')&&now.getTime()<Date.parse('2027-01-01T06:00:00Z');
}
export function campaignDiscount(code:string,details:{returningCustomer:boolean;routine:boolean;laborCents:number;annualPlanCents:number;units:number;alreadyUsed:boolean},now=new Date()){
 if(!serviceCampaignActive(now)||!details.returningCustomer||!details.routine||details.alreadyUsed)return 0;
 if(code==='SAVE25'&&details.laborCents>=25000)return 2500;
 if(code==='SAVE50'&&details.laborCents>=50000)return 5000;
 if(code==='CARE12'&&details.units>=2&&details.annualPlanCents>0)return Math.round(details.annualPlanCents*.12);
 return 0;
}
