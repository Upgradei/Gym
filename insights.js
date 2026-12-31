import {addDays, localDate, completedSets, weekStart, clone, validate, exerciseCount} from './core.js';
import {daysFor,mode} from './program.js';
export const ROTATION = ['ua','la','ub','lb'];
export const finished = state => state.sessions.filter(s=>s.status==='finished').sort((a,b)=>b.date.localeCompare(a.date)||b.updatedAt.localeCompare(a.updatedAt));
export function recommendedDay(state, today=localDate()) {
 const rotation=daysFor(state);
 const last=finished(state).find(s=>!s.deload&&s.date<=today&&rotation.includes(s.dayId)&&completedSets(s)>0);
 return last?rotation[(rotation.indexOf(last.dayId)+1)%rotation.length]:rotation[0];
}
export function weekSnapshot(state,today=localDate()) {
 const sessions=finished(state).filter(s=>s.date>=weekStart(today)&&s.date<=today&&completedSets(s)>0);
 const goal=mode(state)==='fallback'?2:state.settings.weeklyGoal??4;
 return {sessions:sessions.length,sets:sessions.reduce((n,s)=>n+completedSets(s),0),days:new Set(sessions.map(s=>s.date)).size,goal};
}
export function estimatedMinutes(day,preferences={},deload=false,returning=false){
 // Approximation: 45s working set, programmed rest between sets, and equipment transitions.
 const seconds=day.exercises.reduce((sum,e)=>{const p=preferences[e.id]||{},n=exerciseCount(e,p,returning,deload);return sum+n*45+Math.max(0,n-1)*(p.rest??e.rest)+90;},300);
 return (day.exercises.length?Math.ceil(seconds/300)*5:0)+(deload&&day.exercises.length?0:day.cardio||0);
}
export function liftMetrics(state,id,since='0000-00-00'){
 const records=[];
 for(const session of finished(state).filter(s=>s.date>=since).reverse())for(const e of session.exercises){
  if(e.id!==id||e.skipped)continue;
  const sets=e.sets.filter(t=>t.done&&Number.isFinite(t.weight)&&Number.isFinite(t.reps)&&t.reps>0);
  if(!sets.length)continue;
  records.push({date:session.date,deload:session.deload,sets,unit:e.unit,basis:e.basis,name:e.name,progression:e.progression});
 }
 if(!records.length)return null;
 const usable=records.filter(r=>!r.deload), sets=usable.flatMap(r=>r.sets), unit=records.at(-1).unit,basis=records.at(-1).basis;
 const best=sets.reduce((a,b)=>!a||b.weight>a.weight||(b.weight===a.weight&&b.reps>a.reps)?b:a,null);
 const resultBest=sets.reduce((a,b)=>!a||b.reps>a.reps?b:a,null);
 const e1rmAllowed=unit==='reps'&&basis!=='added lb'&&records.at(-1).progression==='double';
 const estimate=e1rmAllowed?sets.filter(t=>t.weight>0&&t.reps>=1&&t.reps<=12).reduce((v,t)=>Math.max(v,t.reps===1?t.weight:t.weight*(1+t.reps/30)),0):0;
 return {records,best,resultBest,estimate:estimate?Math.round(estimate*10)/10:null,unit,basis,last:records.at(-1)};
}
export function sinceDays(days,today=localDate()){return days===0?'0000-00-00':addDays(today,1-days);}
// Merge copies, never silently overwrite another device's conflicting edits. Local settings and active session stay intact.
export function mergeBackups(current,incoming){
 validate(current);validate(incoming);
 const result=clone(current);let sessions=0,measurements=0,wellness=0;
 const stable=v=>v&&typeof v==='object'?(Array.isArray(v)?'['+v.map(stable).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}'):JSON.stringify(v);
 const add=(dest,source,label)=>{let count=0;for(const value of source){const old=dest.find(x=>x.id===value.id);if(old){if(stable(old)!==stable(value))throw Error(`Conflicting ${label} with the same ID. Nothing merged. Export both copies and resolve the conflict first.`);}else{dest.push(clone(value));count++;}}return count;};
 if(incoming.activeId&&incoming.activeId!==current.activeId)throw Error('Incoming backup has an unfinished workout. Finish or discard it on that device before merging. Nothing merged.');
 sessions=add(result.sessions,incoming.sessions,'workout');
 for(const kind of ['bw','waist','arm'])measurements+=add(result.measurements[kind],incoming.measurements[kind],'measurement');
 for(const value of incoming.wellness||[]){
  result.wellness??=[];const old=result.wellness.find(x=>x.date===value.date);
  if(old&&stable(old)!==stable(value))throw Error('Conflicting daily check-in. Nothing merged. Export both copies and resolve the conflict first.');
  if(!old){result.wellness.push(clone(value));wellness++;}
 }
 if(incoming.legacy){if(result.legacy&&stable(result.legacy)!==stable(incoming.legacy))throw Error('Original histories conflict. Nothing merged; keep both backup files.');if(!result.legacy)result.legacy=clone(incoming.legacy);}
 for(const [key,p] of Object.entries(incoming.preferences))if(!Object.hasOwn(result.preferences,key))Object.defineProperty(result.preferences,key,{value:clone(p),enumerable:true,writable:true,configurable:true});
 validate(result);return {state:result,sessions,measurements,wellness};
}
