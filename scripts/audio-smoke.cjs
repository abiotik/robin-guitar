const {app,BrowserWindow}=require('electron');
const path=require('path'),fs=require('fs');
const {buildSync}=require('esbuild');
const root=path.join(__dirname,'..');
const work=path.join(root,'.checks');fs.mkdirSync(work,{recursive:true});
const profile=fs.mkdtempSync('/tmp/guitar-audio-smoke-');app.setPath('userData',profile);
app.commandLine.appendSwitch('autoplay-policy','no-user-gesture-required');
buildSync({stdin:{contents:`import * as audio from './src/audio.js'; import * as Tone from 'tone';
window.runAudioCheck=async()=>{
 const failures=[];window.addEventListener('audio-fallback',e=>failures.push(e.detail));
 const cancelled=audio.playProgression([[{root:'C',sym:'maj7'}]],120,{drums:true,bass:true});audio.stopAll();
 if(await cancelled!==false || audio.isTransportRunning())throw new Error('Cancelled start played audio');
 const [a,b]=await Promise.all([audio.ensureAudio(),audio.ensureAudio()]);
 if(a!==b||!a.loaded)throw new Error('Sampler did not load or was duplicated: '+JSON.stringify({same:a===b,name:a.name,loaded:a.loaded,failures}));
 await audio.playMelodic([52,59],0.1,0.1,'nylon');
 await audio.playProgression([[{root:'D',sym:'m7'}],[{root:'G',sym:'7'}],[{root:'C',sym:'maj7'}]],120,{comp:'piano',drums:true,bass:true});
 if(!audio.isTransportRunning())throw new Error('Band did not start');audio.stopAll();
 await audio.startMetronome(100);if(!audio.isTransportRunning())throw new Error('Metronome did not start');audio.stopAll();
 if(failures.length)throw new Error('Sample fallback: '+failures.join(','));
 return {samplerLoaded:a.loaded,guitar:true,nylon:true,piano:true,bass:true,metronome:true,cancellation:true,fallbacks:failures};
};`,resolveDir:root,loader:'js'},bundle:true,platform:'browser',alias:{tone:path.join(root,'node_modules/tone/build/esm/index.js')},outfile:path.join(work,'audio-smoke.js')});
fs.writeFileSync(path.join(work,'index.html'),'<html><script src="audio-smoke.js"></script></html>');
try{fs.symlinkSync(path.join(root,'public/samples'),path.join(work,'samples'),'dir');}catch{ /* link exists */ }
app.whenReady().then(async()=>{
 try{const w=new BrowserWindow({show:false});w.webContents.on('console-message',(_event,_level,message)=>console.log('PAGE '+message));await w.loadFile(path.join(work,'index.html'));const result=await w.webContents.executeJavaScript('window.runAudioCheck()');console.log('AUDIO PASS '+JSON.stringify(result));app.exit(0);}
 catch(e){console.error(e);app.exit(1);}
});
setTimeout(()=>{console.error('Audio check timed out');app.exit(1);},30000);
