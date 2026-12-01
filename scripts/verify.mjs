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
const storage=await load('src/storage.js'), journey=await load('src/journey.js'), pitch=await load('src/pitch.js'), theory=await load('src/theory.js'), practice=await load('src/practice.js'), charts=await load('src/charts.js'), guide=await load('src/guide.js'), tonecheck=await load('src/tonecheck.js');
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
console.log('PASS: question generation, concept credit, review scheduling, backup round-trip, invalid backups, rollback, scoped resets, pitch detection, silence/noise rejection, instrument assets.');

// ─── v4 regression checks ───────────────────────────────────────────────
// theory: transposition keeps correct letter names
assert.equal(theory.transposeNote('Bb','F','Bb'),'Eb');
assert.equal(theory.transposeNote('F#','D','Eb'),'G');
for(const key of theory.ROOTS) for(const st of theory.STANDARDS) for(const c of theory.transposeBars(st.bars,st.root,key).flat()) assert.match(c.root,/^[A-G](#|b)?$/,`${st.name} in ${key}: ${c.root}`);
// theory: every movable grip sounds exactly the degrees it is labelled with
for(const fam of theory.SHAPE_FAMILIES) for(const [sym,shape] of Object.entries(fam.shapes)) for(const root of theory.DRILL_ROOTS){
 const g=theory.gripFor(shape,fam.anchor,root);const degs=shape.degs.filter(Boolean);
 g.midis.forEach((m,i)=>assert.equal(m%12,theory.pc(theory.noteForDegree(root,degs[i])),`${fam.family} ${root}${sym} string ${i}`));
}
// journey: scale diagnosis handles scales with two forms of one degree
const blues=journey.diagnoseScale('A','Minor Pentatonic','Blues',false);
assert.ok(blues.some(l=>l.includes('♭5')&&l.includes('leaves out')),blues.join(' | '));
assert.ok(!blues.some(l=>l.includes("missing")),'minor pentatonic is not missing anything from blues');
const bebop=journey.diagnoseScale('C','Mixolydian','Bebop Dominant',false);
assert.ok(bebop.some(l=>l.includes('leaves out')&&l.includes('7 (B)')),bebop.join(' | '));
// journey: double-flat degree explained as "flatten twice"
for(let i=0;i<400;i++){const q=journey.makeQuestion(journey.LEVELS[8],false);if(q.type==='degree'&&q.prompt.includes('diminished 7th')){assert.ok(q.explain().join(' ').includes('flatten twice'));break;}}
// practice: seconds are buffered in memory and still counted
values.clear();
practice.addPracticeSeconds(30);
assert.equal(practice.getToday().seconds,30,'pending seconds visible');
practice.flushPractice();
assert.equal(storage.readData('gl-practice-v1',{}).days[storage.localDay()],30,'flush writes');
assert.equal(practice.setGoalMin(0),8,'invalid goal falls back to default');
// audio: the nylon file named D5 sounds D#5 and is mapped there
assert.match(audio,/'D#5': 'D5\.mp3'/);
assert.doesNotMatch(audio,/\bD5: 'D5\.mp3'/);
// daily session with per-option explanations survives backup validation
const daily={day:storage.localDay(),stage:'review',index:0,correct:0,lessonId:'maj',reviewId:'maj',picked:null,question:{levelId:'maj',root:'C',sym:'',prompt:'Spell C',options:[{label:'C E G',correct:true},{label:'C Eb G',correct:false}],explanation:['x'],explanations:[['a'],['b']]}};
const withDaily=JSON.parse(storage.exportBackup());withDaily.data['gl-daily-v1']=daily;storage.importBackup(JSON.stringify(withDaily));
daily.question.explanations=[['a']];withDaily.data['gl-daily-v1']=daily;assert.throws(()=>storage.importBackup(JSON.stringify(withDaily)),'mismatched explanations rejected');
console.log('PASS: transposition, grip spellings, scale diagnosis, double-flat wording, buffered practice time, nylon tuning map, daily backups.');

// values created inside the vm sandbox have their own Array prototype: compare as JSON
const eq=(a,b,m)=>assert.equal(JSON.stringify(a),JSON.stringify(b),m);
// ─── v4.1: chord charts ─────────────────────────────────────────────────
{
 const P=charts.parseChart;
 const syms=(t)=>P(t).bars.map(b=>b.map(c=>c.root+'|'+c.sym).join(' '));
 eq(syms('| Dm7 G7 | Cmaj7 | % |'),['D|m7 G|7','C|maj7','C|maj7']);
 eq(syms('Dm7 G7\nCmaj7'),['D|m7 G|7','C|maj7'],'line breaks end bars');
 eq(syms('| C / / G7 |'),['C| C| C| G|7'],'beat slashes keep 4 beats');
 eq(syms('| C / G7 / |'),['C| G|7'],'2+2 beats collapse to two chords');
 eq(syms('| C / / / |'),['C|'],'one chord for the whole bar');
 eq(syms('| Bb-7 Eb7 | AbΔ | Gø C7b9 | F-6 |'),['Bb|m7 Eb|7','Ab|maj7','G|m7b5 C|7','F|m6']);
 eq(syms('| e♭m7 | F#o7 | Bbm(maj7) | C/E |'),['Eb|m7','F#|dim7','Bb|mMaj7','C|']);
 eq(syms('| C69 | Cadd9 | C7alt | Cmaj7#11 | C7sus4 |'),['C|6','C|','C|7','C|maj7','C|7']);
 for (const sym of Object.keys(theory.CHORD_BY_SYM)) assert.equal(P(`| C${sym} |`).bars[0][0].sym, sym, `round trip C${sym}`);
 const simplified=P('| C7b9 | C/E |');assert.equal(simplified.notes.length,2,'simplifications are reported');
 for (const bad of ['| H7 |','| C D E |','| / C |','| % |','| Cxyz# |','']) assert.ok(P(bad).errors.length, `error expected for ${JSON.stringify(bad)}`);
 assert.match(P('| C D E |').errors[0].message,/Bar 1 has 3 chords/);
 assert.match(P('| C | Q7 |').errors[0].message,/Bar 2/);
 assert.ok(P('| C '.repeat(200)).errors.some(e=>/up to 128 bars/.test(e.message)));
 assert.ok(P('x'.repeat(5000)).errors.length,'text length limit');
 // chartText → parseChart round trip for every built-in tune in every key
 for (const st of theory.STANDARDS) for (const key of theory.DRILL_ROOTS) {
  const bars=theory.transposeBars(st.bars,st.root,key); const back=P(charts.chartText(bars));
  assert.equal(back.errors.length,0,`${st.name} in ${key}`); eq(back.bars.map(b=>b.map(c=>c.root+c.sym)),bars.map(b=>b.map(c=>c.root+c.sym)));
 }
 for (const gen of [theory.jazzBlues,theory.birdBlues,theory.minorBlues]) for (const key of theory.ROOTS) {
  const bars=gen(key).map(b=>b.map(({root,sym})=>({root,sym})));eq(P(charts.chartText(bars)).bars,bars);
 }
 // storage: save, load, delete; backups keep charts; resets never delete charts
 values.clear();
 const c=charts.saveChart({id:'c1',name:'Test',text:'| Dm7 G7 | Cmaj7 |',key:'C',tempo:120});
 assert.equal(charts.loadCharts().length,1);assert.ok(c.updated);
 const withCharts=storage.exportBackup();assert.ok(JSON.parse(withCharts).data['gl-charts-v1'].charts.length===1);
 storage.resetProgress('all');assert.equal(charts.loadCharts().length,1,'reset all keeps charts');
 charts.deleteChart('c1');assert.equal(charts.loadCharts().length,0);
 storage.importBackup(withCharts);assert.equal(charts.loadCharts().length,1,'backup restores charts');
 const old=JSON.parse(withCharts);delete old.data['gl-charts-v1'];storage.importBackup(JSON.stringify(old));assert.equal(charts.loadCharts().length,1,'pre-4.1 backup keeps current charts');
 const evil=JSON.parse(withCharts);evil.data['gl-charts-v1'].charts[0].tempo=9999;assert.throws(()=>storage.importBackup(JSON.stringify(evil)),/Invalid chord charts/);
 const evil2=JSON.parse(withCharts);evil2.data['gl-charts-v1'].charts[0].text='x'.repeat(5000);assert.throws(()=>storage.importBackup(JSON.stringify(evil2)));
 values.set('gl-charts-v1',JSON.stringify({charts:[{id:'x',name:'ok',text:'|C|',key:'C',tempo:100},{id:5,name:'bad'}]}));assert.equal(charts.loadCharts().length,1,'invalid stored charts are skipped');
}

// ─── v4.1: scale guide ──────────────────────────────────────────────────
{
 const scaleSet=(root,name)=>new Set(theory.scaleNotes(root,theory.SCALES.find(s=>s.name===name).d).map(theory.pc));
 for (const c of theory.ALL_CHORDS) for (const root of theory.DRILL_ROOTS) for (const next of [null,{root:theory.noteForDegree(root,'4'),sym:'m7'},{root:theory.noteForDegree(root,'4'),sym:'maj7'},{root:theory.noteForDegree(root,'2'),sym:'7'}]) {
  const g=guide.scaleForChord({root,sym:c.sym},next);
  const set=scaleSet(root,g.scale);
  for (const t of guide.chordTones({root,sym:c.sym})) assert.ok(set.has(t.pc),`${root}${c.sym}: ${g.scale} lacks ${t.spec}`);
  if (g.alt) { const a=scaleSet(root,g.alt); for (const t of guide.chordTones({root,sym:c.sym})) if(!['5','#5','b5'].includes(t.spec)) assert.ok(a.has(t.pc),`${root}${c.sym}: alt ${g.alt} lacks ${t.spec}`); }
 }
 const ab=theory.STANDARDS.find(s=>s.name==='Autumn Leaves').bars;
 assert.equal(guide.guideAt(ab,5,0).scale,'Phrygian Dominant','D7 → Gm7 is a minor resolution');
 assert.equal(guide.guideAt(ab,1,0).scale,'Mixolydian','F7 → Bbmaj7 resolves to major');
 assert.equal(guide.guideAt(ab,31,0).next.bi,0,'last chord looks ahead to bar 1');
 const two=[[{root:'D',sym:'m7'},{root:'G',sym:'7'}],[{root:'C',sym:'maj7'}]];
 assert.equal(guide.guideAt(two,0,1).chord.root,'G');assert.equal(guide.guideAt(two,0,1).next.root,'C');
 assert.equal(guide.guideAt(two,9,0),null);
 // new scales are spelled with one letter per degree
 for (const name of ['Lydian Dominant','Altered','Diminished (whole-half)']) for (const r of theory.DRILL_ROOTS) {
  const notes=theory.scaleNotes(r,theory.SCALES.find(s=>s.name===name).d);assert.equal(new Set(notes.map(theory.pc)).size,notes.length,`${r} ${name} has no duplicate pitches`);
 }
}

// ─── v4.1: walking bass for 1, 2 and 4 chords per bar ───────────────────
for (const bars of [[[{root:'C',sym:'maj7'}]],[[{root:'D',sym:'m7'},{root:'G',sym:'7'}]],[[{root:'C',sym:''},{root:'A',sym:'m7'},{root:'D',sym:'m7'},{root:'G',sym:'7'}]]]) {
 for (let k=0;k<20;k++){const line=theory.walkingBass([...bars,...bars]);assert.equal(line.length,8);assert.ok(line.every(m=>m>=28&&m<=50),'bass stays in E1–D3');}
}
{const line=theory.walkingBass([[{root:'C',sym:''},{root:'A',sym:'m7'},{root:'D',sym:'m7'},{root:'G',sym:'7'}]]);eq(line.map(m=>m%12),[0,9,2,7],'one root per beat');}

// ─── v4.1: microphone note tracker ──────────────────────────────────────
{
 const f=(midi,cents=0)=>440*2**((midi-69+cents/100)/12);
 const targets=[{pc:0},{pc:4},{pc:7}];
 const t=tonecheck.createToneTracker(targets);
 const feed=(freq,n)=>{let last;for(let i=0;i<n;i++)last=t.feed(freq);return last;};
 assert.equal(feed(f(60),2).event,null,'two frames are not enough');
 assert.equal(feed(f(60),1).event,'hit');assert.equal(t.index,1);
 assert.equal(feed(f(60),5).event,null,'a ringing note does not count twice');
 assert.equal(feed(f(65),3).event,'wrong','a held wrong note is reported');
 assert.equal(feed(f(65),3).event,null,'and reported once');
 assert.equal(feed(f(52+12),3).event,'hit','any octave counts (E4)');
 feed(null,1);
 assert.equal(feed(f(67,45),5).event,null,'45 cents off is out of tune');
 assert.equal(feed(f(67,-30),3).event,'hit','30 cents flat still counts');
 assert.ok(t.done);assert.equal(t.feed(f(60)).event,null,'no events after completion');
 t.reset();assert.equal(t.index,0);
 // repeated pitch class needs the note to stop or change in between
 const r=tonecheck.createToneTracker([{pc:0},{pc:0}]);for(let i=0;i<10;i++)r.feed(f(48));assert.equal(r.index,1);r.feed(null);for(let i=0;i<3;i++)r.feed(f(48));assert.equal(r.index,2);
 // a4 calibration
 const cal=tonecheck.createToneTracker([{pc:9}],{a4:432});for(let i=0;i<3;i++)cal.feed(432);assert.ok(cal.done);
}

// ─── v4.1: playing history with microphone checks ───────────────────────
{
 values.clear();
 storage.recordPlaying('C','maj7');storage.recordPlaying('C','maj7',{verified:true,upgrade:true});
 let d=storage.readData('gl-playing-v1',{})['C:maj7'];assert.equal(d.count,1);assert.equal(d.verified,1,'self-report upgraded to verified');
 storage.recordPlaying('C','maj7',{verified:true});d=storage.readData('gl-playing-v1',{})['C:maj7'];assert.equal(d.count,2);assert.equal(d.verified,2);
 const b=JSON.parse(storage.exportBackup());b.data['gl-playing-v1']['C:maj7'].verified=5;assert.throws(()=>storage.importBackup(JSON.stringify(b)),/playing history/);
}
console.log('PASS: chord-chart parser and storage, scale guide (all chords × roots), walking bass, note tracker, verified playing.');

// ─── v4.1: chart roots never show double accidentals ────────────────────
for (const gen of [theory.jazzBlues,theory.birdBlues,theory.minorBlues]) for (const key of theory.DRILL_ROOTS) for (const c of gen(key).flat()) assert.ok(c.root.length<=2,`${key}: ${c.root}`);
assert.equal(charts.guessKey(charts.parseChart('| Dm7 G7 | Cmaj7 | A7 |').bars),'C');assert.equal(charts.guessKey(charts.parseChart('| Cm7 | F7 | Bb7 |').bars),'Bb');assert.equal(charts.guessKey([]),null);
assert.equal(charts.parseChart('| Bbb7 | F##m7 |').bars.map(b=>b[0].root).join(' '),'A G');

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
  const { COURSES, INITIAL, THEORY_KEY, placementResult, validTheory } = await import('../src/theoryCourses.js');
  const answers = [];
  for (const [i, c] of COURSES.entries()) {
    if (!c.placement) break;
    assert.equal(placementResult(answers).question, c.placement[0]);
    assert.equal(placementResult([...answers, null, c.placement[1].answer]).recommended, i);
    answers.push(...c.placement.map(q => q.answer));
  }
  assert.equal(placementResult(answers).recommended, COURSES.length - 1);
  const theory = { ...INITIAL, answers, course: 4, lesson: 1, queue: [1, 0], finished: [8] };
  assert.ok(validTheory(theory));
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
  console.log('PASS: all theory placement outcomes, saved course and backup validation.');
}
