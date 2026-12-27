'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/live/transmitir.html','utf8');
const source=html.slice(html.indexOf('  function isSoundAlertEnabled()'),html.indexOf('  function setupSoundAlertControls()'));
function ambiente(){const checks={soundAlertEnabled:{checked:true},teamSoundAlertEnabled:{checked:true}},sons=[];class AudioContext{constructor(){this.currentTime=10;this.state='running';this.destination={local:true};}createOscillator(){const s={};sons.push(s);return {frequency:{setValueAtTime:v=>s.frequencia=v},connect(){},start:v=>s.inicio=v,stop:v=>s.fim=v};}createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect:dest=>assert.equal(dest.local,true)};}}const ctx={window:{AudioContext},document:{getElementById:id=>checks[id]},messageAudioContext:null};vm.createContext(ctx);vm.runInContext(source,ctx);return {ctx,checks,sons};}
test('alerta da equipe usa dois toques ascendentes e controle independente do som dos ouvintes',()=>{
 const a=ambiente();a.checks.soundAlertEnabled.checked=false;a.ctx.playTeamMessageBeep();assert.equal(a.sons.length,2);assert.ok(a.sons[1].frequencia>a.sons[0].frequencia);assert.ok(a.sons[1].inicio>a.sons[0].fim);a.checks.teamSoundAlertEnabled.checked=false;a.ctx.playTeamMessageBeep();assert.equal(a.sons.length,2);a.checks.soundAlertEnabled.checked=true;a.ctx.playMessageBeep();assert.equal(a.sons.length,3);assert.equal(a.sons[2].frequencia,900);a.ctx.playTeamMessageBeep(true);assert.equal(a.sons.length,5);
});
test('som distinto está ligado às duas entradas de equipe e não à página dos ouvintes',()=>{
 assert.equal((html.match(/aoAlerta:playTeamMessageBeep/g)||[]).length,2);assert.ok(!fs.readFileSync(__dirname+'/live/receber.html','utf8').includes('playTeamMessageBeep'));for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)){if(m[1].trim())new vm.Script(m[1]);}
});
