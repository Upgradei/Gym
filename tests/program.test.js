import test from 'node:test';
import assert from 'node:assert/strict';
import {DAYS,variantMeta,PROGRAM_ID} from '../workouts.js';
import {DAYS as OLD,variantMeta as oldMeta} from './legacy-workouts.js';
import {freshState,createSession,finishSession,validate,clone,exerciseCount,nextLoad} from '../core.js';
import {phase,wellnessSnapshot} from '../program.js';
import {recommendedDay,weekSnapshot,estimatedMinutes,mergeBackups} from '../insights.js';
const day=id=>DAYS.find(d=>d.id===id),date='2026-12-31';
function done(state,id,d=date,returning=true){
 const w=createSession(state,day(id),variantMeta,{date:d,returning});if(w.exercises.length)Object.assign(w.exercises[0].sets[0],{weight:100,reps:10,rir:4,done:true});
 if(!w.exercises.length)w.cardio.minutes=20;
 finishSession(state,w.id);return w;
}
test('four core days have approved exercises, two cardio sessions and safe distinct slots',()=>{
 assert.equal(DAYS.filter(d=>['ua','la','ub','lb'].includes(d.id)).reduce((n,d)=>n+d.cardio,0),40);
 const ids=DAYS.flatMap(d=>d.exercises.map(e=>e.id));assert.equal(new Set(ids).size,ids.length);
 assert.ok(DAYS.flatMap(d=>d.exercises).every(e=>!/(pulldown|shoulder press|overhead|pull-up)/i.test(e.name)));
 for(const id of ['fa','fb']){assert.ok(day(id).exercises.every(e=>e.sets===2));assert.ok(estimatedMinutes(day(id),{},false,true)<=35);}
});
test('rebuild lasts at least 14 days and four completed training sessions',()=>{
 const s=freshState();assert.equal(phase(s,date).returning,true);
 for(const [id,d] of [['ua',date],['la','2027-01-02'],['ub','2027-01-05']])done(s,id,d);
 assert.equal(phase(s,'2027-01-20').returning,true);done(s,'lb','2027-01-07');
 assert.equal(phase(s,'2027-01-13').returning,true);assert.equal(phase(s,'2027-01-14').returning,false);
 assert.equal(phase(s,'2027-03-31').cardioGoal,150); // week 13 or later
});
test('old slots and history are preserved, old load starts reduced, new slots do not inherit unrelated notes',()=>{
 const s=freshState();s.legacy={weights:{'ua-1':999,'ua-0':100},exNotes:{'ua-1':'Different movement'}};
 const old=createSession(s,OLD[0],oldMeta,{date:'2026-10-01'});Object.assign(old.exercises[0].sets[0],{weight:100,reps:10,rir:null,done:true});finishSession(s,old.id);
 const original=clone(s.sessions[0]);const w=createSession(s,day('ua'),variantMeta,{date,returning:true});
 assert.equal(w.programId,PROGRAM_ID);assert.equal(w.exercises[0].id,old.exercises[0].id);assert.notEqual(w.exercises[0].slotId,old.exercises[0].slotId);
 assert.equal(w.exercises[0].sets[0].weight,70);assert.equal(w.exercises[1].sets[0].weight,null);assert.equal(w.exercises[1].note,'');
 assert.deepEqual(s.sessions[0],original);assert.equal(validate(s),true);
});
test('old active session still finishes without being rewritten',()=>{
 const s=freshState(),old=createSession(s,OLD[0],oldMeta,{date});const original=clone(old.exercises);assert.equal(validate(s),true);assert.deepEqual(s.sessions[0].exercises,original);
 Object.assign(old.exercises[0].sets[0],{weight:100,reps:10,rir:null,done:true});finishSession(s,old.id);assert.equal(old.exercises[0].sets.length,4);assert.equal(old.programId,undefined);
});
test('fallback rotation is independent of the normal sequence; cardio-only never counts as a lift',()=>{
 const s=freshState();done(s,'ua');assert.equal(recommendedDay(s,date),'la');
 s.settings.programMode='fallback';assert.equal(recommendedDay(s,date),'fa');done(s,'fa');assert.equal(recommendedDay(s,date),'fb');done(s,'fb');assert.equal(weekSnapshot(s,date).goal,2);
 s.settings.programMode='standard';assert.equal(recommendedDay(s,date),'la');
 const cardio=createSession(s,{...day('d5'),exercises:[]},variantMeta,{date});assert.throws(()=>finishSession(s,cardio.id));cardio.cardio.minutes=30;finishSession(s,cardio.id);
 assert.equal(weekSnapshot(s,date).sessions,3);assert.equal(wellnessSnapshot(s,date).cardioMinutes,30);
});
test('new progression requires RIR and no increase during rebuild',()=>{
 const s=freshState(),w=createSession(s,day('ua'),variantMeta,{date,returning:true}),e=w.exercises[0];
 assert.equal(e.sets.length,2);for(const t of e.sets)Object.assign(t,{weight:100,reps:10,rir:null,done:true});assert.equal(nextLoad(e).increase,false);
 for(const t of e.sets)t.rir=3;assert.equal(nextLoad(e).increase,true);finishSession(s,w.id);
 assert.equal(createSession(s,day('ua'),variantMeta,{date:'2027-01-01',returning:true}).exercises[0].sets[0].weight,100);
});
test('daily check-ins include actual cardio once, sparse averages, date conflicts rejected',()=>{
 const s=freshState();const w=createSession(s,day('ua'),variantMeta,{date,returning:true});w.cardio.minutes=20;finishSession(s,w.id);
 s.wellness=[{date,steps:3500,sleep:7,cardioMinutes:10,shoulder:'comfortable'}];assert.equal(validate(s),true);
 assert.deepEqual(wellnessSnapshot(s,date),{cardioMinutes:30,cardioDays:1,steps:3500,sleep:7,shoulder:'comfortable'});
 const b=clone(s);b.wellness.push({date:'2027-01-01',steps:null,sleep:null,cardioMinutes:0,shoulder:'not-logged'});
 assert.equal(mergeBackups(s,b).wellness,1);assert.equal(mergeBackups(s,s).wellness,0);
 b.wellness[0].steps=1234;assert.throws(()=>mergeBackups(s,b),/Conflicting daily check-in/);assert.equal(s.wellness[0].steps,3500);
});
