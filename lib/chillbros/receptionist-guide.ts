export type ReceptionService = "hvac_r" | "refrigeration" | "ice_machine" | "kitchen_equipment" | "exhaust_hood" | "maintenance";
export type ReceptionTopic = ReceptionService | "danger" | "other";
export const RECEPTION_TOPICS: { id: ReceptionTopic; label: string; response: string; service?: ReceptionService; property?: "commercial" | "residential" }[] = [
  {id:"hvac_r",label:"AC or heating",response:"Is the system running, and is the thermostat showing the temperature you set? You can check the thermostat display and whether a visible, easily accessible filter is dirty. Do not open equipment panels. We can schedule a technician to diagnose the problem.",service:"hvac_r"},
  {id:"refrigeration",label:"Walk-in or refrigeration",response:"Check the displayed temperature and whether doors are fully closed. Follow your food-safety procedures for any affected food. A warm cooler or freezer needs prompt attention. Call us for urgent service, or choose an available appointment.",service:"refrigeration",property:"commercial"},
  {id:"ice_machine",label:"Ice machine",response:"Is the machine making less ice or none at all? Note any displayed error and whether the bin is full. Do not dismantle or reach into the machine. We can arrange ice machine service.",service:"ice_machine",property:"commercial"},
  {id:"kitchen_equipment",label:"Commercial cooking equipment",response:"Tell us the equipment type and any displayed error. If there is smoke, a gas smell or a burning smell, stop using it, leave the area if unsafe, and contact emergency services as appropriate. Otherwise, we can arrange a technician visit.",service:"kitchen_equipment",property:"commercial"},
  {id:"exhaust_hood",label:"Vent hood cleaning",response:"Tell us the hood type and when it was last serviced. Do not climb into ducts, remove powered components or use equipment with smoke, sparks or a gas smell. Ask Chill Pros to confirm cleaning coverage and a written scope.",service:"exhaust_hood",property:"commercial"},
  {id:"maintenance",label:"Maintenance plans",response:"We tailor preventive maintenance to the type, number and condition of your units. Request a consultation and Chill Pros will provide a written plan and pricing before you enroll.",service:"maintenance"},
  {id:"danger",label:"Gas smell, smoke or sparks",response:"Your safety comes first. Leave the affected area, do not operate switches or equipment, and call emergency services or the gas utility from a safe location. Do not wait for a service appointment."},
  {id:"other",label:"Something else",response:"We can help you find the right service. Select an appointment or contact Chill Pros directly if you need assistance."},
];
export function receptionTopic(text: string): ReceptionTopic {
 const t = text.toLowerCase();
 if (/gas (smell|leak)|smell(s|ing)? ((of|like) )?(gas|burning)|rotten egg|smoke|sparks?|sparking|burning smell|electrical fire|on fire|carbon monoxide/.test(t)) return "danger";
 if (/vent hood|exhaust hood|hood cleaning|grease duct/.test(t)) return "exhaust_hood";
 if (/maintenance|tune.?up|service plan|membership/.test(t)) return "maintenance";
 if (/ice machine|ice maker|icemaker/.test(t)) return "ice_machine";
 if (/walk.?in|freezer|cooler|refrigerat|reach.?in|prep table/.test(t)) return "refrigeration";
 if (/oven|fryer|griddle|steamer|range|cooking|dishwasher|grill/.test(t)) return "kitchen_equipment";
 if (/air condition|heat|thermostat|hvac|\bac\b|mini.?split|furnace/.test(t)) return "hvac_r";
 return "other";
}
export function receptionResponse(topic: ReceptionTopic) {
 return RECEPTION_TOPICS.find(t=>t.id===topic) ?? RECEPTION_TOPICS[RECEPTION_TOPICS.length-1]!;
}
