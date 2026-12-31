import {PROGRAM_ID} from './workouts.js';
import {addDays,localDate,weekStart,completedSets} from './core.js';
export const STANDARD=['ua','la','ub','lb'],FALLBACK=['fa','fb'];
export const mode=s=>s.settings.programMode==='fallback'?'fallback':'standard';
export const daysFor=s=>mode(s)==='fallback'?FALLBACK:STANDARD;
export function phase(s,today=localDate()){
 const done=s.sessions.filter(x=>x.programId===PROGRAM_ID&&!x.deload&&x.status==='finished'&&x.date<=today&&completedSets(x)>0).sort((a,b)=>a.date.localeCompare(b.date));
 const start=done[0]?.date||today;
 const returning=done.length<4||today<addDays(start,14);
 const weeks=Math.max(1,Math.floor((new Date(today+'T12:00:00Z')-new Date(start+'T12:00:00Z'))/604800000)+1);
 return {returning,weeks,start,completed:done.length,label:returning?'Rebuild · 3–4 RIR':weeks<=12?'Build · 1–3 RIR':'Build + athleticism · 1–3 RIR',cardioGoal:returning?40:weeks<=4?60:weeks<=8?90:weeks<=12?120:150,stepGoal:weeks<=2?3500:weeks<=4?4000:weeks<=8?5000:6000};
}
export function wellnessSnapshot(s,today=localDate()){
 const start=weekStart(today),inWeek=d=>d>=start&&d<=today;
 const logs=(s.wellness||[]).filter(x=>inWeek(x.date)),sessions=s.sessions.filter(x=>x.status==='finished'&&inWeek(x.date)&&x.cardio?.minutes>0);
 const avg=key=>{const a=logs.filter(x=>x[key]!==null&&x[key]!==undefined);return a.length?a.reduce((n,x)=>n+x[key],0)/a.length:null;};
 return {cardioMinutes:sessions.reduce((n,x)=>n+x.cardio.minutes,0)+logs.reduce((n,x)=>n+(x.cardioMinutes||0),0),
 cardioDays:new Set([...sessions.map(x=>x.date),...logs.filter(x=>x.cardioMinutes>0).map(x=>x.date)]).size,
 steps:avg('steps'),sleep:avg('sleep'),shoulder:logs.filter(x=>x.shoulder&&x.shoulder!=='not-logged').sort((a,b)=>b.date.localeCompare(a.date))[0]?.shoulder||null};
}
