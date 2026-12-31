// Exercise identity is independent of the plan slot. New prescriptions have new
// slot IDs; identical variations keep their historical exercise identity.
export const slug = name => name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export const PROGRAM_ID='athlos-v1';
const lift=(name,sets,target,group,rest,options={})=>({name,sets,target,group,rest,...options});
const plans=[
 {id:'ua',title:'Upper A',sub:'Strength + cardio',subtitle:'Horizontal strength, V-taper and moderate aerobic work.',cardio:20,ex:[
 lift('Chest-Supported Row',3,'6–10','Back',150,{legacyKey:'ua-0'}),
 lift('Neutral-Grip Machine Chest Press',3,'6–10','Chest',150),
 lift('Seated Cable Row',2,'10–15','Back',90),
 lift('Cable Lateral Raise',3,'12–20','Shoulders',60),
 lift('Incline DB Curl',2,'10–15','Biceps',75,{legacyKey:'ua-5',variants:['Incline DB Curl','Standing DB Curl']}),
 lift('Rope Pushdown',2,'10–15','Triceps',75)]},
 {id:'la',title:'Lower A',sub:'Squat + stability',subtitle:'Squat pattern, hip hinge, unilateral strength and trunk control.',ex:[
 lift('Hack Squat',3,'6–10','Quads',150,{variants:['Hack Squat','Leg Press'],increment:10}),
 lift('Romanian Deadlift',3,'8–10','Hamstrings / glutes',150,{legacyKey:'la-1',increment:5}),
 lift('Bulgarian Split Squat',2,'8–12/leg','Quads',90,{legacyKey:'lb-1'}),
 lift('Standing Calf Raise',3,'10–15','Calves',75,{legacyKey:'la-3'}),
 lift('Dead Bug',2,'8–12/side','Core',45)]},
 {id:'ub',title:'Upper B',sub:'Muscle + cardio',subtitle:'Upper chest, back, delts and direct arm work; finish with moderate cardio.',cardio:20,ex:[
 lift('Low-Incline Neutral-Grip DB Press',3,'8–12','Chest',120),
 lift('Single-Arm Cable Row',3,'8–12/side','Back',90,{legacyKey:'ub-2'}),
 lift('Reverse Pec-Deck',2,'12–20','Rear delts',60,{legacyKey:'ub-4',variants:['Reverse Pec-Deck','DB Rear-Delt Fly']}),
 lift('Cable Lateral Raise',3,'12–20','Shoulders',60,{legacyKey:'ub-3',variants:['Cable Lateral Raise','DB Lateral Raise']}),
 lift('Preacher Curl',3,'10–15','Biceps',75),
 lift('Rope Pushdown',3,'10–15','Triceps',75)]},
 {id:'lb',title:'Lower B',sub:'Hinge + athletic',subtitle:'Hip strength, legs and anti-rotation. Power work comes later, when ready.',ex:[
 lift('Trap-Bar Deadlift',3,'5–8','Hamstrings / glutes',180,{legacyKey:'lb-0',increment:5}),
 lift('Leg Press',3,'10–12','Quads',120),
 lift('Seated Leg Curl',3,'10–15','Hamstrings / glutes',75),
 lift('Seated Calf Raise',2,'12–20','Calves',75,{legacyKey:'lb-4'}),
 lift('Reverse Lunge',2,'8–12/leg','Quads',90),
 lift('Pallof Press',2,'10–12/side','Core',60)]},
 {id:'fa',title:'Full Body A',sub:'Busy week · A',subtitle:'Two-set full-body session for a demanding week. Keep loads comfortable and take the rest you need.',ex:[
 lift('Hack Squat',2,'8–10','Quads',90,{variants:['Hack Squat','Leg Press']}),
 lift('Neutral-Grip Machine Chest Press',2,'8–12','Chest',90),
 lift('Chest-Supported Row',2,'8–12','Back',90),
 lift('Romanian Deadlift',2,'8–10','Hamstrings / glutes',90)]},
 {id:'fb',title:'Full Body B',sub:'Busy week · B',subtitle:'Second full-body session; leave plenty of recovery between lifts.',ex:[
 lift('Trap-Bar Deadlift',2,'5–8','Hamstrings / glutes',120),
 lift('Low-Incline Neutral-Grip DB Press',2,'8–12','Chest',90),
 lift('Single-Arm Cable Row',2,'8–12/side','Back',90),
 lift('Reverse Lunge',2,'8–12/leg','Quads',90)]},
 {id:'d5',title:'Conditioning',sub:'Optional activity',subtitle:'Sport, walking, bike, treadmill or elliptical. Moderate effort: able to talk in sentences. Add gentle mobility if comfortable. Later, optional low-volume jumps only when ready; skip them otherwise.',cardio:30,ex:[lift('Low Box Jump',2,'3','Power',90)]}
];
export const DAYS=plans.map(d=>({
 id:d.id,title:d.title,sub:d.sub,subtitle:d.subtitle,cardio:d.cardio||0,programId:PROGRAM_ID,
 exercises:d.ex.map(e=>({id:PROGRAM_ID+'-'+d.id+'-'+slug(e.name),legacyKey:e.legacyKey||null,name:e.name,sets:e.sets,target:e.target,group:e.group,
  rest:e.rest,increment:e.increment||5,variants:(e.variants||[e.name]).map(name=>({id:slug(name),name})),note:''}))
}));
export function variantMeta(ex,variant){
 const name=variant.name,bodyweight=/Dead Bug|Box Jump|Pull-Up|Leg Raise|Ab Wheel|Plank/.test(name);
 return {unit:/Plank/.test(name)?'seconds':/Carry/.test(name)?'meters':'reps',target:ex.target,
 basis:bodyweight?'added lb':/\bDB\b|Dumbbell|Lunge|Split Squat/.test(name)?'lb per dumbbell':'total lb',
 progression:bodyweight?'manual':'double',increment:ex.increment};
}
