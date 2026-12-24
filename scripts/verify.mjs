import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import vm from 'node:vm';
import { build } from 'esbuild';
const values = new Map();
let failOnce = false;
globalThis.localStorage = {getItem:k=>values.get(k)??null,setItem:(k,v)=>{if(failOnce){failOnce=false;throw new Error('quota');}values.set(k,String(v));},removeItem:k=>values.delete(k)};
globalThis.window = { dispatchEvent(){} };
async function load(path) {
 const result=await build({entryPoints:[path],bundle:true,platform:'node',format:'cjs',write:false});
 const mod={exports:{}};vm.runInNewContext(result.outputFiles[0].text,{module:mod,exports:mod.exports,require:()=>{},localStorage,window,Event,Date,console,Float32Array,Math,Map,Set});return mod.exports;
}
process.env.TZ='Asia/Yerevan';
const storage=await load('src/storage.js'), journey=await load('src/journey.js'), pitch=await load('src/pitch.js'), theory=await load('src/theory.js'), practice=await load('src/practice.js'), charts=await load('src/charts.js');
assert.equal(storage.localDay(new Date('2026-11-30T21:00:00Z')), '2026-12-01');
journey.recordAnswer('maj',true);
for(let i=0;i<200;i++) {
 const question=journey.makeQuestion(journey.LEVELS[1],false,[journey.LEVELS[0]]);
 assert.ok(question.levelId==='maj'||question.levelId==='min');
 if(question.isReview){assert.equal(question.levelId,'maj');journey.recordAnswer(question.levelId,false);break;}
}
assert.equal(journey.levelState(journey.loadJourney(),'min').total,0,'review must not credit new level');
assert.ok(journey.levelState(journey.loadJourney(),'maj').dueAt>Date.now(),'review scheduled');
for(const level of journey.SCALE_LEVELS) for(let i=0;i<15;i++) {const q=journey.makeScaleQuestion(level,false);assert.equal(q.levelId,level.id);assert.equal(q.options.filter(o=>o.correct).length,1);}
for(const level of journey.LEVELS) for(let i=0;i<30;i++) {const q=journey.makeQuestion(level,false);assert.equal(q.levelId,level.id);assert.equal(q.options.filter(o=>o.correct).length,1);}
const backup=storage.exportBackup();storage.resetProgress('journey');assert.equal(journey.loadJourney().levels.maj,undefined);storage.importBackup(backup);assert.ok(journey.loadJourney().levels.maj);
const before=JSON.parse(storage.exportBackup()).data;assert.throws(()=>storage.importBackup('{"app":"other"}'));assert.deepEqual(JSON.parse(storage.exportBackup()).data,before);
const invalidDaily=JSON.parse(backup);invalidDaily.data['gl-daily-v1']={stage:'play',question:{sym:'invalid'}};assert.throws(()=>storage.importBackup(JSON.stringify(invalidDaily)));
const invalidAchievement=JSON.parse(backup);invalidAchievement.data['gl-journey-v1'].ach={first:{bad:true}};assert.throws(()=>storage.importBackup(JSON.stringify(invalidAchievement)));
const broken=JSON.parse(backup);broken.data['gl-stats-v1']={spell:{total:'bad',correct:1,streak:1,best:1}};assert.throws(()=>storage.importBackup(JSON.stringify(broken)));
const previous=new Map(values);failOnce=true;assert.throws(()=>storage.importBackup(backup));assert.deepEqual(values,previous,'restore rolls back on storage failure');
storage.writeData('gl-practice-v1',{days:{'2026-12-01':50},goalMin:8});storage.resetProgress('drills');assert.equal(storage.readData('gl-practice-v1',{}).days['2026-12-01'],50);storage.resetProgress('all');assert.deepEqual([...values.keys()],['gl-charts-v1'],'reset all clears progress but keeps chord charts');
for(const rate of [44100,48000]) for(const frequency of [82.4069,110,146.832,196,246.942,329.628,440,659.255]) {
 const samples=Float32Array.from({length:4096},(_,i)=>0.3*Math.sin(2*Math.PI*frequency*i/rate)+0.12*Math.sin(4*Math.PI*frequency*i/rate));
 const detected=pitch.detectPitch(samples,rate);assert.ok(detected && Math.abs(1200*Math.log2(detected/frequency))<5,`${frequency}Hz detected as ${detected}`);
}
assert.equal(pitch.detectPitch(new Float32Array(4096),48000),null);
const noise=Float32Array.from({length:4096},()=>Math.random()*0.1-0.05);assert.equal(pitch.detectPitch(noise,48000),null);
const audio=await readFile('src/audio.js','utf8');
for(const [,name,map] of audio.matchAll(/const (\w+)_URLS = \{([\s\S]*?)\n\};/g)) {
 const folder=name.toLowerCase();for(const [,file] of map.matchAll(/: '([^']+\.mp3)'/g))assert.ok((await readdir(`public/samples/${folder}`)).includes(file),`${folder}/${file} missing`);
}
{
 const tuning=await load('src/tuning.js');const std=[40,45,50,55,59,64];
 // E♭2 on the low E string is 100 cents flat, not "in tune" on E♭.
 let r=tuning.tunerReading(39,{strings:std});assert.equal(r.target,40);assert.equal(r.cents,-100);assert.equal(r.string,0);
 r=tuning.tunerReading(39,{mode:'chromatic',strings:std});assert.equal(r.target,39);assert.equal(r.cents,0);assert.equal(r.string,null);
 r=tuning.tunerReading(39.8,{strings:std});assert.equal(r.cents,-20);
 r=tuning.tunerReading(43,{strings:std,locked:0});assert.equal(r.target,40);assert.equal(r.cents,300,'a tapped string is the target');
 r=tuning.tunerReading(43,{strings:std});assert.equal(r.target,45,'auto picks the nearest string');
}
console.log('PASS: question generation, concept credit, review scheduling, backup round-trip, invalid backups, rollback, scoped resets, pitch detection, silence/noise rejection, instrument assets, tuner targets.');

// ─── v4 regression checks ───────────────────────────────────────────────
// theory: every movable grip sounds exactly the degrees it is labelled with
for(const fam of theory.SHAPE_FAMILIES) for(const [sym,shape] of Object.entries(fam.shapes)) for(const root of theory.DRILL_ROOTS){
 const g=theory.gripFor(shape,fam.anchor,root);const degs=shape.degs.filter(Boolean);
 g.midis.forEach((m,i)=>assert.equal(m%12,theory.pc(theory.noteForDegree(root,degs[i])),`${fam.family} ${root}${sym} string ${i}`));
}
// Boxes "Play scale": one ascending run, each pitch once, from the lowest root, inside the box
for (const sc of theory.SCALES) for (const root of ['A','C','F#']) {
 const pos=theory.scalePositions(root,sc.d);
 for (const win of [null,...theory.scaleBoxes(root,sc.d)]) {
  const run=theory.scaleRun(pos,win);if(!run.length)continue;
  for(let i=1;i<run.length;i++)assert.ok(run[i].midi>run[i-1].midi,`${root} ${sc.name}: run repeats or falls`);
  for(const n of run){assert.equal(theory.TUNING[n.string]+n.fret,n.midi);if(win)assert.ok(n.fret>=win.from&&n.fret<=win.to);}
  assert.ok(run.length<=sc.d.length*2+1);
 }
}
// journey: scale diagnosis handles scales with two forms of one degree
const blues=journey.diagnoseScale('A','Minor pentatonic','Blues',false);
assert.ok(blues.some(l=>l.includes('♭5')&&l.includes('leaves out')),blues.join(' | '));
assert.ok(!blues.some(l=>l.includes("missing")),'minor pentatonic is not missing anything from blues');
const bebop=journey.diagnoseScale('C','Mixolydian','Bebop dominant',false);
assert.ok(bebop.some(l=>l.includes('leaves out')&&l.includes('7 (B)')),bebop.join(' | '));
// journey: double-flat degree explained as "flatten twice"
for(let i=0;i<400;i++){const q=journey.makeQuestion(journey.LEVELS[8],false);if(q.type==='degree'&&q.prompt.includes('diminished 7th')){assert.ok(q.explain().join(' ').includes('flatten twice'));break;}}
// practice days: an answer marks today; the streak counts back from yesterday until today has one
values.clear();
assert.equal(practice.getStreak(),0,'no days, no streak');
const dayBefore=(n)=>{const d=new Date();d.setDate(d.getDate()-n);return storage.localDay(d);};
storage.writeData('gl-practice-v1',{days:{[dayBefore(1)]:40,[dayBefore(2)]:1},goalMin:8}); // old timer data (seconds) still counts
assert.equal(practice.getStreak(),2,'an unfinished today keeps the streak');
practice.markPracticeDay();practice.markPracticeDay();
assert.equal(storage.readData('gl-practice-v1',{}).days[storage.localDay()],1,'a day is marked once');
assert.equal(practice.getStreak(),3,'today extends the streak');
const noGoal=JSON.parse(storage.exportBackup());noGoal.data['gl-practice-v1']={days:{[storage.localDay()]:1}};storage.importBackup(JSON.stringify(noGoal)); // backups without the old goal restore
// audio: the nylon file named D5 sounds D#5 and is mapped there
assert.match(audio,/'D#5': 'D5\.mp3'/);
assert.doesNotMatch(audio,/\bD5: 'D5\.mp3'/);
// daily session with per-option explanations survives backup validation
const daily={day:storage.localDay(),stage:'review',index:0,correct:0,lessonId:'maj',reviewId:'maj',picked:null,question:{levelId:'maj',root:'C',sym:'',prompt:'Spell C',options:[{label:'C E G',correct:true},{label:'C Eb G',correct:false}],explanation:['x'],explanations:[['a'],['b']]}};
const withDaily=JSON.parse(storage.exportBackup());withDaily.data['gl-daily-v1']=daily;storage.importBackup(JSON.stringify(withDaily));
daily.question.explanations=[['a']];withDaily.data['gl-daily-v1']=daily;assert.throws(()=>storage.importBackup(JSON.stringify(withDaily)),'mismatched explanations rejected');
console.log('PASS: grip spellings, scale diagnosis, double-flat wording, practice days, nylon tuning map, daily backups.');

