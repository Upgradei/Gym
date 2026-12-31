// Legacy program fixture: stable identities and exercise prescriptions only; no personal notes.
const LEGACY_DAYS = [
 {id:"ua", chip:"Upper A", sub:"Back + Delts", title:"Upper A", subtitle:"Back & shoulder emphasis", ex:[
   {n:"Chest-Supported Row", s:[4,5], r:"8–12", note:""},
   {n:"Neutral-Grip Lat Pulldown", s:[3,4], r:"10–12", note:""},
   {n:"Seated DB Shoulder Press", s:[3,3], r:"8–10", note:""},
   {n:"DB Lateral Raise", s:[4,5], r:"12–15", note:""},
   {n:"Face Pull", s:[3,4], r:"15", note:""},
   {n:"Incline DB Curl", s:[3,3], r:"10–12", note:""}]},
 {id:"la", chip:"Lower A", sub:"Strength", title:"Lower A", subtitle:"Strength emphasis", ex:[
   {n:"Back Squat / Hack Squat", s:[4,4], r:"5–8", inc:10, note:""},
   {n:"Romanian Deadlift", s:[3,3], r:"8–10", inc:10, note:""},
   {n:"Walking Lunge", s:[2,2], r:"10/leg", note:""},
   {n:"Standing Calf Raise", s:[4,4], r:"10–12", note:""},
   {n:"CORE · Ab Wheel / Long-Lever Plank", s:[3,3], r:"8–12", note:""},
   {n:"CORE · Pallof Press", s:[3,3], r:"10/side", note:""}]},
 {id:"ub", chip:"Upper B", sub:"Chest + Width", title:"Upper B", subtitle:"Chest & width emphasis", ex:[
   {n:"Incline Press (30°)", s:[4,4], r:"6–10", note:""},
   {n:"Weighted Dip / Flat DB Press", s:[3,3], r:"8–12", note:""},
   {n:"Single-Arm Cable Row", s:[3,4], r:"10–12/side", note:""},
   {n:"Cable Lateral Raise", s:[3,4], r:"12–15", note:""},
   {n:"Reverse Pec-Deck", s:[3,4], r:"15", note:""},
   {n:"Overhead Rope Triceps Ext.", s:[3,3], r:"12", note:""}]},
 {id:"lb", chip:"Lower B", sub:"+ Athletic", title:"Lower B", subtitle:"Legs + athletic work", ex:[
   {n:"Trap-Bar Deadlift", s:[4,4], r:"5–6", inc:10, note:""},
   {n:"Bulgarian Split Squat", s:[3,3], r:"8–10/leg", note:""},
   {n:"Med-Ball Rotational Throw", s:[3,3], r:"5/side", note:""},
   {n:"Kettlebell Swing", s:[3,3], r:"8–10", note:""},
   {n:"Seated Calf Raise", s:[3,3], r:"12–15", note:""},
   {n:"CORE · Suitcase Carry", s:[3,3], r:"20m/side", note:""},
   {n:"CORE · Hanging / Lying Leg Raise", s:[2,2], r:"10–15", note:""}]},
 {id:"d5", chip:"Day 5", sub:"Arms + weak pts", title:"Day 5", subtitle:"Arms, rear delts & weak-point work. The lean-bulk bonus day — drop it on a busy week with no guilt.", ex:[
   {n:"Neutral-Grip Pull-Up", s:[3,4], r:"AMRAP", note:""},
   {n:"Incline DB Curl", s:[3,3], r:"10–12", note:""},
   {n:"Overhead Rope Triceps Ext.", s:[3,3], r:"12–15", note:""},
   {n:"Cable/EZ Bar Curl", s:[3,3], r:"10–12", note:""},
   {n:"Rope Pushdown", s:[3,3], r:"12–15", note:""},
   {n:"Reverse Pec-Deck or Face Pull", s:[3,3], r:"15–20", note:""},
   {n:"Lateral Raise (drop set)", s:[2,2], r:"12 + drop", note:""}],
   cardio:"Optional conditioning · 8–10 rounds 30s hard / 60s easy · only if recovery is good"},
 {id:"s1", chip:"Survival 1", sub:"30 min", title:"Survival 1", subtitle:"Exam-block upper · 30 min. Downshift, don't quit.", ex:[
   {n:"Chest-Supported Row", s:[3,3], r:"10", note:""},
   {n:"Incline DB Press", s:[3,3], r:"10", note:""},
   {n:"DB Lateral Raise", s:[2,2], r:"15", note:""},
   {n:"Face Pull", s:[2,2], r:"15", note:""}]},
 {id:"s2", chip:"Survival 2", sub:"30 min", title:"Survival 2", subtitle:"Exam-block lower · 30 min. Two of these per week maintains everything.", ex:[
   {n:"Hack Squat / Trap-Bar DL", s:[3,3], r:"8", note:""},
   {n:"Romanian Deadlift", s:[2,2], r:"10", note:""},
   {n:"Calf Raise", s:[3,3], r:"12", note:""},
   {n:"Pallof Press", s:[2,2], r:"10/side", note:""}]}
];

