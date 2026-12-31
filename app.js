import {DAYS,variantMeta} from './workouts.js';
import {clone,uid,localDate,validDate,displayDate,exerciseKey,validate,nextSessionLoad,exerciseCount,plannedLoad,createSession,finishSession,completedSets,lastExercise,nextLoad,weeklySessions,currentStreak,weightTrend,weeklyVolume,allSessionDates} from './core.js';
import {Store,parseBackup,backupText} from './storage.js';
import {esc,lineChart} from './charts.js';
import {recommendedDay,weekSnapshot,estimatedMinutes,liftMetrics,sinceDays,mergeBackups} from './insights.js';
import {phase,mode,daysFor,wellnessSnapshot} from './program.js';
const $=id=>document.getElementById(id), main=$('main'),modal=$('modal');
let state,view='workout',dayId='ua',editingId=null,editDraft=null,selectedLift='',liftRange=90,historyFilter='all',importMode='replace',deload=false,expanded=new Set(),unsaved=false;
const store=new Store({onStatus:(message,error=false)=>{$('storageStatus').textContent=message;$('storageStatus').classList.toggle('error',error);unsaved=error||message==='Saving…';}});
const persist=()=>editingId?Promise.resolve(true):store.save(state);
const active=()=>editDraft||state.sessions.find(s=>s.id===state.activeId);
const clearEdit=()=>{editingId=null;editDraft=null;};
function abandonEdit(){if(editDraft&&!confirm('Discard unsaved corrections? Your original workout will remain unchanged.'))return false;clearEdit();return true;}
function preferredCount(e){return pref(e).setCount??e.sets;}
function currentDay(){
 const d=DAYS.find(d=>d.id===dayId),block=phase(state);
 return d.id==='d5'&&(block.returning||block.weeks<13)?{...d,exercises:[]}:d;
}
function effectiveCount(e){return exerciseCount(e,pref(e),phase(state).returning,deload);}
function setupProgram(s){
 if(s.settings.programMode===undefined){s.settings.programMode='standard';s.settings.goal='cut';if(s.settings.minutes===60)s.settings.minutes=75;}
 return s;
}
function planLoad(ex,v,p,meta){const id=exerciseKey(v.id,p.equipment,p.basis||meta.basis);const legacy=ex.legacyKey&&!p.equipment&&(!p.basis||p.basis===meta.basis)&&v.id===ex.variants[0].id?state.legacy?.weights?.[ex.legacyKey]:null;let load=plannedLoad(state,id,ex,meta,exerciseCount(ex,p,phase(state).returning,false),p.increment||meta.increment,{returning:phase(state).returning,deload,legacy});return load===null?(meta.basis==='added lb'?'Bodyweight · log 0 lb':'Set your starting load'):`${load} ${p.basis||meta.basis}`;}