// values created inside the vm sandbox have their own Array prototype: compare as JSON
const eq=(a,b,m)=>assert.equal(JSON.stringify(a),JSON.stringify(b),m);
// ─── Chord symbols (Find a chord) ───────────────────────────────────────
{
 const C=(t)=>{const r=charts.parseChord(t);return r.error?'error':r.root+'|'+r.sym;};
 eq(['Dm7','G7','Cmaj7','Bb-7','AbΔ','Gø','F-6','e♭m7','F#o7','Bbm(maj7)','C/E','C69','Cadd9','C7alt','Cmaj7#11','C7sus4','Bbb7','F##m7'].map(C),
  ['D|m7','G|7','C|maj7','Bb|m7','Ab|maj7','G|m7b5','F|m6','Eb|m7','F#|dim7','Bb|mMaj7','C|','C|6','C|','C|7','C|maj7','C|7','A|7','G|m7']);
 for (const sym of Object.keys(theory.CHORD_BY_SYM)) assert.equal(charts.parseChord(`C${sym}`).sym, sym, `round trip C${sym}`);
 assert.ok(charts.parseChord('C7b9').note,'simplifications are reported');
 for (const bad of ['H7','Cxyz#','']) assert.ok(charts.parseChord(bad).error, `error expected for ${JSON.stringify(bad)}`);
 // Saved chord charts from older versions stay in backups and are never cleared by resets.
 values.clear();
 values.set('gl-charts-v1',JSON.stringify({charts:[{id:'c1',name:'Test',text:'| Dm7 G7 | Cmaj7 |',key:'C',tempo:120}]}));
 const withCharts=storage.exportBackup();assert.ok(JSON.parse(withCharts).data['gl-charts-v1'].charts.length===1);
 storage.resetProgress('all');assert.ok(values.has('gl-charts-v1'),'reset all keeps charts');
 values.delete('gl-charts-v1');
 storage.importBackup(withCharts);assert.equal(JSON.parse(values.get('gl-charts-v1')).charts.length,1,'backup restores charts');
 const old=JSON.parse(withCharts);delete old.data['gl-charts-v1'];storage.importBackup(JSON.stringify(old));assert.equal(JSON.parse(values.get('gl-charts-v1')).charts.length,1,'backups without charts keep current charts');
 const evil=JSON.parse(withCharts);evil.data['gl-charts-v1'].charts[0].tempo=9999;assert.throws(()=>storage.importBackup(JSON.stringify(evil)),/Invalid chord charts/);
}

// new scales are spelled with one letter per degree
for (const name of ['Lydian dominant','Altered','Diminished (whole-half)']) for (const r of theory.DRILL_ROOTS) {
 const notes=theory.scaleNotes(r,theory.SCALES.find(s=>s.name===name).d);assert.equal(new Set(notes.map(theory.pc)).size,notes.length,`${r} ${name} has no duplicate pitches`);
}

// ─── v4.1: walking bass for 1, 2 and 4 chords per bar ───────────────────
for (const bars of [[[{root:'C',sym:'maj7'}]],[[{root:'D',sym:'m7'},{root:'G',sym:'7'}]],[[{root:'C',sym:''},{root:'A',sym:'m7'},{root:'D',sym:'m7'},{root:'G',sym:'7'}]]]) {
 for (let k=0;k<20;k++){const line=theory.walkingBass([...bars,...bars]);assert.equal(line.length,8);assert.ok(line.every(m=>m>=28&&m<=50),'bass stays in E1–D3');}
}
{const line=theory.walkingBass([[{root:'C',sym:''},{root:'A',sym:'m7'},{root:'D',sym:'m7'},{root:'G',sym:'7'}]]);eq(line.map(m=>m%12),[0,9,2,7],'one root per beat');}

// ─── playing history: self-reported; older saves with microphone counts still load
{
 values.clear();
 storage.recordPlaying('C','maj7');storage.recordPlaying('C','maj7');
 let d=storage.readData('gl-playing-v1',{})['C:maj7'];assert.equal(d.count,2);assert.equal(d.verified,0);
 storage.writeData('gl-playing-v1',{'C:maj7':{count:2,date:'2026-01-01',verified:1}});storage.recordPlaying('C','maj7');
 d=storage.readData('gl-playing-v1',{})['C:maj7'];assert.equal(d.count,3);assert.equal(d.verified,1,'older counts are kept');
 const b=JSON.parse(storage.exportBackup());b.data['gl-playing-v1']['C:maj7'].verified=5;assert.throws(()=>storage.importBackup(JSON.stringify(b)),/playing history/);
}
console.log('PASS: chord symbols, saved charts kept in backups, scale spellings, walking bass, playing history.');

// ─── v4.1: chart roots never show double accidentals ────────────────────
for (const key of theory.DRILL_ROOTS) for (const c of theory.jazzBlues(key).flat()) assert.ok(c.root.length<=2,`${key}: ${c.root}`);