// Stable exercise identities stay independent of array position and display labels.
export const slug = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const alternatives = {
 'Back Squat / Hack Squat':['Back Squat','Hack Squat'],
 'Incline Press (30°)':['Incline Barbell Press','Incline DB Press'],
 'Weighted Dip / Flat DB Press':['Weighted Dip','Flat DB Press'],
 'CORE · Ab Wheel / Long-Lever Plank':['Ab Wheel','Long-Lever Plank'],
 'CORE · Hanging / Lying Leg Raise':['Hanging Leg Raise','Lying Leg Raise'],
 'Reverse Pec-Deck or Face Pull':['Reverse Pec-Deck','Face Pull'],
 'Hack Squat / Trap-Bar DL':['Hack Squat','Trap-Bar Deadlift']
};
const groups = {
 ua:['Back','Back','Shoulders','Shoulders','Rear delts','Biceps'],
 la:['Quads','Hamstrings / glutes','Quads','Calves','Core','Core'],
 ub:['Chest','Chest','Back','Shoulders','Rear delts','Triceps'],
 lb:['Hamstrings / glutes','Quads','Power','Power','Calves','Core','Core'],
 d5:['Back','Biceps','Triceps','Biceps','Triceps','Rear delts','Shoulders'],
 s1:['Back','Chest','Shoulders','Rear delts'],s2:['Legs','Hamstrings / glutes','Calves','Core']
};
export const DAYS = LEGACY_DAYS.map(day => ({
 id:day.id, title:day.title, sub:day.sub,
 subtitle:day.id.startsWith('s')?'Short-session option for busy days.':day.subtitle,
 exercises:day.ex.map((e,index)=>({
 id:day.id+'-'+slug(e.n), legacyKey:day.id+'-'+index, name:e.n.replace('CORE · ',''),
 sets:e.s[0], target:e.r, group:groups[day.id][index], increment:e.inc||5,
 variants:(alternatives[e.n]||[e.n.replace('CORE · ','')]).map(name=>({id:slug(name),name})),
 note:'', rest: /AMRAP/.test(e.r)?120:parseInt(e.r)<=6?180:parseInt(e.r)<=8?150:parseInt(e.r)<=10?120:parseInt(e.r)<=12?90:60
 }))
}));
export function variantMeta(ex, variant) {
 const name=variant.name;
 const unit=/Plank/.test(name)?'seconds':/Carry/.test(name)?'meters':'reps';
 const target=unit==='seconds'?'20–40':unit==='meters'?'20':ex.target;
 const bodyweight=/Pull-Up|Leg Raise|Ab Wheel|Plank/.test(name);
 return {unit,target,basis:/Weighted Dip/.test(name)||bodyweight?'added lb':/DB|Dumbbell|Lunge|Split Squat/.test(name)?'lb per dumbbell':'total lb',
 progression:unit!=='reps'||/AMRAP|drop|Throw|Swing/.test(target+' '+name)?'manual':'double',
 increment:ex.increment};
}