function announce(text){$('announcer').textContent=text;}
function showError(error){alert(error.message||String(error));}
function dialog(title,body){$('modalBody').innerHTML=`<h2 id="modalTitle">${esc(title)}</h2>${body}<button data-action="close">Done</button>`;modal.showModal();}
function field(label,inner){return `<label class="field">${label}${inner}</label>`;}
function pref(ex){return state.preferences[ex.id]||{};}
function formatSets(e){return e.sets.filter(t=>t.done).map(t=>`${t.weight??'—'} × ${t.reps??'—'}`).join(' · ')+` (${e.basis}; ${e.unit})`;}
function render(){
 document.querySelectorAll('[data-view]').forEach(b=>{b.classList.toggle('on',b.dataset.view===view);b.setAttribute('aria-current',b.dataset.view===view?'page':'false');});
 $('chips').hidden=view!=='workout'||!!active();
 $('chips').innerHTML=DAYS.filter(d=>daysFor(state).includes(d.id)||d.id==='d5').map(d=>`<button class="chip ${dayId===d.id?'on':''}" data-day="${d.id}" aria-pressed="${dayId===d.id}">${esc(d.title)}<small>${esc(d.sub)}</small></button>`).join('');
 if(view==='progress')renderProgress();else if(active())renderSession(active());else renderPlan();
}
function renderPlan(){
 const day=currentDay(),rec=recommendedDay(state),week=weekSnapshot(state),block=phase(state),health=wellnessSnapshot(state),mins=estimatedMinutes(day,state.preferences,deload,block.returning);
 const recTitle=DAYS.find(d=>d.id===rec).title;
 const planned=day.exercises.reduce((n,e)=>n+effectiveCount(e),0);
 main.innerHTML=`<section class="today-card"><div class="eyebrow">YOUR TRAINING WEEK <span>${new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})}</span></div><div class="week-heading"><strong>${week.sessions}<small> / ${week.goal} lifts</small></strong><span class="week-sets">${week.sets} sets logged</span></div><div class="week-dots" aria-label="${week.sessions} of ${week.goal} weekly workouts">${Array.from({length:week.goal},(_,i)=>`<i class="${i<week.sessions?'filled':''}"></i>`).join('')}</div><div class="next-row"><div><span class="muted">Suggested next in rotation</span><b>${esc(recTitle)}</b></div>${dayId!==rec?`<button data-day="${rec}" class="secondary compact">Choose</button>`:'<span class="tag">Selected</span>'}</div><div class="mode-tabs"><button class="secondary ${mode(state)==='standard'?'selected':''}" data-action="program-mode" data-mode="standard" aria-pressed="${mode(state)==='standard'}">4-day rotation</button><button class="secondary ${mode(state)==='fallback'?'selected':''}" data-action="program-mode" data-mode="fallback" aria-pressed="${mode(state)==='fallback'}">2-day fallback</button></div></section>

 ${state.legacy?'<details class="legacy-tip"><summary>Original save preserved</summary><p class="muted">Older charts remain under Progress → Original history. New workouts track actual sets accurately.</p></details>':''}
 <section class="plan-head"><div class="eyebrow">SESSION PLAN ${day.id.startsWith('f')?'· FULL BODY':''}</div><h2 class="daytitle">${esc(day.title)}</h2><p class="lead">${esc(day.subtitle)}</p><div class="plan-facts"><span><b>${planned}</b> sets</span><span><b>~${mins}</b> min</span><span><b>${day.exercises.length}</b> exercises</span></div><div class="actions"><button class="primary" data-action="start">Start workout</button>${day.exercises.length?`<button class="secondary" data-action="deload" aria-pressed="${deload}">${deload?'✓ ':''}Deload</button>`:''}</div><p class="muted">${deload?'Reduced sets and starting loads. Adjust as needed.':`${state.settings.minutes} min available · includes planned rests and transitions. Warm up before working sets.`}</p>${day.cardio&&!deload?`<p class="suggestion">${day.cardio} min moderate cardio included. Move at a pace you can talk at; log actual minutes.</p>`:''}</section>
 ${mins>state.settings.minutes?'<div class="notice">This session may exceed your available time. Use the 2-day fallback, customize sets, or finish early.</div>':''}
 <section class="chartcard program-card"><div class="eyebrow">ATHLOS · YOUR COACH <span>Week ${block.weeks}</span></div><p class="suggestion">${block.label}</p><p class="muted">${block.returning?'Begin with up to two working sets per exercise at a comfortable 3–4 RIR. Rebuild for at least 14 days and four completed lifts.':'Progress at a comfortable effort; increase only after reaching the target with logged reps in reserve.'} Shorten or rest when sleep and recovery are poor.</p><div class="health-grid"><div><span>Cardio this week</span><b>${health.cardioMinutes} / ${block.cardioGoal} min</b></div><div><span>Cardio days</span><b>${health.cardioDays} / 2+</b></div><div><span>Avg daily steps</span><b>${health.steps===null?'—':Math.round(health.steps).toLocaleString()} / ${block.stepGoal.toLocaleString()}</b></div><div><span>Avg sleep</span><b>${health.sleep===null?'—':health.sleep.toFixed(1)+' h'} / 7–9 h</b></div></div><button class="secondary compact" data-action="wellness">Daily check-in</button><details><summary>Coaching targets</summary><p class="muted">Aim for 150 moderate cardio minutes per week over time. Walk, play sport or use any cardio machine at a talk-test pace. Keep workouts pain-free, log sleep and shoulder comfort, and prioritize recovery. Nutrition: protein at each meal, vegetables and fruit, mostly water; a gradual cut rather than a crash diet.</p><p class="muted">Power work is optional after the rebuild period: if recovered, pain-free and familiar with the technique, add a few low-volume jumps on a separate day. Keep golf-season activity in mind.</p></details></section>
 ${state.settings.notes?`<p class="notice">${esc(state.settings.notes)}</p>`:''}
 ${day.exercises.length?'<h3 class="section-title">Exercise lineup</h3>':''}${day.exercises.map(ex=>{const p=pref(ex),v=ex.variants.find(v=>v.id===p.variantId)||ex.variants[0],meta=variantMeta(ex,v);return `<article class="ex"><div class="top"><div><span class="eyebrow small">${esc(ex.group)}</span><h3>${esc(v.name)}</h3></div><span class="reps">${effectiveCount(ex)} × ${esc(meta.target)}</span></div><p class="target-line">${esc(planLoad(ex,v,p,meta))} <span>· ${p.rest??ex.rest}s rest</span></p>
 <details><summary>Exercise, equipment & notes</summary>
 ${field('Variation',`<select data-pref="variantId" data-slot="${ex.id}">${ex.variants.map(v=>`<option value="${v.id}" ${v.id===(p.variantId||ex.variants[0].id)?'selected':''}>${esc(v.name)}</option>`).join('')}</select>`)}
 ${field('Equipment name (optional; separate history)',`<input data-pref="equipment" data-slot="${ex.id}" maxlength="100" value="${esc(p.equipment||'')}" placeholder="e.g. Life Time hack squat">`)}
 <div class="field-row">${field('Weight means',`<select data-pref="basis" data-slot="${ex.id}">${['total lb','lb per dumbbell','added lb'].map(x=>`<option ${(p.basis||meta.basis)===x?'selected':''}>${x}</option>`).join('')}</select>`)}${field('Increase (lb)',`<input type="number" min="0.25" max="100" step="0.25" data-pref="increment" data-slot="${ex.id}" value="${p.increment||meta.increment}">`)}</div>
 <div class="field-row">${field('Planned sets',`<input type="number" min="1" max="12" step="1" data-pref="setCount" data-slot="${ex.id}" value="${preferredCount(ex)}">`)}${field('Rest (seconds)',`<input type="number" min="15" max="600" step="1" data-pref="rest" data-slot="${ex.id}" value="${p.rest??ex.rest}">`)}</div>
 ${field('Your coaching notes',`<textarea data-pref="note" data-slot="${ex.id}" maxlength="5000" placeholder="Grip, setup, or a reminder to reassess a movement">${esc(p.note??(ex.legacyKey&&!p.equipment&&v.id===ex.variants[0].id?state.legacy?.exNotes?.[ex.legacyKey]:null)??'')}</textarea>`)}
 </details></article>`;}).join('')}`;
}
function renderSession(s){
 const done=completedSets(s),total=s.exercises.filter(e=>!e.skipped).reduce((n,e)=>n+e.sets.length,0),nextIndex=s.exercises.findIndex(e=>!e.skipped&&e.sets.some(t=>!t.done));
 main.innerHTML=`<h2 class="daytitle">${editingId?'Edit: ':''}${esc(s.title)} ${s.deload?'<span class="deload-tag">DELOAD</span>':''}</h2><p class="muted">${editingId?'Correct your saved workout. Changes apply only when you save corrections.':s.returning?'Rebuild session · leave 3–4 reps in reserve. Stop if a movement causes pain.':'Workout in progress · resume here after reopening.'}</p>
 ${field('Workout date',`<input type="date" data-session-date value="${s.date}" max="${localDate()}">`)}
 <div class="session-progress" role="progressbar" aria-label="Completed sets" aria-valuenow="${done}" aria-valuemax="${total}" aria-valuemin="0"><span style="width:${total?done/total*100:0}%"></span></div><div class="session-status"><b>${done} / ${total} sets</b><span>${total?Math.round(done/total*100):0}% complete</span>${nextIndex>=0?`<button class="secondary compact" data-action="jump" data-ex="${nextIndex}">Next exercise ↓</button>`:''}</div>
 ${s.exercises.map((e,i)=>{
  const last=lastExercise(state,e.id,s.id),allDone=e.sets.every(t=>t.done),collapse=!editingId&&(allDone||e.skipped)&&!expanded.has(e.slotId);
  let card=`<article id="exercise-${i}" class="ex ${e.skipped?'skipped':''} ${!editingId&&i===nextIndex?'active':''}"><div class="top"><div><span class="eyebrow small">${i===nextIndex&&!editingId?'UP NEXT · ':''}${esc(e.group)}</span><h3>${esc(e.name)}</h3></div><span class="reps">${e.sets.length} × ${esc(e.target)} ${e.unit!=='reps'?e.unit:''}</span></div>
  ${last?`<div class="last-session">Last · ${displayDate(last.date)}${last.deload?' · deload':''}<br>${esc(formatSets(last))}</div>`:'<p class="muted">First session for this variation and equipment.</p>'}
  ${e.note?`<p class="note">${esc(e.note)}</p>`:''}
  ${!editingId&&!e.skipped&&e.sets.some(t=>!t.done)&&(e.sets.some(t=>t.done)||last)?`<button class="secondary compact copy-last" data-action="copy-set" data-ex="${i}">Copy last result to next set</button>`:''}
  ${!e.skipped?`<div class="setgrid head" aria-hidden="true"><span>Set</span><span>${esc(e.basis)}</span><span>${esc(e.unit)}</span><span>RIR*</span><span>Done</span></div>${e.sets.map((t,j)=>`<div class="setgrid ${t.done?'completed':''}"><span class="setno">${j+1}</span>${['weight','reps','rir'].map(key=>`<input type="number" inputmode="decimal" min="0" max="${key==='rir'?10:key==='reps'?1000:10000}" step="${key==='weight'?'.25':'1'}" data-ex="${i}" data-set="${j}" data-value="${key}" value="${t[key]??''}" aria-label="${esc(e.name)} set ${j+1} ${key==='reps'?e.unit:key}" placeholder="${key==='rir'?'—':'0'}">`).join('')}<button class="pip ${t.done?'done':''}" data-action="set" data-ex="${i}" data-set="${j}" aria-pressed="${t.done}" aria-label="Complete ${esc(e.name)} set ${j+1}">${t.done?'✓':j+1}</button></div>`).join('')}`:''}
  ${allDone&&!e.skipped&&s.returning?'<p class="suggestion">Rebuild: repeat a comfortable load; no automatic increase.</p>':allDone&&!e.skipped?`<p class="suggestion">Next time: ${nextLoad(e,s.deload).increase?`${nextLoad(e,s.deload).weight} ${esc(e.basis)}. `:''}${esc(nextLoad(e,s.deload).reason)}</p>`:''}
  <details><summary>Notes & exercise options</summary>${field('Session note',`<textarea data-ex-note="${i}" maxlength="5000">${esc(e.note)}</textarea>`)}<div class="actions"><button class="secondary" data-action="skip" data-ex="${i}">${e.skipped?'Restore exercise':'Skip remaining exercise'}</button><button class="secondary" data-action="rest" data-ex="${i}">Rest ${e.rest}s</button></div>${!e.skipped?`<div class="actions"><button class="secondary" data-action="add-set" data-ex="${i}" ${e.sets.length>=30?'disabled':''}>+ Add set</button><button class="secondary" data-action="remove-set" data-ex="${i}" ${e.sets.length<=1||e.sets.at(-1).done?'disabled':''}>− Remove last set</button></div>`:''}</details></article>`;
  if(collapse)card=`<details class="finished"><summary class="complete-summary"><b>${e.skipped?'–':'✓'}</b><span>${esc(e.name)}</span><small>${e.skipped?'Skipped':e.sets.length+' sets'}</small></summary>${card}</details>`;
  return card;
 }).join('')}${s.cardio?`<section class="chartcard"><h3>Conditioning</h3><p class="muted">${s.cardio.target?`Target: ${s.cardio.target} minutes of moderate effort.`:'Optional easy movement on deload.'} Record actual minutes; leave 0 if skipped.</p>${field('Actual cardio minutes',`<input type="number" data-cardio-minutes min="0" max="300" step="1" value="${s.cardio.minutes}">`)}</section>`:''}<p class="muted">* RIR = reps you could still do; log it for weight progression. Log 0 lb for bodyweight movements. Suggested increases never alter today’s records.</p>
 <div class="actions"><button class="primary" data-action="finish">${editingId?'Save corrections':'Finish workout'}</button>${!editingId?'<button class="secondary" data-action="leave">Save & leave</button><button class="secondary danger" data-action="discard">Discard workout</button>':'<button class="secondary" data-action="cancel-edit">Cancel corrections</button>'}</div>`;
}
function renderProgress(){
 const sessions=state.sessions.filter(s=>s.status==='finished').sort((a,b)=>b.date.localeCompare(a.date)||b.updatedAt.localeCompare(a.updatedAt));
 const health=wellnessSnapshot(state),block=phase(state);
 const trend=weightTrend(state.measurements.bw,state.settings.goal),volume=weeklyVolume(state),week=weeklySessions(state),points=new Map();
 for(const s of [...sessions].reverse())for(const e of s.exercises){if(e.skipped)continue;const done=e.sets.filter(t=>t.done&&t.weight!==null&&t.reps!==null);if(!done.length)continue;const byResult=e.unit!=='reps'||(e.basis==='added lb'&&done.every(t=>t.weight===0));const best=done.reduce((a,b)=>byResult?b.reps>a.reps?b:a:b.weight>a.weight||(b.weight===a.weight&&b.reps>a.reps)?b:a);if(!points.has(e.id))points.set(e.id,{name:e.name,basis:e.basis,unit:e.unit,points:[]});points.get(e.id).points.push({date:s.date,v:best.weight,reps:best.reps,deload:s.deload});}
 if(!points.has(selectedLift))selectedLift=points.keys().next().value||'';
 const lift=points.get(selectedLift),total=allSessionDates(state).length,weekNow=weekSnapshot(state),rangeStart=sinceDays(liftRange),metrics=selectedLift?liftMetrics(state,selectedLift,rangeStart):null,visibleSessions=sessions.filter(s=>historyFilter==='all'||historyFilter==='deload'&&s.deload||historyFilter===s.dayId);
 main.innerHTML=`<h2 class="daytitle">Your progress</h2><p class="lead">Actual completed work, one session at a time.</p><div class="metric-grid"><div><strong>${weekNow.sessions}/${weekNow.goal}</strong><span>This week</span></div><div><strong>${total}</strong><span>Sessions${state.legacy?' incl. original':''}</span></div><div><strong>${currentStreak(state)}</strong><span>Week streak</span></div><div><strong>${trend.current===null?'—':trend.current.toFixed(1)}</strong><span>7-day avg · lb</span></div></div>
 <section class="chartcard"><h3>Weekly health scoreboard</h3><div class="health-grid"><div><span>Cardio minutes</span><b>${health.cardioMinutes}/${block.cardioGoal}</b></div><div><span>Cardio days</span><b>${health.cardioDays}</b></div><div><span>Avg steps</span><b>${health.steps===null?'—':Math.round(health.steps).toLocaleString()}</b></div><div><span>Avg sleep</span><b>${health.sleep===null?'—':health.sleep.toFixed(1)+' h'}</b></div></div><p class="muted">Latest shoulder check-in this week: ${esc(health.shoulder||'not logged')}. Averages use logged days only.</p><button class="secondary compact" data-action="wellness">Daily check-in</button></section>
 <section class="chartcard"><h3>Lift history</h3>${lift?`${field('Exercise & equipment',`<select id="liftSelect">${[...points].map(([id,l])=>`<option value="${esc(id)}" ${id===selectedLift?'selected':''}>${esc(l.name)} · ${esc(l.basis)}</option>`).join('')}</select>`)}<div class="range-tabs" aria-label="Lift history range">${[[30,'30D'],[90,'90D'],[365,'1Y'],[0,'All']].map(([n,label])=>`<button class="secondary compact ${liftRange===n?'selected':''}" data-range="${n}" aria-pressed="${liftRange===n}">${label}</button>`).join('')}</div>${metrics?`<div class="lift-metrics"><div><span>Heaviest normal set</span><b>${metrics.best?metrics.best.weight+' × '+metrics.best.reps:'—'}</b></div><div><span>${metrics.estimate!==null?'Estimated 1RM (lb)':'Best result'}</span><b>${metrics.estimate??(metrics.resultBest?metrics.resultBest.reps+' '+metrics.unit:'—')}</b></div></div>`:''}<p class="muted">${lift.unit==='reps'?'Completed load · '+esc(lift.basis):'Best completed result · '+esc(lift.unit)}. ${metrics?.estimate!==null&&metrics?.estimate!==undefined?'Estimated 1RM uses sets of 1–12 reps; not a tested max. ':''}Compare results too; a heavier load alone does not prove a strength gain.</p>${lineChart(lift.points.filter(p=>p.date>=rangeStart).map(p=>({...p,v:lift.unit!=='reps'||(lift.basis==='added lb'&&lift.points.every(q=>q.v===0))?p.reps:p.v})),lift.name+(lift.unit!=='reps'||(lift.basis==='added lb'&&lift.points.every(q=>q.v===0))?' result':' actual load'))}<details><summary>Set results & rep progress</summary><table><thead><tr><th>Date</th><th>Load</th><th>${esc(lift.unit)}</th><th>Mode</th></tr></thead><tbody>${lift.points.filter(p=>p.date>=rangeStart).slice().reverse().map(p=>`<tr><td>${displayDate(p.date)}</td><td>${p.v}</td><td>${p.reps}</td><td>${p.deload?'Deload':'Normal'}</td></tr>`).join('')}</tbody></table></details>`:'<p class="empty">Finish a workout to see its actual loads and reps here.</p>'}</section>
 <section class="chartcard"><h3>Body weight</h3><p class="muted">Goal: ${state.settings.goal==='bulk'?'Gain':state.settings.goal==='cut'?'Lose':'Maintain'} · ${trend.range[0]} to ${trend.range[1]} lb/week. Adjust your goal in Settings.</p><p class="suggestion">${trend.delta===null?'Log weigh-ins across two weeks for a comparison.':`${trend.delta>0?'+':''}${trend.delta.toFixed(2)} lb versus the previous 7 days${trend.onPace?' · Within target range':' · Outside target range'}`}</p>${lineChart(state.measurements.bw.map(m=>({date:m.date,v:m.v})),'Body weight in pounds')}<p class="muted">The average uses the last 7 calendar days, averaging duplicate same-day weigh-ins first.</p>${['waist','arm'].map(k=>{const a=[...state.measurements[k]].sort((a,b)=>a.date.localeCompare(b.date));return `<p class="muted">${k==='waist'?'Waist':'Flexed arm'}: ${a.length?`${a.at(-1).v} in · ${displayDate(a.at(-1).date)}`:'no measurements yet'}</p>`;}).join('')}</section>
 <section class="chartcard"><h3>Consistency · last 8 weeks</h3>${week.map(w=>`<div class="barrow"><span>${displayDate(w.date)}</span><i style="width:${w.count/Math.max(...week.map(w=>w.count),1)*100}%"></i><b>${w.count}</b></div>`).join('')}<p class="muted">Weeks begin Monday. Empty weeks break a streak; the current week has time to continue last week’s streak.</p></section>
 <section class="chartcard"><h3>Completed sets this week</h3>${Object.keys(volume).length?Object.entries(volume).map(([g,n])=>`<div class="measrow"><span>${esc(g)}</span><b>${n}</b></div>`).join(''):'<p class="empty">Your completed sets will appear here.</p>'}<p class="muted">Primary exercise groups only; compound sets are not counted again for each assisting muscle. Includes deload sets; original history lacks set details.</p></section>
 <h3 class="section-title">Workout history</h3>${field('Filter sessions',`<select id="historyFilter"><option value="all">All workouts</option><option value="deload" ${historyFilter==='deload'?'selected':''}>Deload</option>${[...new Map([...DAYS.map(d=>[d.id,d.title]),...sessions.map(s=>[s.dayId,DAYS.find(d=>d.id===s.dayId)?.title||s.title])]).entries()].map(([id,title])=>`<option value="${esc(id)}" ${historyFilter===id?'selected':''}>${esc(title)}</option>`).join('')}</select>`)}${visibleSessions.length?visibleSessions.map(s=>`<div class="history-row"><div><b>${esc(s.title)}${s.deload?' · Deload':''}</b><p class="muted">${displayDate(s.date)} · ${completedSets(s)} completed sets${s.cardio?.minutes?' · '+s.cardio.minutes+' min cardio':''}</p></div><button class="secondary" data-edit-session="${esc(s.id)}">Edit</button></div>`).join(''):'<p class="empty">Finished workouts appear here, including shortened sessions.</p>'}
 ${state.legacy?`<details><summary class="section-title">Original history · unverified</summary><p class="notice">Preserved exactly from the old app. Some loads may already include automatic increases; they cannot be reliably corrected without your records. Original date labels are retained.</p>${Object.values(state.legacy.history?.lifts||{}).map(l=>`<div class="chartcard"><h3>${esc(l.name)} · ${esc(l.day||'')}</h3>${lineChart((l.pts||[]).filter(p=>validDate(p.d)&&Number.isFinite(p.w)).map(p=>({date:p.d,v:p.w})),l.name+' original history')}</div>`).join('')||'<p class="muted">No original charts. Saved loads, notes and checkmarks remain in your backup.</p>'}</details>`:''}`;
}
function settings(){
 dialog('Settings & backup',`${field('Training goal',`<select id="goal"><option value="bulk" ${state.settings.goal==='bulk'?'selected':''}>Gain · +0.25 to +0.5 lb/week</option><option value="cut" ${state.settings.goal==='cut'?'selected':''}>Lose · −0.75 to −0.25 lb/week</option><option value="maintain" ${state.settings.goal==='maintain'?'selected':''}>Maintain · ±0.25 lb/week</option></select>`)}
 ${field('Weekly workout target',`<input id="weeklyGoal" type="number" min="1" max="7" step="1" value="${state.settings.weeklyGoal??4}">`)}${field('Available workout time (minutes)',`<input id="minutes" type="number" min="10" max="180" value="${state.settings.minutes}">`)}${field('Personal reminders / current training considerations',`<textarea id="globalNotes" maxlength="10000" placeholder="Your own current notes; update as circumstances change.">${esc(state.settings.notes)}</textarea>`)}
 <button data-action="save-settings">Save settings</button>
 <h3 class="gsec">Keep your history safe</h3><p class="dim">Workouts are saved in this browser. Export regularly and before changing devices or clearing browser data. No automatic cloud sync. On compatible phones, use your browser’s Add to Home Screen option for easier access.</p><div class="actions"><button data-action="export">Export backup</button><button class="secondary" data-action="import">Import backup</button></div><button class="secondary" data-action="merge">Merge another device’s backup</button><p class="dim">Merge adds unique workouts, measurements and daily check-ins, keeps this device’s settings, and refuses conflicting records instead of overwriting them.</p>${store.blocked?'<button data-action="recovery">Export unreadable original data</button>':''}<p class="dim">Import replaces the current device’s data after downloading a safety copy. You can restore either copy later.</p>
 <h3 class="gsec">Using Training Card</h3><p class="dim">Choose a variation and equipment before starting. Enter each set’s load and result, then tap its checkmark. Finish saves completed sets even if you skip exercises. Log RIR (reps in reserve) to enable suggested ATHLOS weight increases. ATHLOS load increases require every planned set at the same weight to meet the rep target, with at least one logged rep in reserve; never increase when technique or comfort suffers. Rebuild sessions hold the load; distance, timed, explosive and drop-set movements use manual progression.</p><p class="dim">Coaching notes are editable. This app does not assess injuries or decide which movements are appropriate for you.</p>`);
}
function logDialog(){
 dialog('Measurements',`<button class="secondary" data-action="wellness">Daily check-in: steps, sleep & cardio</button>`+`${field('Measurement',`<select id="logKind"><option value="bw">Body weight · lb</option><option value="waist">Waist at navel · in</option><option value="arm">Flexed arm · in</option></select>`)}<div class="field-row">${field('Date',`<input id="logDate" type="date" value="${localDate()}" max="${localDate()}">`)}${field('Value',`<input id="logValue" type="number" min="0.01" max="2000" step="0.01" inputmode="decimal">`)}</div><button data-action="add-log">Save measurement</button><h3 class="gsec">Edit a recent entry</h3>${['bw','waist','arm'].flatMap(kind=>state.measurements[kind].map(m=>({...m,kind}))).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,30).map(m=>`<div class="history-row"><div><b>${m.kind==='bw'?'Weight':m.kind==='waist'?'Waist':'Arm'} · ${m.v}</b><p class="muted">${displayDate(m.date)}</p></div><button class="secondary" data-edit-log="${esc(m.id)}" data-kind="${m.kind}">Edit</button></div>`).join('')}`);
}
function wellnessDialog(date=localDate()){
 const w=(state.wellness||[]).find(x=>x.date===date)||{steps:null,sleep:null,cardioMinutes:0,shoulder:'not-logged'};
 dialog('Daily check-in',`<p class="dim">Track recovery and daily movement. Log only additional moderate activity here; cardio recorded in a workout already counts toward your weekly target.</p>${field('Date',`<input type="date" id="wellDate" max="${localDate()}" value="${date}">`)}<div class="field-row">${field('Steps',`<input id="wellSteps" type="number" min="0" max="100000" step="1" value="${w.steps??''}" placeholder="Optional">`)}${field('Sleep hours',`<input id="wellSleep" type="number" min="0" max="24" step="0.1" value="${w.sleep??''}" placeholder="Optional">`)}</div>${field('Additional cardio minutes',`<input id="wellCardio" type="number" min="0" max="300" step="1" value="${w.cardioMinutes}">`)}${field('Shoulder comfort',`<select id="wellShoulder">${['not-logged','comfortable','discomfort','pain'].map(v=>`<option value="${v}" ${v===w.shoulder?'selected':''}>${v==='not-logged'?'Not logged':v[0].toUpperCase()+v.slice(1)}</option>`).join('')}</select>`)}<button data-action="save-wellness">Save check-in</button><p class="dim">If pain recurs or worsens, avoid aggravating movements and seek an assessment. This log is not a diagnosis.</p>`);
}
function download(text,name){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function backup(){download(backupText(state),'training-card-'+localDate()+'.json');}
let timerId,endTime=0,audio=null;
const REST_KEY='training-card-rest-v3';
function writeRest(){try{if(endTime&&state.activeId)sessionStorage.setItem(REST_KEY,JSON.stringify({sessionId:state.activeId,endTime}));else sessionStorage.removeItem(REST_KEY);}catch{}}
function stopRest(){clearInterval(timerId);timerId=null;endTime=0;$('timer').hidden=true;writeRest();}
function armAudio(){try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{});}catch{}}
function renderRest(notify=true){
 const left=Math.max(0,Math.ceil((endTime-Date.now())/1000));$('timer').hidden=false;
 $('timerClock').textContent=`${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`;$('timerLabel').textContent=left?'REST REMAINING':'REST COMPLETE';
 if(!left){clearInterval(timerId);timerId=null;if(notify){announce('Rest complete');try{navigator.vibrate?.(200);const o=audio.createOscillator(),g=audio.createGain();g.gain.value=.1;o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+.2);}catch{}}}
}
function startRest(seconds){clearInterval(timerId);endTime=Date.now()+seconds*1000;armAudio();writeRest();renderRest(false);timerId=setInterval(()=>renderRest(),250);}
function restoreRest(){try{const saved=JSON.parse(sessionStorage.getItem(REST_KEY));if(saved?.sessionId===state.activeId&&Number.isFinite(saved.endTime)&&saved.endTime>Date.now()-60000){endTime=saved.endTime;renderRest(false);if(endTime>Date.now())timerId=setInterval(()=>renderRest(),250);}else stopRest();}catch{stopRest();}}
$('restPlus').onclick=()=>{if(!endTime)return;startRest(Math.max(0,Math.ceil((endTime-Date.now())/1000))+15);};
$('restStop').onclick=stopRest;
let wakeWanted=false,wakeLock=null;
async function acquireWake(){try{if(wakeWanted&&document.visibilityState==='visible'&&!wakeLock){wakeLock=await navigator.wakeLock.request('screen');wakeLock.addEventListener('release',()=>{wakeLock=null;});}}catch{wakeWanted=false;$('wakeBtn').classList.remove('on');$('wakeBtn').setAttribute('aria-pressed','false');announce('Keep awake is unavailable in this browser.');}}
$('wakeBtn').onclick=async()=>{wakeWanted=!wakeWanted;$('wakeBtn').classList.toggle('on',wakeWanted);$('wakeBtn').setAttribute('aria-pressed',String(wakeWanted));if(wakeWanted)await acquireWake();else{await wakeLock?.release();wakeLock=null;}};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')acquireWake();});
window.addEventListener('beforeunload',e=>{if(unsaved||editDraft){e.preventDefault();e.returnValue='';}});
window.addEventListener('storage',e=>{if(e.key==='gym-card-state-v2'){store.blocked=true;unsaved=true;$('storageStatus').textContent='This data changed in another tab. Export any local changes, then reload before continuing.';$('storageStatus').classList.add('error');}});