// ─── Real instrument samples: each file sounds the note its name says ───
// Decodes every MP3 with ffmpeg (skipped when ffmpeg is not installed) and
// runs the app's own pitch detector on it. This catches mislabelled samples.
{
 const { execFileSync } = await import('node:child_process');
 let ffmpeg = true; try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); } catch { ffmpeg = false; }
 if (!ffmpeg) console.log('SKIP: real-sample pitch check (ffmpeg not found)');
 else {
  const PCN={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
  const midiOf=(note)=>{const m=note.match(/^([A-G])(#?)(\d)$/);return 12*(+m[3]+1)+PCN[m[1]]+(m[2]?1:0);};
  let checked=0, skipped=0;
  for (const [,name,map] of audio.matchAll(/const (\w+)_URLS = \{([\s\S]*?)\n\};/g)) {
   for (const [,note,file] of map.matchAll(/'?([A-G]#?\d)'?: '([^']+\.mp3)'/g)) {
    if (midiOf(note) < 36) { skipped++; continue; } // below the detector's 65 Hz floor (low bass notes)
    const raw=execFileSync('ffmpeg',['-v','quiet','-i',`public/samples/${name.toLowerCase()}/${file}`,'-t','1.2','-ac','1','-ar','44100','-f','f32le','-']);
    const all=new Float32Array(raw.buffer,raw.byteOffset,Math.floor(raw.length/4));
    // median of detections over the sustained part of the note
    const found=[];for(let s=4410;s+4096<all.length;s+=2205){const f=pitch.detectPitch(all.subarray(s,s+4096),44100);if(f)found.push(69+12*Math.log2(f/440));}
    assert.ok(found.length>=3,`${name}/${file}: no clear pitch`);
    const pcs=found.map(m=>((Math.round(m)%12)+12)%12);const target=midiOf(note)%12;
    const share=pcs.filter(p=>p===target).length/pcs.length;
    assert.ok(share>=0.6,`${name}/${file} is mapped to ${note} but sounds ${['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'][pcs.sort((a,b)=>pcs.filter(x=>x===b).length-pcs.filter(x=>x===a).length)[0]]} (${Math.round(share*100)}% match)`);
    checked++;
   }
  }
  assert.equal(checked+skipped,61,'every mapped sample considered');
  console.log(`PASS: ${checked} instrument samples sound the notes they are mapped to (${skipped} low bass notes below the detector range skipped).`);
 }
}

// ─── Today "practice your mistakes" list is validated in backups ────────
{
 values.clear();
 const q={levelId:'maj',root:'C',sym:'',prompt:'Spell C',options:[{label:'C E G',correct:true},{label:'C Eb G',correct:false}],explanation:['x']};
 const make=(mistakes)=>{const b=JSON.parse(storage.exportBackup());b.data['gl-daily-v1']={day:storage.localDay(),stage:'retry',index:0,correct:7,lessonId:'maj',reviewId:'maj',picked:null,question:q,mistakes};return JSON.stringify(b);};
 storage.importBackup(make([q]));
 for (const bad of [[{prompt:'broken'}], 'x', [q,q,q,q,q,q,q,q,q], [{...q,options:[]}], [{...q,root:'H'}]]) assert.throws(()=>storage.importBackup(make(bad)),/Invalid daily session/,JSON.stringify(bad).slice(0,40));
 console.log('PASS: daily-session mistakes list validated in backups.');
}

{
  const { COURSE_KEY } = await import('../src/foundations.js');
  const saved = { lastDay: '', index: 1, completed: 1, stage: 'check', review: 0, struggled: true };
  storage.writeData(COURSE_KEY, saved);
  const snapshot = JSON.parse(storage.exportBackup());
  storage.resetProgress('journey');
  assert.equal(values.has(COURSE_KEY), false);
  storage.importBackup(JSON.stringify(snapshot));
  assert.deepEqual(JSON.parse(values.get(COURSE_KEY)), saved);
  snapshot.data[COURSE_KEY].index = 100;
  assert.throws(() => storage.importBackup(JSON.stringify(snapshot)), /beginner lessons/);
  delete snapshot.data[COURSE_KEY];
  storage.importBackup(JSON.stringify(snapshot));
  assert.deepEqual(JSON.parse(values.get(COURSE_KEY)), saved, 'older backups preserve beginner progress');
  console.log('PASS: beginner lesson backup, restore, validation and reset.');
}

{
  const eq = (x, y, m) => assert.deepEqual(JSON.parse(JSON.stringify(x)), JSON.parse(JSON.stringify(y)), m);
  // ─── Learner profile: placement evidence, migration, daily session ───
  const L = await load('src/learner.js');
  const T = await import('../src/theoryCourses.js');
  const { PLACEMENT, INITIAL } = T;
  const ask = (answers) => ({ ...L.EMPTY.placement, answers, source: 'check', intro: true });
  assert.equal(PLACEMENT.length, 10, 'two questions for each of five topics');
  // Everything right: every topic known, the last course suggested.
  const allRight = PLACEMENT.map(q => q.answer);
  assert.equal(L.nextPlacementIndex(ask(allRight)), null);
  assert.ok(L.topicResults(ask(allRight)).every(t => t.status === 'known'));
  assert.equal(L.recommendedCourse(ask(allRight)), 4);
  // Unsure learner: one right, then "not sure". Stops after two gap topics in a row.
  const unsure = [PLACEMENT[0].answer, null, null, null, null, null];
  assert.equal(L.nextPlacementIndex(ask(unsure.slice(0, 4))), 4, 'one gap topic is not enough to stop');
  assert.equal(L.nextPlacementIndex(ask(unsure)), null, 'two gap topics in a row end the check');
  eq(L.topicResults(ask(unsure)).map(t => t.status), ['partly', 'gap', 'gap', 'unchecked', 'unchecked']);
  assert.equal(L.recommendedCourse(ask(unsure)), 0, 'unchecked topics are never treated as known');
  // Gaps that are not consecutive keep the check going; the first gap decides.
  const mixed = [...allRight.slice(0, 2), null, null, ...allRight.slice(4, 6)];
  assert.equal(L.nextPlacementIndex(ask(mixed)), 6);
  assert.equal(L.recommendedCourse(ask(mixed)), 1);
  // Choosing topics yourself.
  const self = L.selfPlacement(structuredClone(L.EMPTY), [1, 0]);
  assert.equal(L.recommendedCourse(self.placement), 2);
  assert.ok(L.validProfile(self));

  // Migration: a 4.2 plan with an unfinished drill keeps its course, lessons and questions.
  const rng = T.makeRng('m');
  const queue = [T.generate('resolve', rng), { ...T.generate('letters', rng), review: true }];
  const v2 = { ...INITIAL, answers: allRight.slice(0, 8), course: 4, lesson: 0, queue, size: 2, finished: ['letters'] };
  const v3 = L.migrateProfile(v2, '2026-12-01');
  assert.ok(L.validProfile(v3));
  assert.equal(v3.course, 4); eq(v3.finished, ['letters']);
  assert.equal(v3.session.stage, 'practice'); assert.equal(v3.session.practice.length, 2);
  eq(v3.placement.answers, v2.answers); assert.equal(v3.placement.source, 'migrated');
  assert.equal(L.topicResults(v3.placement)[4].status, 'unchecked', 'jazz harmony was not asked in 4.2');
  const v1 = { answers: allRight.slice(0, 8), course: 3, lesson: 1, queue: [1, 0], finished: [0, 1, 2] };
  eq(L.migrateProfile(v1, '2026-12-01').finished, ['letters', 'accidentals', 'count-interval']);
  assert.equal(L.migrateProfile({ junk: true }, '2026-12-01'), null);
  assert.ok(!L.validProfile({ ...v3, course: 9 }));
  assert.ok(!L.validProfile({ ...v3, session: { ...v3.session, picked: 7 } }));

  // Coming back after a break: a longer review of the most recent lessons, said up front.
  {
    const base = { ...L.chooseCourse(structuredClone(L.EMPTY), 0), finished: ['letters', 'half-steps'], lastDone: '2026-12-01',
      history: [{ day: '2026-11-30', lessonId: 'letters', right: 4, total: 4 }, { day: '2026-12-01', lessonId: 'half-steps', right: 4, total: 4 }] };
    assert.equal(L.daysAway(base, '2026-12-03'), 2); assert.equal(L.daysAway(base, '2026-12-10'), 9);
    assert.equal(L.daysAway({ ...L.EMPTY, finished: [] }, '2026-12-10'), null, 'no practice yet: no break');
    assert.ok(!L.isComeback(base, '2026-12-07') && L.isComeback(base, '2026-12-08'), `a break starts at ${L.BREAK_DAYS} days`);
    const soon = L.startSession(base, L.nextLessonId(base), { today: '2026-12-03', seed: 'w' }).session;
    assert.equal(soon.warmup.length, L.WARMUP_MAX); assert.equal(soon.comeback, undefined);
    const back = L.startSession(base, L.nextLessonId(base), { today: '2026-12-10', seed: 'w' }).session;
    assert.equal(back.warmup.length, L.WARMUP_AFTER_BREAK, 'four review questions after a break'); assert.equal(back.comeback, 9);
    assert.equal(back.warmup[0].lesson, 'half-steps', 'the lesson just before the break comes first');
    assert.ok(L.validProfile({ ...base, session: back }), 'a comeback session saves and loads');
    const one = { ...base, finished: ['letters'], history: [base.history[0]] };
    assert.equal(L.startSession(one, L.nextLessonId(one), { today: '2026-12-10', seed: 'w' }).session.warmup.length, L.WARMUP_AFTER_BREAK, 'one finished lesson still gives four questions');
    assert.equal(L.startSession(base, 'half-steps', { today: '2026-12-10', warmup: false }).session.warmup.length, 0, 'keep going skips it');
    const P = await load('src/practicePlan.js');
    const plan = P.nextPractice(base, { levels: {} }, { today: '2026-12-10' });
    assert.equal(plan.away, 9); assert.match(plan.reason, /4 quick review questions/);
    assert.equal(P.nextPractice(base, { levels: {} }, { today: '2026-12-03' }).away, undefined);
  }

  // A session: no warm-up on the first lesson; a miss returns after one more question.
  let p = L.chooseCourse(structuredClone(L.EMPTY), 0);
  p = L.startSession(p, 'letters', { today: '2026-12-01', seed: 's1' });
  assert.equal(p.session.stage, 'learn'); assert.equal(p.session.warmup.length, 0); assert.equal(p.session.practice.length, L.PRACTICE_NEW);
  p = L.startPractice(p);
  const first = L.currentQuestion(p.session);
  p = L.pickAnswer(p, (first.answer + 1) % first.choices.length);
  assert.equal(p.mistakes.letters, 1); eq(p.session.results.open, [first.prompt]);
  p = L.continueSession(p, { now: 1 });
  assert.ok(p.session.practice[1].retry && p.session.practice[1].fixes === first.prompt, 'similar question after one more');
  while (p.session.stage === 'practice') { const q = L.currentQuestion(p.session); p = L.continueSession(L.pickAnswer(p, q.answer), { now: 2 }); }
  assert.equal(p.session.stage, 'done');
  eq(p.finished, ['letters']); assert.equal(p.lastDone, '2026-12-01');
  const damaged = { ...p, session: { ...p.session, stage: 'practice', practice: [] } };
  values.set('gl-theory-course-v1', JSON.stringify(damaged));
  assert.equal(L.validProfile(damaged), false);
  const recovered = L.loadProfile('2026-12-01');
  eq(recovered.finished, ['letters'], 'keep completed lessons when the active question is missing');
  eq(recovered.stats, p.stats);
  assert.equal(recovered.session, null);
  assert.equal(values.get('gl-theory-course-v1'), JSON.stringify(damaged), 'reading never erases the original');
  values.delete('gl-theory-course-v1');
  eq(p.session.results.fixed, [first.prompt]); eq(p.session.results.open, []);
  eq(p.mistakes, {}, 'answering the similar question resolves the mistake');
  assert.equal(p.session.results.total, L.PRACTICE_NEW, 'retries are not counted twice');
  // Missing the retries too adds no more debt; after RETRY_MAX retries a worked example ends the loop.
  {
    let r = L.startPractice(L.startSession(L.chooseCourse(structuredClone(L.EMPTY), 0), 'letters', { today: '2026-12-01', seed: 'r1' }));
    const wrong = (q) => (q.answer + 1) % q.choices.length;
    let misses = 0; let worked = 0;
    while (r.session.stage === 'practice') {
      const q = L.currentQuestion(r.session);
      const miss = misses < L.RETRY_MAX + 1 && (misses > 0 ? q.retry : true);
      r = L.pickAnswer(r, miss ? wrong(q) : q.answer);
      if (miss) { misses++; assert.equal(r.mistakes.letters, 1, 'one open concept is one unit of review debt'); }
      if (L.needsWorkedExample(q, r.session.picked)) worked++;
      r = L.continueSession(r, { now: misses * 10 + r.session.practice.length });
      assert.ok(L.validProfile(r));
    }
    assert.equal(misses, L.RETRY_MAX + 1); assert.equal(worked, 1, 'the last miss shows a worked example');
    assert.equal(r.mistakes.letters, 1, 'the concept stays open for a later warm-up'); assert.equal(r.session.results.open.length, 1);
    // Two misses, then right on the second retry: the concept is cleared completely.
    let c = L.startPractice(L.startSession(L.chooseCourse(structuredClone(L.EMPTY), 0), 'letters', { today: '2026-12-01', seed: 'r2' }));
    let n = 0;
    while (c.session.stage === 'practice') { const q = L.currentQuestion(c.session); const miss = n < 2 && (n > 0 ? q.retry : true); c = L.pickAnswer(c, miss ? wrong(q) : q.answer); if (miss) n++; c = L.continueSession(c, { now: n * 7 + c.session.practice.length }); }
    eq(c.mistakes, {}, 'one right answer clears a concept missed twice');
  }
  assert.equal(L.nextLessonId(p), 'half-steps');
  // Steps are known from the start; the score that decides "You can now" counts only new practice questions.
  eq(L.sessionStages(p.session), ['learn', 'practice'], 'no warm-up step appears after answers');
  eq(L.lessonScore(p.session), { right: L.PRACTICE_NEW - 1, total: L.PRACTICE_NEW }); assert.ok(L.lessonMastered(p.session), '3 of 4 is enough');
  const weak = { ...p.session, results: { ...p.session.results, newRight: 1, newTotal: 4 } };
  assert.ok(!L.lessonMastered(weak), '1 of 4 is not');
  assert.ok(!L.lessonMastered({ ...weak, results: { right: 1, total: 4, fixed: [], open: [] } }), 'older sessions fall back to all answers');
  let more = L.morePractice({ ...p, session: weak }, { now: 5 });
  assert.equal(more.session.stage, 'practice'); assert.equal(more.session.practice.length, L.MORE_PRACTICE); assert.ok(L.validProfile(more));
  while (more.session.stage === 'practice') { const q = L.currentQuestion(more.session); more = L.continueSession(L.pickAnswer(more, q.answer), { now: 6 }); }
  eq(L.lessonScore(more.session), { right: 3, total: 3 }); assert.ok(L.lessonMastered(more.session)); assert.equal(more.session.results.total, L.PRACTICE_NEW + 3);
  assert.ok(L.validProfile({ ...p, session: { ...p.session, hadWarmup: undefined, results: { right: 0, total: 0, fixed: [], open: [] } } }), '4.2.6 sessions stay valid');
  assert.ok(!L.validProfile({ ...p, session: { ...p.session, results: { ...p.session.results, newRight: 5, newTotal: 4 } } }));
  assert.ok(L.willWarmUp(L.endSession(p), 'half-steps')); assert.ok(!L.willWarmUp(structuredClone(L.EMPTY), 'letters'));
  // History for Learn's "Yesterday / Today" line: one entry per lesson and day, "Try 3 more" updates it.
  eq(p.history, [{ day: '2026-12-01', lessonId: 'letters', right: L.PRACTICE_NEW - 1, total: L.PRACTICE_NEW }]);
  eq(more.history, [{ day: '2026-12-01', lessonId: 'letters', right: 3, total: 3, first: more.session.results.first }], 'a second round replaces, never duplicates, and keeps the first round');
  assert.equal(L.recap(structuredClone(L.EMPTY), '2026-12-01'), null, 'no line on the first day');
  let rc = L.recap(L.endSession(p), '2026-12-02');
  assert.equal(rc.ago, 1); assert.equal(rc.prev.lessonId, 'letters'); assert.equal(rc.done, null); assert.equal(rc.next, 'half-steps');
  rc = L.recap(L.endSession(p), '2026-12-01');
  assert.equal(rc.done.lessonId, 'letters'); assert.equal(rc.prev, null);
  assert.equal(L.recap(L.endSession(p), '2026-12-09').ago, 8);
  rc = L.recap({ ...L.endSession(p), history: undefined }, '2026-12-03');
  assert.equal(rc.prev.lessonId, 'letters', 'older profiles fall back to the last finished lesson'); assert.equal(rc.prev.total, 0);
  assert.ok(L.validProfile(p)); assert.ok(L.validProfile({ ...p, history: undefined }));
  assert.ok(!L.validProfile({ ...p, history: [{ day: '2026-12-01', lessonId: 'nope', right: 0, total: 0 }] }));
  assert.ok(!L.validProfile({ ...p, history: Array.from({ length: 31 }, () => p.history[0]) }));
  // Lessons have no microphone step any more: three stages, and a session saved at the old play step loads as finished.
  {
    let pl = L.startPractice(L.startSession(L.chooseCourse(structuredClone(L.EMPTY), 0), 'letters', { today: '2026-12-01', seed: 'p1' }));
    eq(L.sessionStages(pl.session), ['learn', 'practice']);
    while (pl.session.stage === 'practice') { const q = L.currentQuestion(pl.session); pl = L.continueSession(L.pickAnswer(pl, q.answer), { now: 3 }); }
    assert.equal(pl.session.stage, 'done'); eq(pl.finished, ['letters']);
    const old = { ...pl, session: { ...pl.session, stage: 'play', play: [57, 59, 60, 62], completedOn: undefined } };
    delete old.session.completedOn;
    assert.ok(L.validProfile(old), 'an old save at the play step is still valid');
    storage.writeData(T.THEORY_KEY, old);
    const loaded = L.loadProfile('2026-12-01');
    assert.equal(loaded.session.stage, 'done'); assert.equal(loaded.session.play, undefined); assert.equal(loaded.session.completedOn, '2026-12-01');
    const mid = { ...pl, session: { ...L.startSession(pl, 'half-steps', { today: '2026-12-01', seed: 'p2' }).session, play: [60] } };
    storage.writeData(T.THEORY_KEY, mid);
    const midLoaded = L.loadProfile('2026-12-01');
    assert.equal(midLoaded.session.play, undefined); assert.ok(!L.sessionStages(midLoaded.session).includes('play'));
    storage.writeData(T.THEORY_KEY, null);
  }
  // P1: the extra round passes on 2 of 3, and both rounds are kept for the summary and the Today line.
  {
    const answer = (pp, pattern) => { let i = 0; while (pp.session.stage === 'practice') { const q = L.currentQuestion(pp.session); const ok = q.retry || pattern[i++]; pp = L.continueSession(L.pickAnswer(pp, ok ? q.answer : (q.answer + 1) % q.choices.length), { now: i }); } return pp; };
    let w = answer(L.startPractice(L.startSession(L.chooseCourse(structuredClone(L.EMPTY), 0), 'letters', { today: '2026-12-01', seed: 'w1' })), [true, false, true, false]);
    assert.equal(w.session.stage, 'done'); assert.ok(!L.lessonMastered(w.session), '2 of 4 is not mastered');
    let m = answer(L.morePractice(w, { now: 1 }), [true, true, false]);
    eq(m.session.results.first, { right: 2, total: 4 });
    assert.ok(L.lessonMastered(m.session), '2 of 3 in the extra round is enough');
    assert.ok(!L.lessonMastered(answer(L.morePractice(w, { now: 2 }), [true, false, false]).session), '1 of 3 is not');
    const h = m.history.at(-1); eq([h.right, h.total, h.first], [2, 3, { right: 2, total: 4 }], 'history keeps both rounds');
    assert.ok(L.validProfile(m)); assert.ok(!L.validProfile({ ...m, history: [{ ...h, first: { right: 5, total: 4 } }] }));
    m = answer(L.morePractice(m, { now: 3 }), [true, true, true]); eq(m.session.results.first, { right: 2, total: 4 }, 'a second extra round keeps the first score');
  }
  // P0: a placed learner is not a beginner. Lessons of the courses before the placed course count as known.
  {
    const lv = await load('src/level.js');
    const placedP = L.chooseCourse(L.selfPlacement(structuredClone(L.EMPTY), [0, 1, 2, 3]), 4);
    const kp = L.lessonsKnown(placedP); eq([kp.finished, kp.placed, kp.total], [0, 16, 16]); assert.ok(kp.ids.includes('ii-v-i') && !kp.ids.includes('resolve'));
    assert.equal(L.lessonsKnown(L.chooseCourse(structuredClone(L.EMPTY), 0)).total, 0);
    const k1 = L.lessonsKnown({ ...L.chooseCourse(L.selfPlacement(structuredClone(L.EMPTY), [0]), 1), finished: ['letters', 'half-steps'] }); eq([k1.finished, k1.placed, k1.total], [2, 2, 4], 'finished lessons are not counted twice');
    // Course choice is not placement credit: choosing a later course yourself credits nothing.
    const chosen = L.chooseCourse(structuredClone(L.EMPTY), 3);
    assert.equal(L.lessonsKnown(chosen).placed, 0, 'choosing a course does not mark earlier lessons known');
    assert.equal(L.lessonsKnown(L.chooseCourse(L.selfPlacement(structuredClone(L.EMPTY), [0, 1]), 4)).placed, 8, 'only the topics the placement showed as known');
    // A paused lesson survives choosing another course.
    const paused = L.startSession(L.chooseCourse(structuredClone(L.EMPTY), 0), 'letters', { today: '2026-12-01', seed: 'k' });
    const moved = L.chooseCourse(paused, 2);
    assert.equal(moved.course, 2); assert.equal(moved.session.lessonId, 'letters', 'the paused lesson is kept');
    assert.equal(L.chooseCourse({ ...paused, session: { ...paused.session, stage: 'done' } }, 2).session, null);
    storage.writeData(T.THEORY_KEY, placedP);
    const k = lv.learnerLevel();
    assert.equal(k.total, 16);
    assert.equal(lv.choiceCount(k.total), 4, 'a placed learner gets 4 choices');
    assert.ok(!lv.intervalFocus(k.total).includes('m2') && lv.intervalSet(k.total).includes('m2'), 'the intervals of their level, with the earlier ones mixed in');
    assert.equal(lv.levelSource(k), 'From the 16 lessons you know (16 placed out)');
    assert.equal(lv.levelSource({ finished: 0, placed: 0, total: 0 }), 'For a new learner');
    assert.equal(lv.levelSource({ finished: 1, placed: 0, total: 1 }), 'From your first finished lesson');
    storage.resetProgress('all');
  }
  // The next day: warm-up questions come first, starting with unresolved mistakes.
  p = L.startSession(L.endSession({ ...p, mistakes: { letters: 2 } }), 'half-steps', { today: '2026-12-02', seed: 's2' });
  assert.equal(p.session.stage, 'warmup'); assert.equal(p.session.warmup[0].lesson, 'letters');
  eq(L.sessionStages(p.session), ['warmup', 'learn', 'practice']);
  // Lesson performance refines the suggestion.
  const st = (r, t) => ({ right: r, total: t });
  const fast = { ...L.EMPTY, course: 0, finished: ['letters'], stats: { letters: st(9, 9), 'half-steps': st(1, 1) } };
  assert.equal(L.suggestion(fast).kind, 'ahead');
  assert.equal(L.suggestion({ ...fast, nudge: 'ahead-0' }), null, 'a dismissed suggestion stays dismissed');
  assert.equal(L.suggestion({ ...L.EMPTY, course: 2, stats: { 'major-triad': st(2, 8) } }).kind, 'back');
  assert.equal(L.practiceFor({ ...L.EMPTY, course: 0 }).level, 'ear-M2', 'Practice follows the current course');

  // Backups: a version 3 profile round-trips; damaged ones are refused; 4.2 plans still restore.
  storage.writeData(T.THEORY_KEY, v3);
  const snap = JSON.parse(storage.exportBackup());
  storage.resetProgress('all');
  storage.importBackup(JSON.stringify(snap));
  eq(JSON.parse(values.get(T.THEORY_KEY)), v3);
  snap.data[T.THEORY_KEY].course = 9;
  assert.throws(() => storage.importBackup(JSON.stringify(snap)), /Invalid theory course/);
  snap.data[T.THEORY_KEY] = v2;
  storage.importBackup(JSON.stringify(snap));
  assert.ok(L.validProfile(L.migrateProfile(JSON.parse(values.get(T.THEORY_KEY)), '2026-12-01')));
  storage.resetProgress('all');
  console.log('PASS: learner profile: placement evidence and early stop, self placement, 4.2 migration, sessions with retries, warm-ups, suggestions and backups.');
}

{
  const T = await import('../src/theoryCourses.js');
  const { COURSES, INITIAL, THEORY_KEY, placementResult, validTheory, migrateTheory, loadTheory, makeDrill, generate, makeRng, placementJourney, lessonById } = T;
  // placement: every stopping point recommends the course whose prerequisite was missed
  const answers = [];
  for (const [i, c] of COURSES.slice(0, 4).entries()) { // the 4.2 rule used four courses
    assert.equal(placementResult(answers).question.prompt, c.placement[0].prompt);
    assert.equal(placementResult([...answers, null, c.placement[1].answer]).recommended, i);
    answers.push(...c.placement.map(q => q.answer));
  }
  assert.equal(placementResult(answers).recommended, COURSES.length - 1);

  // every course has at least four lessons with unique ids
  const ids = COURSES.flatMap(c => c.lessons.map(l => l.id));
  assert.equal(new Set(ids).size, ids.length, 'lesson ids are unique');
  for (const c of COURSES) assert.ok(c.lessons.length >= 4, `${c.title} has at least four lessons`);

  // Independent answer check: re-derive each generated answer from pitch
  // classes, without the generator's own helpers.
  const LP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const P = n => { n = n.trim(); let p = LP[n[0]]; for (const ch of n.slice(1)) p += ch === '♯' ? 1 : ch === '♭' ? -1 : NaN; return ((p % 12) + 12) % 12; };
  const NOTE = '([A-G][♯♭]?)';
  const notesOf = s => s.split(',').map(P);
  const rel = (root, ns) => ns.map(n => (n - root + 12) % 12);
  const QUAL = { '': [0, 4, 7], m: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8], maj7: [0, 4, 7, 11], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], 'm7♭5': [0, 3, 6, 10], 9: [0, 4, 7, 10, 2], maj9: [0, 4, 7, 11, 2], m9: [0, 3, 7, 10, 2] };
  const chord = s => { const m = s.match(/^([A-G][♯♭]?)(.*)$/); return { root: P(m[1]), q: m[2] }; };
  const MAJ = [0, 2, 4, 5, 7, 9, 11];
  const ALPHA = 'ABCDEFG';
  const NUM = { Second: 2, Third: 3, Fourth: 4, Fifth: 5, Sixth: 6, Seventh: 7 };
  const DIA = ['', 'm', 'm', '', '', 'm', 'dim'], DIA7 = ['maj7', 'm7', 'm7', 'maj7', '7', 'm7', 'm7♭5'], RN = ['Imaj7', 'iim7', 'iiim7', 'IVmaj7', 'V7', 'vim7', 'viim7♭5'];
  function oracle(q) {
    const a = q.choices[q.answer], p = q.prompt; let m;
    if ((m = p.match(/^Continue the pattern: ([A-G]), ([A-G]), …$/))) return a === ALPHA[(ALPHA.indexOf(m[2]) + 1) % 7];
    if ((m = p.match(/^Start on ([A-G]) and move (forward|back) (\d) letters/))) return a === ALPHA[(ALPHA.indexOf(m[1]) + (m[2] === 'forward' ? +m[3] : 7 - m[3])) % 7];
    if ((m = p.match(/^On one string, how far is it from ([A-G]) up to the next letter, ([A-G])\?/))) return a.startsWith((P(m[2]) - P(m[1]) + 12) % 12 === 1 ? 'One fret' : 'Two frets');
    if ((m = p.match(/^On one string, how many frets is it from ([A-G]) up to ([A-G])\?/))) return parseInt(a) === (P(m[2]) - P(m[1]) + 12) % 12;
    if (p.startsWith('Which neighbouring letters')) return ['E and F', 'B and C'].includes(a);
    if ((m = p.match(new RegExp(`^Which note is one half step (above|below) ${NOTE}\\?`)))) return P(a) === (P(m[2]) + (m[1] === 'above' ? 1 : 11)) % 12;
    if ((m = p.match(new RegExp(`^${NOTE} is at fret \\d+ on a string. Which note is one fret higher\\?`)))) return P(a) === (P(m[1]) + 1) % 12;
    if ((m = p.match(new RegExp(`^Which note sounds the same as ${NOTE}\\?`)))) return P(a) === P(m[1]) && a[0] !== m[1][0];
    if ((m = p.match(new RegExp(`^What interval number goes up from ${NOTE} to ${NOTE}\\?`)))) return NUM[a] === ((ALPHA.indexOf(m[2][0]) - ALPHA.indexOf(m[1][0]) + 7) % 7) + 1;
    if ((m = p.match(new RegExp(`^Fill the gap in ${NOTE} major: (.*)$`)))) { const parts = m[2].split(' · '); const d = parts.indexOf('___'); return P(a) === (P(m[1]) + MAJ[d]) % 12 && a[0] === ALPHA[(ALPHA.indexOf(m[1][0]) + d) % 7]; }
    if ((m = p.match(new RegExp(`^In ${NOTE} major \\(.*\\), which note is degree (\\d)\\?`)))) return P(a) === (P(m[1]) + MAJ[m[2] - 1]) % 12;
    if ((m = p.match(new RegExp(`^In ${NOTE} major \\(.*\\), which degree is ${NOTE}\\?`)))) return MAJ[a - 1] === (P(m[2]) - P(m[1]) + 12) % 12;
    if ((m = p.match(/^How many half steps \(frets\) make a (.*)\?/))) return +a === { 'major third': 4, 'minor third': 3, 'perfect fourth': 5, 'perfect fifth': 7 }[m[1]];
    if ((m = p.match(new RegExp(`^Which note is a (.*) above ${NOTE}\\?`)))) return P(a) === (P(m[2]) + { 'major third': 4, 'minor third': 3, 'perfect fourth': 5, 'perfect fifth': 7 }[m[1]]) % 12;
    if ((m = p.match(new RegExp(`^Which notes make ${NOTE} major\\?`)))) return JSON.stringify(rel(P(m[1]), notesOf(a))) === JSON.stringify(QUAL['']);
    if ((m = p.match(/^The notes (.*) form which major triad\?/))) return P(a.replace(' major', '')) === notesOf(m[1])[0] && JSON.stringify(rel(notesOf(m[1])[0], notesOf(m[1]))) === JSON.stringify(QUAL['']);
    if ((m = p.match(new RegExp(`^${NOTE} major is .*\\. Which notes form ${NOTE}m\\?`)))) return JSON.stringify(rel(P(m[1]), notesOf(a))) === JSON.stringify(QUAL.m);
    if ((m = p.match(new RegExp(`^${NOTE}m is (.*)\\. Which change turns it into`)))) { const ns = notesOf(m[2]); return P(a.split(' ')[0]) === ns[1]; }
    if ((m = p.match(/^Which (?:chord|symbol) (?:is|fits) (.*)\?$/))) { const c = chord(a), ns = notesOf(m[1]); return ns[0] === c.root && JSON.stringify(rel(c.root, ns)) === JSON.stringify(QUAL[c.q]); }
    if ((m = p.match(new RegExp(`^In ${NOTE} major, which chord is built on degree (\\d)\\?`)))) { const c = chord(a), d = m[2] - 1; return c.root === (P(m[1]) + MAJ[d]) % 12 && c.q === DIA[d]; }
    if ((m = p.match(/^Which notes (?:form|make) ([A-G][♯♭]?)(maj7|7|9)\?/))) return JSON.stringify(rel(P(m[1]), notesOf(a))) === JSON.stringify(QUAL[m[2]]);
    if ((m = p.match(new RegExp(`^In ${NOTE} major, which chord starts a ii–V–I\\?`)))) { const c = chord(a); return c.root === (P(m[1]) + 2) % 12 && c.q === 'm7'; }
    if ((m = p.match(new RegExp(`^${NOTE}m7 → ${NOTE}7 → \\? is a ii–V–I`)))) { const c = chord(a); return c.root === (P(m[2]) + 5) % 12 && c.root === (P(m[1]) + 10) % 12 && c.q === 'maj7'; }
    if ((m = p.match(new RegExp(`^In ${NOTE} major, which chord is V7\\?`)))) { const c = chord(a); return c.root === (P(m[1]) + 7) % 12 && c.q === '7'; }
    if ((m = p.match(new RegExp(`^In ${NOTE} major, which Roman numeral is (.*)\\?`)))) { const c = chord(m[2]), d = RN.indexOf(a); return d >= 0 && c.root === (P(m[1]) + MAJ[d]) % 12 && c.q === DIA7[d]; }
    if ((m = p.match(new RegExp(`^In ${NOTE} major, which chord is (.*)\\?`)))) { const c = chord(a), d = RN.indexOf(m[2]); return d >= 0 && c.root === (P(m[1]) + MAJ[d]) % 12 && c.q === DIA7[d]; }
    if ((m = p.match(new RegExp(`^In ${NOTE}7 → ${NOTE}, the third .* is ${NOTE}\\. It rises`)))) return P(m[3]) === (P(m[1]) + 4) % 12 && P(a) === (P(m[3]) + 1) % 12 && P(a) === P(m[2]);
    if ((m = p.match(new RegExp(`^In ${NOTE}7 → ${NOTE}, the seventh .* is ${NOTE}\\. It falls`)))) return P(m[3]) === (P(m[1]) + 10) % 12 && P(a) === (P(m[3]) + 11) % 12 && P(a) === (P(m[2]) + 4) % 12;
    if ((m = p.match(new RegExp(`^Which two notes are the guide tones of ${NOTE}(maj7|7|m7) `)))) { const r = P(m[1]), [x, y] = a.split(' and ').map(P); return x === (r + QUAL[m[2]][1]) % 12 && y === (r + QUAL[m[2]][3]) % 12; }
    if ((m = p.match(new RegExp(`Which extra note makes ${NOTE}9\\?`)))) return P(a) === (P(m[1]) + 2) % 12;
    if ((m = p.match(new RegExp(`^Which note is the 13th of ${NOTE}13\\?`)))) return P(a) === (P(m[1]) + 9) % 12;
    if ((m = p.match(new RegExp(`^Which note is the 11th of ${NOTE}m11\\?`)))) return P(a) === (P(m[1]) + 5) % 12;
    throw new Error('No independent check for: ' + p);
  }
  let checked = 0;
  for (const id of ids) {
    const kinds = new Set();
    for (let i = 0; i < 400; i++) {
      const q = generate(id, makeRng(`t${i}`));
      assert.equal(q.lesson, id);
      const n = id === 'enharmonic' ? 4 : 3; // enharmonic: two choices of each kind
      assert.ok(q.choices.length === n && new Set(q.choices).size === n, `${id}: ${n} different choices · ${q.prompt}`);
      assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < n);
      assert.ok(![q.prompt, q.explanation, ...q.choices].some(s => /undefined|null|NaN|[#]|\bb\b|\$\{/.test(s)), `${id}: clean text · ${q.prompt} · ${q.choices}`);
      assert.ok(!/[A-G](♯♯|♭♭)|C♭|F♭|E♯|B♯/.test(q.prompt + q.choices.join()), `${id}: no awkward spellings · ${q.prompt} ${q.choices}`);
      assert.ok(oracle(q), `${id}: answer is right · ${q.prompt} → ${q.choices[q.answer]}`);
      // single-note choices must sound different, so only one can be right
      if (q.choices.every(c => /^[A-G][♯♭]?$/.test(c))) assert.equal(new Set(q.choices.map(P)).size, n, `${id}: distinct pitches · ${q.choices}`);
      kinds.add(q.prompt.replace(/[A-G]|\d+/g, '_'));
      checked++;
    }
    assert.ok(kinds.size >= 2, `${id} asks more than one kind of question`);
  }

  // daily drills: stable within a day, different the next day, with review
  const all = ids.slice(0, 6);
  const today = makeDrill('ii-v-i', all, '2026-12-01');
  assert.deepEqual(makeDrill('ii-v-i', all, '2026-12-01'), today, 'same day, same drill');
  assert.equal(today.length, T.DRILL_NEW + T.DRILL_REVIEW);
  assert.equal(today.filter(q => q.lesson === 'ii-v-i').length, T.DRILL_NEW);
  assert.ok(today.filter(q => q.review).every(q => all.includes(q.lesson)), 'review comes from finished lessons');
  assert.equal(new Set(today.map(q => q.prompt)).size, today.length, 'no repeated question in a drill');
  assert.equal(makeDrill('letters', [], '2026-12-01').length, T.DRILL_NEW, 'no review before any lesson is finished');
  for (const id of ids) {
    const days = ['2026-12-01', '2026-12-02', '2026-12-03'].map(d => JSON.stringify(makeDrill(id, [], d).map(q => q.prompt).sort()));
    assert.equal(new Set(days).size, 3, `${id}: new questions each day`);
  }

  // saved state: version 2 with a generated queue round-trips through backups
  const theory = { ...INITIAL, answers, course: 4, lesson: 1, queue: today, size: today.length, finished: ['resolve', 'letters'] };
  assert.ok(validTheory(theory));
  assert.ok(!validTheory({ ...theory, finished: ['nope'] }));
  assert.ok(!validTheory({ ...theory, queue: [{ ...today[0], answer: 7 }] }));
  assert.ok(!validTheory({ ...theory, lesson: 9 }));
  storage.writeData(THEORY_KEY, theory);
  const snapshot = JSON.parse(storage.exportBackup());
  storage.resetProgress('all');
  storage.importBackup(JSON.stringify(snapshot));
  assert.deepEqual(JSON.parse(values.get(THEORY_KEY)), theory);
  snapshot.data[THEORY_KEY].course = 10;
  assert.throws(() => storage.importBackup(JSON.stringify(snapshot)), /Invalid theory course/);
  const unsure = { ...INITIAL, answers: [null, null], course: 0 };
  storage.writeData(THEORY_KEY, unsure);
  storage.importBackup(storage.exportBackup());
  assert.deepEqual(JSON.parse(values.get(THEORY_KEY)), unsure);

  // version 1 progress (two lessons per course, numeric ids) carries over
  const v1 = { answers, course: 3, lesson: 1, queue: [1, 0], finished: [0, 1, 2, 3, 4, 5, 6] };
  const moved = migrateTheory(v1);
  assert.ok(validTheory(moved));
  assert.deepEqual(moved.finished, ['letters', 'accidentals', 'count-interval', 'scale-degree', 'major-triad', 'minor-triad', 'seventh-chords']);
  assert.equal(COURSES[3].lessons[moved.lesson].id, 'ii-v-i', 'open lesson keeps its place');
  assert.deepEqual(moved.queue, [], 'old fixed drill restarts with generated questions');
  assert.deepEqual(loadTheory({ junk: true }), INITIAL);
  const oldBackup = JSON.parse(storage.exportBackup()); oldBackup.data[THEORY_KEY] = v1;
  storage.importBackup(JSON.stringify(oldBackup));
  assert.deepEqual(loadTheory(JSON.parse(values.get(THEORY_KEY))), moved, 'older backups restore into the new course');

  // placement opens matching Journey levels
  storage.resetProgress('all');
  const path = journey.CHORD_PATH, at = id => path.findIndex(p => p.id === id);
  assert.equal(journey.nextPathStep(journey.loadJourney(), path).id, 'maj');
  assert.ok(!journey.journeyUnlocked({ track: 'chords', level: 'maj7' }));
  journey.placeInJourney(placementJourney(3));
  const j = journey.loadJourney();
  assert.deepEqual(JSON.parse(JSON.stringify(j.placed)), { ear: 'ear-M2', scales: 'sc-major', chords: 'maj7' });
  assert.ok(journey.pathUnlocked(j, path, at('maj7')) && journey.pathUnlocked(j, path, at('dim')));
  assert.ok(!journey.pathUnlocked(j, path, at('dom7')), 'levels past the placement stay locked');
  assert.equal(journey.nextPathStep(j, path).id, 'maj7', 'Journey suggests the placed level');
  assert.equal(journey.nextPathStep(j, path, l => l.kind === 'level' && l.id !== 'maj7').id, 'maj', 'falls back to the earliest open level');
  assert.ok(journey.journeyUnlocked({ track: 'ear', level: 'ear-M2' }));
  journey.placeInJourney(placementJourney(1));
  assert.equal(journey.loadJourney().placed.chords, 'maj7', 'a lower placement never relocks levels');
  const jb = JSON.parse(storage.exportBackup());
  storage.resetProgress('journey'); storage.importBackup(JSON.stringify(jb));
  assert.equal(journey.loadJourney().placed.chords, 'maj7', 'placement survives a backup');
  jb.data['gl-journey-v1'].placed = { chords: 5 };
  assert.throws(() => storage.importBackup(JSON.stringify(jb)), /Invalid Journey data/);
  storage.resetProgress('all');
  assert.ok(lessonById('ninth'));
  console.log(`PASS: placement, ${ids.length} lessons, ${checked} generated questions checked independently, daily drills, migration, backups and Journey placement.`);
}

{
  // Theme colours: text roles reach 7:1 (WCAG AAA) on every surface they sit on,
  // control borders and fretboard graphics reach 3:1 (.ux-profile.md).
  const css = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');
  const block = (sel) => Object.fromEntries([...css.slice(css.indexOf(sel)).split('}')[0].matchAll(/--([\w-]+):\s*#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)].map((m) => [m[1], '#' + (m[2].length === 3 ? [...m[2]].map((c) => c + c).join('') : m[2])]));
  const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  for (const [name, sel] of [['dark', ':root, [data-theme=\'dark\']'], ['light', '[data-theme=\'light\']']]) {
    const t = block(sel);
    for (const fg of ['text', 'muted', 'accent', 'amber', 'good-text', 'bad-text', 'green', 'red'])
      for (const bg of ['bg', 'surface', 'surface2']) assert.ok(ratio(t[fg], t[bg]) >= 7, `${name}: --${fg} on --${bg} is ${ratio(t[fg], t[bg]).toFixed(2)}:1`);
    assert.ok(ratio(t['accent-contrast'], t['accent-strong']) >= 7, `${name}: primary button text`);
    for (const [fg, bg] of [['border-strong', 'surface'], ['border-strong', 'surface2'], ['inlay', 'board'], ['fret', 'board'], ['dot-stroke', 'board'], ['string', 'board']])
      assert.ok(ratio(t[fg], t[bg]) >= 3, `${name}: --${fg} on --${bg} is ${ratio(t[fg], t[bg]).toFixed(2)}:1`);
    // Text on a translucent tint over a card or the page: the "Up next" lesson row, the
    // active sidebar item and the warm-up box use --accent-dim; the other tints hold badges.
    const tint = (sel2, name2) => { const m = css.slice(css.indexOf(sel2)).split('}')[0].match(new RegExp(`--${name2}:\\s*rgba\\((\\d+),\\s*(\\d+),\\s*(\\d+),\\s*([\\d.]+)\\)`)); return m.slice(1).map(Number); };
    const over = (hex, [r, g, b, a]) => '#' + [1, 3, 5].map((i, k) => Math.round([r, g, b][k] * a + parseInt(hex.slice(i, i + 2), 16) * (1 - a)).toString(16).padStart(2, '0')).join('');
    for (const dim of ['accent-dim', 'amber-dim', 'green-dim'])
      for (const bg of ['bg', 'surface'])
        for (const fg of ['text', 'muted', 'accent']) {
          const back = over(t[bg], tint(sel, dim));
          assert.ok(ratio(t[fg], back) >= 7, `${name}: --${fg} on --${dim} over --${bg} is ${ratio(t[fg], back).toFixed(2)}:1`);
        }
  }
  console.log('PASS: theme contrast — text 7:1 on every surface and on the accent, amber and green tints, controls and fretboard graphics 3:1, in both themes.');
}

{
  // ─── Drill difficulty: Ear training and the Chord drill start at the learner's level ───
  const lv = await load('src/level.js');
  for (const done of [0, 3, 4, 7, 8, 10, 11, 12, 20]) {
    const n = lv.choiceCount(done);
    assert.ok(n >= 2 && n <= 4, '2 to 4 choices');
    assert.ok(lv.intervalSet(done).length >= 3);
    assert.ok(lv.intervalFocus(done).every((k) => lv.intervalSet(done).includes(k)), 'the focus is part of what is played');
    assert.ok(lv.qualityFocus(done).every((k) => lv.qualitySet(done).includes(k)));
    for (const k of lv.qualitySet(done)) assert.equal(lv.qualityChoices(k).length, 4, 'chord quality: always 4 answers');
    if (done >= 12) assert.ok(lv.qualitySet(done).includes('maj'), 'triads stay in the mix after the seventh chords');
    // Every chord the level asks for has a simple root with no double sharps or flats.
    for (const sym of lv.spellSet(done)) {
      const ok = lv.SIMPLE_ROOTS.filter((r) => !theory.chordNotes(r, sym).some(lv.doubleAccidental));
      assert.ok(ok.length >= 3, `${sym || 'maj'}: ${ok.length} simple roots`);
    }
  }
  assert.deepEqual([...lv.intervalSet(0)], ['m2', 'M2', 'm3', 'M3'], 'a new learner starts with the 2nds and 3rds');
  assert.deepEqual([...lv.intervalFocus(0)], ['m2', 'M2', 'm3', 'M3'], 'and meets all four');
  // At "Your level" all 4 answers are intervals of the level, never one the learner hasn't met.
  const SEMIS = { m2: 1, M2: 2, m3: 3, M3: 4, P4: 5, TT: 6, P5: 7 };
  for (const done of [0, 3, 4, 7, 8, 20]) {
    const sizes = lv.intervalSet(done).map((k) => SEMIS[k]);
    assert.ok(sizes.length >= 4 && sizes.every((x, i) => i === 0 || x === sizes[i - 1] + 1), 'a run of neighbouring sizes');
    for (const st of sizes) for (const r of [0, 0.5, 0.999]) {
      const c = theory.closeIntervals(st, sizes, () => r);
      assert.equal(c.length, 4); assert.ok(c.includes(st)); assert.ok(c.every((x) => sizes.includes(x)), `level ${done}: ${c} within ${sizes}`);
    }
  }
  for (const done of [0, 3, 4, 7]) assert.equal(lv.choiceCount(done), 3, 'never a 50% guess in the first two courses');
  // Ear answers: always 4 close intervals that hold the one played, in every position.
  for (let st = 1; st <= 12; st++) for (const r of [0, 0.5, 0.999]) {
    const c = theory.closeIntervals(st, undefined, () => r);
    assert.equal(c.length, 4); assert.ok(c.includes(st)); assert.ok(c.every((x, i) => x >= 1 && x <= 12 && (i === 0 || x === c[i - 1] + 1)));
  }
  assert.ok(new Set([0, 0.3, 0.6, 0.99].map((r) => theory.closeIntervals(4, undefined, () => r).indexOf(4))).size > 1, 'the right answer does not always sit in the same place');
  // Answers come only from the active pool: a major 3rd for a new learner (pool 1–4)
  // never offers the 4th, tritone or 5th.
  for (const r of [0, 0.5, 0.999]) eq(theory.closeIntervals(4, [1, 2, 3, 4], () => r), [1, 2, 3, 4]);
  for (const st of [1, 2, 3, 4, 5]) for (const r of [0, 0.5, 0.999]) {
    const c = theory.closeIntervals(st, [1, 2, 3, 4, 5], () => r);
    assert.equal(c.length, 4); assert.ok(c.includes(st)); assert.ok(c.every((x) => x <= 5), `pool 1–5: ${c}`);
  }
  // A gappy pool: the closest pool members, never one outside it.
  for (const r of [0, 0.5, 0.999]) {
    const c = theory.closeIntervals(7, [1, 2, 3, 4, 5, 7, 12], () => r);
    assert.equal(c.length, 4); assert.ok(c.includes(7) && !c.includes(12) && !c.includes(6), `gappy pool: ${c}`);
  }
  // Fewer than 4 in the pool: all of it, never fewer than 2.
  eq(theory.closeIntervals(3, [3, 5, 7]), [3, 5, 7]);
  eq(theory.closeIntervals(1, [1, 2]), [1, 2]);
  assert.equal(theory.closeIntervals(5, [5]).length, 2, 'at least 2 answers');
  for (const item of journey.EAR_PATH) for (let i = 0; i < 40; i++) {
    const q = journey.makeEarQuestion(item.kind === 'checkpoint' ? { pool: item.pool, intervals: [] } : item);
    assert.equal(q.options.length, Math.min(4, item.pool.length), `${item.name}: 4 answers`); assert.equal(q.options.filter((o) => o.correct).length, 1);
    assert.ok(q.options.every((o) => item.pool.includes(o.st)), `${item.name}: ${q.options.map((o) => o.st)} outside the pool ${item.pool}`);
  }
  assert.ok(!lv.drillReady({ ids: ['letters'] }, 'degree') && lv.drillReady({ ids: ['letters', 'scale-degree'] }, 'degree'), 'scale degrees after Find a scale degree');
  assert.ok(!lv.drillReady({ ids: ['scale-degree'] }, 'spell') && lv.drillReady({ ids: ['major-triad'] }, 'spell'), 'spelling after Build a major triad');
  for (const r of lv.SIMPLE_ROOTS) for (const d of ['2', '3', '4', '5', '6', '7']) assert.ok(!lv.doubleAccidental(theory.noteForDegree(r, d)), `${r} degree ${d}`);
  assert.ok(lv.doubleAccidental('Bbb') && lv.doubleAccidental('F##') && !lv.doubleAccidental('Bb') && !lv.doubleAccidental('B'));
  assert.equal(lv.loadScope('ear'), 'level'); lv.saveScope('ear', 'all'); assert.equal(lv.loadScope('ear'), 'all');
  assert.equal(lv.loadScope('chord-drill'), 'level', 'each drill keeps its own scope');
  localStorage.setItem('gl-drill-scope', 'all'); assert.equal(lv.loadScope('chord-drill'), 'all', 'the old shared choice carries over');
  lv.saveScope('chord-drill', 'level'); assert.equal(lv.loadScope('chord-drill'), 'level'); assert.equal(lv.loadScope('ear'), 'all');
  localStorage.removeItem('gl-drill-scope'); lv.saveScope('ear', 'level');
  console.log('PASS: drill difficulty: 3–4 choices from known lessons (finished or placed out), C, G and F before the Chord drill lessons, simple keys without double sharps or flats, "All" remembered.');
}

// ─── Drill stats only when they mean something; the chord session's one target ───
{
  const stats = await load('src/stats.js');
  const none = stats.statChips({ correct: 0, total: 1, streak: 0, best: 0 });
  assert.deepEqual([none.streak, none.best, none.accuracy, none.total], [null, null, null, 1], 'no streak 0, best 0 or 0% after one answer');
  const one = stats.statChips({ correct: 1, total: 1, streak: 1, best: 1 });
  assert.equal(one.streak, null, 'a streak shows from 2'); assert.equal(one.best, null);
  const two = stats.statChips({ correct: 2, total: 2, streak: 2, best: 2 });
  assert.equal(two.streak, 2); assert.equal(two.best, null, 'best hides while it equals the streak'); assert.equal(two.accuracy, null, 'no accuracy before 5 answers');
  const later = stats.statChips({ correct: 4, total: 5, streak: 0, best: 3 });
  assert.equal(later.streak, null); assert.equal(later.best, 3); assert.equal(later.accuracy, 80);
  assert.equal(stats.statChips(undefined).total, 0);

  const name = (bars) => bars.slice(0, 3).map(([c]) => c.root + c.sym).join(' ');
  assert.equal(name(theory.cadenceFor({ root: 'D', sym: 'm7' })), 'Dm7 G7 Cmaj7', 'a minor 7th is the ii');
  assert.equal(name(theory.cadenceFor({ root: 'G', sym: '7' })), 'Dm7 G7 Cmaj7', 'a dominant 7th is the V');
  assert.equal(name(theory.cadenceFor({ root: 'C', sym: '' })), 'Dm7 G7 C', 'a major triad is the I, kept as itself');
  assert.equal(name(theory.cadenceFor({ root: 'A', sym: 'm' })), 'Am D7 Gmaj7', 'a minor triad is the ii, kept as itself');
  for (const sym of ['dim', 'aug', 'm7b5', 'dim7', 'sus4']) assert.equal(theory.cadenceFor({ root: 'C', sym }), null, `no ii–V–I offered for ${sym}`);
  for (const sym of Object.keys(theory.CHORD_BY_SYM)) {
    const bars = theory.cadenceFor({ root: 'E', sym });
    if (bars) assert.ok(bars.some(([c]) => c.root === 'E' && c.sym === sym), `the ii–V–I holds E${sym}`);
  }
  // The saved daily session may carry its target; a bad one is refused on import.
  const day = { day: '2026-12-11', stage: 'play', index: 0, correct: 5, lessonId: 'c-maj', reviewId: 'c-maj', picked: null, played: false, mistakes: [] };
  const backup = (d) => JSON.stringify({ app: 'Guitar Learner', version: 1, data: { ...Object.fromEntries(storage.DATA_KEYS.map((k) => [k, {}])), 'gl-daily-v1': d } });
  assert.throws(() => storage.importBackup(backup({ ...day, target: { root: 'H', sym: 'm7' } })), /daily/i, 'a bad target is refused');
  assert.throws(() => storage.importBackup(backup({ ...day, target: 'Cmaj7' })), /daily/i);
  console.log('PASS: drill stats: streak from 2, best when it beats the streak, accuracy from 5 answers. Chord session: one target, ii–V–I only when it holds that chord.');
}

// ─── Finding things: choices not guessable by shape; Read more opens the lesson's chapter ───
{
  const T = await import('../src/theoryCourses.js');
  const C = await import('../src/curriculum.js');
  for (let i = 0; i < 300; i++) {
    const q = T.generate('enharmonic', T.makeRng(`enh${i}`));
    assert.equal(q.choices.length, 4, 'enharmonic: four choices');
    const flats = q.choices.filter((c) => c.includes('♭')).length, sharps = q.choices.filter((c) => c.includes('♯')).length;
    const right = q.choices[q.answer];
    const kind = right.includes('♭') ? flats : sharps;
    assert.ok(kind >= 2 && q.choices.length - kind >= 2, `two of each kind: ${q.prompt} ${q.choices.join(', ')}`);
    assert.equal(new Set(q.choices).size, 4);
  }
  for (const [id, ch] of Object.entries(C.LESSON_CHAPTER)) { assert.ok(T.lessonById(id), `${id} is a lesson`); assert.ok(C.CHAPTERS[ch], `${id}: chapter ${ch}`); }
  for (const l of T.ALL_LESSONS) if (l.course > 0) assert.ok(l.id in C.LESSON_CHAPTER, `${l.id} has its own chapter`);
  console.log('PASS: enharmonic questions offer two choices of each kind; every lesson past the first course reads more in its own chapter.');
}

// ─── Prompt 6: ear choices, Do Ré Mi in lessons, play-step note order ───
{
  const sol = (t) => theory.solfegeText(t, true);
  const T = await import('../src/theoryCourses.js');
  const C = await import('../src/curriculum.js');
  assert.equal(sol('C♯ and D♭ sit on the same fret.'), 'Do♯ and Ré♭ sit on the same fret.');
  assert.equal(sol('A note has a name. A sharp raises a note.'), 'A note has a name. A sharp raises a note.', 'the article A stays');
  assert.equal(sol('Before A comes G. In A major: Dm7 – G7 – Cmaj7.'), 'Before La comes Sol. In La major: Rém7 – Sol7 – Domaj7.');
  assert.equal(sol('Each Dimmed Fret Bdim'), 'Each Dimmed Fret Sidim', 'words that start with A–G stay');
  assert.equal(sol(sol('E–F and B–C')), 'Mi–Fa and Si–Do', 'converting twice changes nothing');
  assert.equal(theory.solfegeText('C and D', false), 'C and D');
  assert.equal(sol('A major third is 4 half steps. A minor third spans 3. A major scale has seven notes.'), 'A major third is 4 half steps. A minor third spans 3. A major scale has seven notes.', 'the article A before a general noun stays');
  assert.equal(sol('What changes when an A major triad becomes A minor?'), 'What changes when a La major triad becomes La minor?', 'an A becomes a La');
  assert.equal(sol('Which note of the A chord does it reach? A falls to G♯, so this is A diminished.'), 'Which note of the La chord does it reach? La falls to Sol♯, so this is La diminished.');
  assert.equal(sol('In A major: A B C♯ D E.'), 'In La major: La Si Do♯ Ré Mi.');
  // Every capital A left in solfège lesson text is the article.
  {
    const texts = new Set();
    const walk = (v, d = 0) => { if (d > 6 || v == null) return; if (typeof v === 'string') texts.add(v); else if (typeof v === 'object') Object.values(v).forEach((x) => walk(x, d + 1)); };
    walk(T.COURSES); walk(C.LESSON_INFO); walk(T.PLACEMENT);
    for (const l of T.ALL_LESSONS) for (let s = 1; s < 60; s++) walk(T.generate(l.id, T.makeRng(String(s))));
    const article = /^A (?:(?:major|minor|perfect|diminished|half|whole|dominant|common jazz|chord) )?[a-z]+/;
    for (const t of texts) {
      const out = sol(t);
      for (const m of out.matchAll(/(?<![A-Za-zÀ-ɏ])A(?![A-Za-zÀ-ɏ♯♭#])/g)) assert.ok(article.test(out.slice(m.index)) && /(?:^|[.?!:]\s+)$/.test(out.slice(0, m.index)), `a note A left as a letter: ${out.slice(m.index - 20, m.index + 20)}`);
      assert.ok(!/\ban (?:Do|Ré|Mi|Fa|Sol|La|Si)\b/.test(out), `"an" before a solfège name: ${out}`);
    }
  }
  // The first play step: rising notes on one string in ascending frets.
  const scale = [60, 62, 64, 65, 67, 69, 71];
  const a = theory.placeNotes(scale);
  assert.equal(a.numbered, false); assert.equal(new Set(a.places.map((p) => p.string)).size, 1, 'one string');
  assert.ok(a.places.every((p, i) => i === 0 || p.fret > a.places[i - 1].fret), 'ascending frets');
  const b = theory.placeNotes([64, 60, 67]);
  assert.equal(b.numbered, true, 'notes that do not rise are numbered in playing order');
  assert.equal(theory.placeNotes([55]).numbered, false);
  console.log('PASS: Do Ré Mi shows in lesson text without touching saved lessons; the play step keeps rising notes on one string.');
}

// ─── Prompt 6: standalone answers count toward the drill tracks ───
{
  storage.resetProgress('all');
  // An Ear training major 2nd: the Ear track's first open level that teaches it. Major 2nd is
  // level 2, locked until the minor 2nd is done, so nothing is credited yet.
  assert.equal(journey.creditPractice('ear', (item) => item.intervals.includes(2), true), null, 'a locked level is not credited');
  const r = journey.creditPractice('ear', (item) => item.intervals.includes(1), true);
  assert.equal(r.points, 1, 'the open minor 2nd level gains a point');
  assert.equal(journey.levelState(journey.loadJourney(), 'ear-m2').correct, 1);
  const c = journey.creditPractice('chords', (item) => item.syms.includes(''), false);
  assert.equal(c.total, 1, 'a Chord drill spelling counts toward Major triads');
  assert.equal(journey.creditPractice('chords', (item) => item.syms.includes('13'), true), null);
  storage.resetProgress('all');
  console.log('PASS: Ear training and Chord drill answers count toward the open, unfinished drill-track level they practise.');
}

// ─── Chord finder: every shape is playable and sounds only its chord ───
{
  const finder = await load('src/chordFinder.js');
  for (const root of theory.DRILL_ROOTS) for (const c of theory.ALL_CHORDS) {
    const list = finder.voicingsFor(root, c.sym);
    assert.ok(list.length > 0, `no shape for ${root}${c.sym}`);
    assert.equal(new Set(list.map((v) => v.frets.join())).size, list.length, `${root}${c.sym}: duplicate shapes`);
    for (const v of list) {
      const played = v.frets.map((f, s) => (f === null ? null : { f, s })).filter(Boolean);
      assert.ok(played.length >= 3, `${root}${c.sym} ${v.name}: fewer than 3 strings`);
      for (const { f, s } of played) {
        assert.ok(f >= 0 && f <= 17, `${root}${c.sym} ${v.name}: fret ${f}`);
        assert.equal(v.midis[s], theory.TUNING[s] + f, 'sound matches the shape');
        assert.ok(v.degs[s] !== null, `${root}${c.sym} ${v.name}: string ${s} is not a chord tone`);
      }
      assert.ok(v.degs.includes('1'), `${root}${c.sym} ${v.name}: no root`);
      assert.ok(Math.max(...played.map((p) => p.f)) - Math.min(...played.map((p) => p.f).filter((x) => x > 0).concat(99)) <= 4, `${root}${c.sym} ${v.name}: stretch too wide`);
    }
  }
  assert.equal(finder.voicingsFor('C', '')[0].name, 'Open position', 'open chords come first');
  assert.equal(finder.voicingsFor('C', '')[0].frets.join(), ',3,2,0,1,0');
  console.log('PASS: the chord finder gives every chord in every key a playable shape that sounds only chord tones.');
}

// ─── Daily practice: completion, rest days and the shared next step ───
{
  storage.resetProgress('all');
  assert.equal(practice.setRestDay('2026-12-08'), true);
  let week = practice.practiceWeek('2026-12-09');
  assert.equal(week.length, 7); assert.equal(week[0].day, '2026-12-07', 'weeks start on Monday');
  assert.equal(week[1].status, 'rest'); assert.equal(week[2].today, true); assert.equal(week[3].status, 'future');
  assert.equal(practice.recordDailyCompletion('a', 'Lesson A', '2026-12-09'), true);
  assert.equal(practice.recordDailyCompletion('b', 'Lesson B', '2026-12-09'), false, 'one completion per day');
  assert.equal(practice.practiceWeek('2026-12-09')[2].status, 'complete');
  assert.equal(practice.setRestDay('2026-12-09'), false, 'a practised day cannot become a rest day');
  practice.markPracticeDay('2026-12-08');
  assert.equal(practice.practiceWeek('2026-12-09')[1].status, 'active', 'practising on a rest day replaces the rest');
  const b = JSON.parse(storage.exportBackup()); storage.importBackup(JSON.stringify(b));
  b.data['gl-practice-v1'].rest = { bad: true }; assert.throws(() => storage.importBackup(JSON.stringify(b)));
  storage.resetProgress('all');
  console.log('PASS: weekly practice view, rest days and once-a-day completion; backups keep them.');
}
{
  // Sound feedback is off unless the learner turns it on, and the choice is kept.
  // React and the audio engine are stubbed: this checks the stored setting only.
  const cues = [];
  const stubs = { react: { createContext: () => ({}), useContext() {}, useEffect() {}, useState() {} }, './audio.js': { playCue: async (kind) => { cues.push(kind); return true; } } };
  const loadWith = async (path) => {
    const result = await build({ entryPoints: [path], bundle: true, platform: 'node', format: 'cjs', write: false, external: ['react', './audio.js'] });
    const mod = { exports: {} };
    vm.runInNewContext(result.outputFiles[0].text, { module: mod, exports: mod.exports, require: (n) => stubs[n], localStorage, window, Event, Date, console, Math, Map, Set });
    return mod.exports;
  };
  const settings = await loadWith('src/settings.js'), feedback = await loadWith('src/feedback.js');
  values.delete('gl-settings-v1');
  assert.equal(settings.DEFAULT_SETTINGS.answerSound, false);
  assert.equal(settings.loadSettings().answerSound, false, 'a new learner hears no feedback sounds');
  assert.equal(feedback.answerSoundOn(), false);
  feedback.cueCorrect(); feedback.cueFinish();
  assert.deepEqual(cues, [], 'silent while the setting is off');
  values.set('gl-settings-v1', JSON.stringify({ theme: 'dark', welcomed: true }));
  assert.equal(settings.loadSettings().answerSound, false, 'settings saved before this option still load, with sound off');
  values.set('gl-settings-v1', JSON.stringify({ ...settings.loadSettings(), answerSound: true }));
  assert.equal(settings.loadSettings().answerSound, true, 'turning it on is kept');
  assert.equal(feedback.answerSoundOn(), true);
  feedback.cueCorrect(); feedback.cueFinish();
  assert.deepEqual(cues, ['correct', 'finish']);
  values.set('gl-settings-v1', 'not json');
  assert.equal(feedback.answerSoundOn(), false, 'unreadable settings never turn sound on');
  values.delete('gl-settings-v1');
  console.log('PASS: sound on right answers is off by default, kept once turned on, and old settings still load.');
}
{
  // Week-by-week trends on Progress: built from stored daily answer counts and lesson scores only.
  const trends = await load('src/trends.js');
  const today = '2026-12-10'; // a Thursday
  assert.equal(trends.weekStart(today), '2026-12-07', 'weeks start on Monday');
  assert.equal(trends.weekStart('2026-12-06'), '2026-11-30', 'Sunday belongs to the week before');
  assert.equal(trends.weekStart('2026-12-07'), '2026-12-07');
  const none = trends.weeklyTrends({}, today);
  assert.equal(none.weeks.length, trends.TREND_WEEKS);
  assert.equal(none.weeks.at(-1).start, '2026-12-07'); assert.equal(none.weeks[0].start, '2026-10-19');
  assert.equal(none.practised, 0); assert.equal(none.show, false, 'no practice: no charts');
  // One week only, however busy: no charts yet.
  const one = trends.weeklyTrends({ days: { '2026-12-07': 10, '2026-12-09': 5 }, history: [{ day: '2026-12-08', lessonId: 'a', right: 3, total: 4 }] }, today);
  assert.equal(one.practised, 1); assert.equal(one.show, false);
  assert.equal(one.weeks.at(-1).answered, 15); assert.equal(one.weeks.at(-1).pct, 75);
  // Two weeks: charts appear, with sums per week and percentages from lesson scores.
  const two = trends.weeklyTrends({
    days: { '2026-12-06': 4, '2026-11-30': 6, '2026-12-08': 12, '2026-12-11': 99, '2026-01-05': 50, bad: 3, '2026-12-09': -2, '2026-12-10': 'x' },
    history: [
      { day: '2026-12-01', lessonId: 'a', right: 2, total: 4 }, { day: '2026-12-03', lessonId: 'b', right: 4, total: 4 },
      { day: '2026-12-09', lessonId: 'c', right: 9, total: 10 }, { day: '2026-12-09', lessonId: 'd', right: 0, total: 0 },
      { day: '2026-12-12', lessonId: 'e', right: 1, total: 1 }, null,
    ],
  }, today);
  const by = Object.fromEntries(two.weeks.map((w) => [w.start, w]));
  assert.equal(by['2026-11-30'].answered, 10, 'Mon 30 Nov + Sun 6 Dec');
  assert.equal(by['2026-12-07'].answered, 12, 'future days, bad keys and bad counts are ignored');
  assert.deepEqual([by['2026-11-30'].right, by['2026-11-30'].total, by['2026-11-30'].pct], [6, 8, 75]);
  assert.deepEqual([by['2026-12-07'].right, by['2026-12-07'].total, by['2026-12-07'].pct], [9, 10, 90]);
  assert.equal(by['2026-11-23'].pct, null, 'a week without lessons has no percentage, not 0%');
  assert.equal(two.weeks.reduce((n, w) => n + w.answered, 0), 22, 'weeks older than the window are left out');
  assert.equal(two.practised, 2); assert.equal(two.show, true); assert.equal(two.showAnswered, true); assert.equal(two.showAccuracy, true);
  // Each chart needs its own two weeks: answers in two weeks, lessons in one.
  const mixed = trends.weeklyTrends({ days: { '2026-11-24': 3, '2026-12-08': 5 }, history: [{ day: '2026-12-08', lessonId: 'a', right: 1, total: 2 }] }, today);
  assert.equal(mixed.show, true); assert.equal(mixed.showAnswered, true); assert.equal(mixed.showAccuracy, false);
  // Practice in two weeks but each series in only one: still no chart.
  const split = trends.weeklyTrends({ days: { '2026-11-24': 3 }, history: [{ day: '2026-12-08', lessonId: 'a', right: 1, total: 2 }] }, today);
  assert.equal(split.practised, 2); assert.equal(split.show, false);
  // Unexpected shapes never crash.
  assert.equal(trends.weeklyTrends({ days: null, history: 'x' }, today).show, false);
  console.log('PASS: Progress trends: weekly sums from Monday, percentages from lesson scores, charts only with 2 weeks of practice.');
}
