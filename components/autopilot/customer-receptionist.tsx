"use client";
import { useState } from "react";
import Link from "next/link";
import { MessageCircle, Volume2, ArrowRight } from "lucide-react";
import { RECEPTION_TOPICS, receptionTopic, receptionResponse, type ReceptionTopic } from "@/lib/chillbros/receptionist-guide";

export default function CustomerReceptionist({ attribution = "", coupon = "" }: { attribution?: string; coupon?: string }) {
  const [question, setQuestion] = useState("");
  const [topic, setTopic] = useState<ReceptionTopic | null>(null);
  const [voiceStatus, setVoiceStatus] = useState("");
  const selected = topic ? receptionResponse(topic) : null;
  const href = (service?: string, property?: string) => {
    const params = new URLSearchParams(attribution);
    if (service) params.set("service",service);
    if (property) params.set("property",property);
    if (coupon && topic === "maintenance" && coupon === "CARE12") params.set("coupon",coupon);
    if (coupon && ["SAVE25","SAVE50"].includes(coupon)) params.set("coupon",coupon);
    return "/book" + (params.size ? "?" + params.toString() : "") + "#schedule-service";
  };
  const speak = () => {
    if (!selected || !("speechSynthesis" in window)) { setVoiceStatus("Audio is not available in this browser."); return; }
    window.speechSynthesis.cancel();
    const message = new SpeechSynthesisUtterance(selected.response);
    message.lang = "en-US";
    message.rate = 1;
    message.onerror = () => setVoiceStatus("Audio could not play. The answer is displayed above.");
    window.speechSynthesis.speak(message);
    setVoiceStatus("");
  };
  return (
    <section id="service-assistant" className="scroll-mt-6 rounded-3xl border border-[#B9CBE3] bg-white p-5 sm:p-8" aria-labelledby="assistant-title">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#1452C2]"><MessageCircle size={18}/> Chill Pros service guide</p>
      <h2 id="assistant-title" className="mt-2 text-2xl font-bold text-[#0B1220]">How can we help you today?</h2>
      <p className="mt-2 text-sm text-[#3D5170]">Get basic service guidance and go directly to online scheduling. This automated guide is not a technician diagnosis or a live dispatcher.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {RECEPTION_TOPICS.map(t => <button key={t.id} type="button" aria-pressed={topic===t.id} onClick={()=>{setTopic(t.id);setVoiceStatus("");}} className="rounded-xl border border-[#B9CBE3] px-3 py-2 text-sm font-semibold text-[#1452C2] hover:bg-[#EAF3FF] aria-pressed:bg-[#EAF3FF]">{t.label}</button>)}
      </div>
      <form className="mt-4 flex flex-col gap-2 sm:flex-row" onSubmit={e=>{e.preventDefault();setTopic(receptionTopic(question));setVoiceStatus("");}}>
        <label className="sr-only" htmlFor="reception-question">Describe your equipment issue</label>
        <input id="reception-question" value={question} onChange={e=>setQuestion(e.target.value)} maxLength={300} placeholder="Example: My walk-in cooler is warm" className="min-w-0 flex-1 rounded-xl border border-[#B9CBE3] px-3 py-3 text-sm text-[#0B1220]" />
        <button disabled={!question.trim()} type="submit" className="rounded-xl bg-[#1F6FEB] px-4 py-3 text-sm font-bold text-white disabled:opacity-50">Find help</button>
      </form>
      {selected ? <div className="mt-4 rounded-2xl bg-[#EAF3FF] p-4 text-[#0B1220]" aria-live="polite">
        <p className="text-sm leading-relaxed">{selected.response}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          {topic !== "danger" ? <><Link href={href(selected.service,selected.property)} className="inline-flex items-center gap-2 rounded-lg bg-[#1F6FEB] px-3 py-2 text-sm font-bold text-white">Schedule service <ArrowRight size={16}/></Link><a href="tel:+12108161372" className="rounded-lg border border-[#1452C2] px-3 py-2 text-sm font-bold text-[#1452C2]">Call Chill Pros</a></> : null}
          <button type="button" onClick={speak} className="inline-flex items-center gap-2 rounded-lg border border-[#1452C2] px-3 py-2 text-sm font-bold text-[#1452C2]"><Volume2 size={16}/> Read aloud</button>
        </div>
        {voiceStatus ? <p className="mt-2 text-sm">{voiceStatus}</p> : null}
      </div> : null}
    </section>
  );
}