document.addEventListener('click',async event=>{
 const b=event.target.closest('button');if(!b||!state)return;
 try{
  if(b.dataset.day){dayId=b.dataset.day;deload=false;render();return;}
  if(b.dataset.view){if(!abandonEdit())return;view=b.dataset.view;render();window.scrollTo(0,0);return;}
  if(b.dataset.editSession){if(!abandonEdit())return;editingId=b.dataset.editSession;editDraft=clone(state.sessions.find(s=>s.id===editingId));view='workout';expanded.clear();render();window.scrollTo(0,0);return;}
  if(b.dataset.editLog){if(store.blocked)throw Error('Saving is paused. Export recovery data and reload.');const m=state.measurements[b.dataset.kind].find(x=>x.id===b.dataset.editLog);const v=prompt('Correct value:',m.v);if(v!==null&&Number.isFinite(+v)&&+v>0&&+v<=2000){m.v=+v;await persist();modal.close();logDialog();render();}return;}
  const a=b.dataset.action,s=active(),i=+b.dataset.ex,j=+b.dataset.set;
  if(b.dataset.range!==undefined){liftRange=+b.dataset.range;renderProgress();return;}
  if(a==='jump'){document.getElementById(`exercise-${i}`)?.scrollIntoView({behavior:'smooth',block:'start'});return;}
  if(a==='cancel-edit'){if(!abandonEdit())return;view='progress';render();return;}
  if(store.blocked&&['start','set','skip','finish','discard','add-log','save-settings','copy-set','add-set','remove-set','program-mode','save-wellness'].includes(a))throw Error('Saving is paused to protect existing data. Export a backup and reload, or import a valid backup in Settings.');
  if(a==='close'){modal.close();return;}
  if(a==='settings'){if(editingId&&!abandonEdit())return;render();settings();return;}
  if(a==='log'){if(editingId&&!abandonEdit())return;render();logDialog();return;}
  if(a==='program-mode'){if(active())throw Error('Finish or resume the current workout before switching modes.');state.settings.programMode=b.dataset.mode;dayId=recommendedDay(state);deload=false;await persist();render();return;}
  if(a==='wellness'){if(editingId&&!abandonEdit())return;if(modal.open)modal.close();wellnessDialog();return;}
  if(a==='save-wellness'){
   const date=$('wellDate').value,steps=$('wellSteps').value===''?null:+$('wellSteps').value,sleep=$('wellSleep').value===''?null:+$('wellSleep').value,cardioMinutes=+$('wellCardio').value,shoulder=$('wellShoulder').value;
   if(!validDate(date)||date>localDate()||[...modal.querySelectorAll('input')].some(el=>!el.checkValidity()))throw Error('Enter valid check-in values.');
   const candidate=clone(state);candidate.wellness=(candidate.wellness||[]).filter(x=>x.date!==date);candidate.wellness.push({date,steps,sleep,cardioMinutes,shoulder});validate(candidate);if(!await store.save(candidate))throw Error('Check-in could not be saved.');state=candidate;modal.close();render();announce('Daily check-in saved');return;
  }
  if(a==='save-settings'){const minutes=+$('minutes').value;if(minutes<10||minutes>180||!Number.isFinite(minutes))throw Error('Choose 10–180 minutes.');const weeklyGoal=+$('weeklyGoal').value;if(!Number.isInteger(weeklyGoal)||weeklyGoal<1||weeklyGoal>7)throw Error('Choose 1–7 workouts per week.');state.settings={...state.settings,goal:$('goal').value,minutes,weeklyGoal,notes:$('globalNotes').value};await persist();modal.close();render();return;}
  if(a==='export'){backup();return;}if(a==='recovery'){download(store.lastRaw||'','training-card-recovery.txt');return;}
  if(a==='import'||a==='merge'){importMode=a==='merge'?'merge':'replace';$('importFile').click();return;}
  if(a==='deload'){deload=!deload;render();return;}
  if(a==='start'){const invalid=[...main.querySelectorAll('input,select,textarea')].find(el=>!el.checkValidity());if(invalid){invalid.closest('details')?.setAttribute('open','');invalid.reportValidity();return;}createSession(state,currentDay(),variantMeta,{deload,returning:phase(state).returning});expanded.clear();await persist();render();return;}
  if(a==='copy-set'){const e=s.exercises[i],target=e.sets.find(t=>!t.done),last=e.sets.filter(t=>t.done).at(-1)||lastExercise(state,e.id,s.id)?.sets.filter(t=>t.done).at(-1);if(!target||!last)return;target.weight=last.weight;target.reps=last.reps;target.rir=null;s.updatedAt=new Date().toISOString();await persist();render();announce('Copied values. Adjust the actual result and check off when done.');return;}
  if(a==='add-set'||a==='remove-set'){const e=s.exercises[i];if(a==='add-set'&&e.sets.length<30){e.sets.push({weight:e.sets.at(-1)?.weight??null,reps:null,rir:null,done:false});expanded.add(e.slotId);}else if(a==='remove-set'&&e.sets.length>1&&!e.sets.at(-1).done){e.sets.pop();e.partial=true;}s.updatedAt=new Date().toISOString();await persist();render();return;}
  if(a==='set'){
   const invalid=[...main.querySelectorAll('input')].find(el=>!el.checkValidity());if(invalid){invalid.reportValidity();return;}
   const e=s.exercises[i],t=e.sets[j];if(!t.done&&(t.weight===null||t.reps===null||t.reps<=0))throw Error('Enter a weight (0 for bodyweight) and a positive result before checking this set.');
   t.done=!t.done;s.updatedAt=new Date().toISOString();if(t.done&&!editingId)startRest(e.rest);await persist();render();return;
  }
  if(a==='skip'){
   const e=s.exercises[i];if(e.skipped)e.skipped=false;
   else if(e.sets.some(t=>t.done)){if(!confirm('Keep completed sets and remove the remaining planned sets?'))return;e.sets=e.sets.filter(t=>t.done);e.partial=true;}
   else e.skipped=true;s.updatedAt=new Date().toISOString();await persist();render();return;
  }
  if(a==='rest'){if(editingId)throw Error('Rest timers are for active workouts.');startRest(s.exercises[i].rest);return;}
  if(a==='discard'){if(!confirm('Discard this in-progress workout? Finished history will stay unchanged.'))return;state.sessions=state.sessions.filter(x=>x.id!==s.id);state.activeId=null;clearEdit();stopRest();await persist();render();return;}
  if(a==='leave'){view='progress';await persist();render();return;}
  if(a==='finish'){
   const invalid=[...main.querySelectorAll('input')].find(el=>!el.checkValidity());if(invalid){invalid.reportValidity();return;}
   const pending=s.exercises.reduce((n,e)=>n+(e.skipped?0:e.sets.filter(t=>!t.done).length),0);
   if(pending&&!confirm(`Finish with ${completedSets(s)} completed sets and ${pending} unfinished sets? Your completed work will be saved.`))return;
   if(editingId){const candidate=clone(state);candidate.sessions[candidate.sessions.findIndex(x=>x.id===editingId)]=clone(s);finishSession(candidate,s.id);validate(candidate);if(!await store.save(candidate))throw Error('Corrections could not be saved. The original workout is unchanged.');state=candidate;clearEdit();}else{finishSession(state,s.id);await persist();}dayId=recommendedDay(state);deload=false;view='progress';stopRest();render();window.scrollTo(0,0);announce(unsaved?'Workout recorded on screen; export backup because saving failed.':'Workout saved');return;
  }
  if(a==='add-log'){
   const v=+$('logValue').value,date=$('logDate').value,kind=$('logKind').value;
   if(!Number.isFinite(v)||v<=0||v>2000||!validDate(date)||date>localDate())throw Error('Enter a valid date and positive measurement.');
   state.measurements[kind].push({id:uid(),date,v});await persist();modal.close();logDialog();render();return;
  }
 }catch(error){showError(error);}
});
document.addEventListener('input',event=>{
 const el=event.target,s=active();
 if(store.blocked)return;
 if(el.dataset.value){
  const key=el.dataset.value,v=el.value===''?null:Number(el.value),max=key==='rir'?10:key==='reps'?1000:10000;
  if(v!==null&&(!Number.isFinite(v)||v<0||v>max)){el.setCustomValidity('Enter a valid nonnegative value.');return;}el.setCustomValidity('');
  const t=s.exercises[+el.dataset.ex].sets[+el.dataset.set];t[key]=v;if(t.done&&(t.weight===null||t.reps===null||t.reps<=0)){t.done=false;const b=el.closest('.setgrid').querySelector('.pip');b.classList.remove('done');b.setAttribute('aria-pressed','false');b.textContent=String(+el.dataset.set+1);el.closest('.setgrid').classList.remove('completed');}s.updatedAt=new Date().toISOString();persist();
 }
 if(el.hasAttribute('data-cardio-minutes')&&s?.cardio){
  const v=el.value===''?0:Number(el.value);if(!Number.isInteger(v)||v<0||v>300){el.setCustomValidity('Enter 0–300 actual minutes.');return;}el.setCustomValidity('');s.cardio.minutes=v;s.updatedAt=new Date().toISOString();persist();
 }
 if(el.dataset.exNote!==undefined){s.exercises[+el.dataset.exNote].note=el.value;s.updatedAt=new Date().toISOString();persist();}
});
document.addEventListener('change',event=>{
 const el=event.target;
 if(store.blocked)return;
 try{
  if(el.id==='wellDate'){if(validDate(el.value)&&el.value<=localDate()){modal.close();wellnessDialog(el.value);}return;}
  if(el.dataset.pref){const ex=DAYS.flatMap(d=>d.exercises).find(e=>e.id===el.dataset.slot),p=pref(ex),v=ex.variants.find(v=>v.id===p.variantId)||ex.variants[0],meta=variantMeta(ex,v);
   const next={variantId:v.id,equipment:'',note:(ex.legacyKey&&!p.equipment&&v.id===ex.variants[0].id?state.legacy?.exNotes?.[ex.legacyKey]:null)??'',basis:meta.basis,increment:meta.increment,...p};
   if(el.dataset.pref==='increment'&&(!Number.isFinite(+el.value)||+el.value<.25||+el.value>100))throw Error('Choose an increment from 0.25–100 lb.');
   if(el.dataset.pref==='setCount'&&(!Number.isInteger(+el.value)||+el.value<1||+el.value>12))throw Error('Choose 1–12 sets.');
   if(el.dataset.pref==='rest'&&(!Number.isInteger(+el.value)||+el.value<15||+el.value>600))throw Error('Choose 15–600 seconds of rest.');
   next[el.dataset.pref]=['increment','setCount','rest'].includes(el.dataset.pref)?+el.value:el.value;
   if(el.dataset.pref==='variantId')next.basis=variantMeta(ex,ex.variants.find(v=>v.id===el.value)).basis;
   state.preferences[ex.id]=next;persist();{const card=el.closest('.ex'),selected=ex.variants.find(v=>v.id===next.variantId)||ex.variants[0],m=variantMeta(ex,selected);card.querySelector('h3').textContent=selected.name;card.querySelector('.reps').textContent=`${effectiveCount(ex)} × ${m.target}`;card.querySelector('.target-line').textContent=`${planLoad(ex,selected,next,m)} · ${next.rest??ex.rest}s rest`;if(el.dataset.pref==='variantId')card.querySelector('[data-pref=basis]').value=next.basis;const day=currentDay();main.querySelector('.plan-facts span:first-child b').textContent=day.exercises.reduce((n,e)=>n+effectiveCount(e),0);main.querySelector('.plan-facts span:nth-child(2) b').textContent='~'+estimatedMinutes(day,state.preferences,deload,phase(state).returning);}
  }
  if(el.hasAttribute('data-session-date')){if(!validDate(el.value)||el.value>localDate())throw Error('Choose a valid date, today or earlier.');active().date=el.value;active().updatedAt=new Date().toISOString();persist();}
  if(el.id==='liftSelect'){selectedLift=el.value;renderProgress();}
  if(el.id==='historyFilter'){historyFilter=el.value;renderProgress();}
 }catch(error){showError(error);render();}
});
$('importFile').onchange=async event=>{
 const file=event.target.files[0];if(!file)return;
 try{if(file.size>10*1024*1024)throw Error('Backup is larger than 10 MB.');let next=parseBackup(await file.text());
  if(importMode==='merge'){if(store.blocked)throw Error('Saving is paused. Export your recovery data and restore a valid backup first.');const merged=mergeBackups(state,next);if(!confirm(`Merge ${merged.sessions} new workouts and ${merged.measurements} new measurements and ${merged.wellness} check-ins? Existing records and settings will be kept. A safety copy downloads first.`))return;next=merged.state;}else if(!confirm('Replace this device’s workouts and settings with this backup? A safety copy of the current data will download first.'))return;
  if(store.blocked&&store.lastRaw)download(store.lastRaw,'training-card-recovery-before-import.txt');else backup();
  next=setupProgram(next);if(!await store.replace(next))throw Error('Import could not be saved. The current screen has not been replaced.');
  state=next;clearEdit();stopRest();dayId=recommendedDay(state);view='workout';modal.close();render();announce(importMode==='merge'?'Backup merged':'Backup imported');
 }catch(error){showError(error);}finally{event.target.value='';}
};
state=setupProgram(await store.load());dayId=recommendedDay(state);render();if(!store.blocked)await persist();restoreRest();
if('serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('./sw.js').catch(()=>{});
