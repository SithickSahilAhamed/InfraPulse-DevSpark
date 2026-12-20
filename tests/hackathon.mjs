import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {screenEvidence} from '../worker/metrics.js';

const source=file=>readFileSync(new URL('../public/'+file+'.js',import.meta.url),'utf8');
const context=vm.createContext({document:{addEventListener(){}},setInterval(){},distance:(a,b)=>Math.abs(a.x-b.x)});
for(const file of ['scene-audit','outlook'])vm.runInContext(source(file),context);
const {linkedOverlap,referenceLength}=context;
const project=(name,x,start,end)=>({name,zones:[{x,radius:10,code:'A1'}],
 slots:[{name:name+' crew',zone:'A1',from:'2026-12-20'+start,to:'2026-12-20'+end}]});
const a=project('East',0,'09:00','11:00'),b=project('West',19,'10:00','12:00');
assert.match(linkedOverlap(a,b),/East crew.*West crew.*10:00.*11:00 IST/);
assert.equal(linkedOverlap(a,project('North',21,'10:00','12:00')),'');
assert.doesNotMatch(linkedOverlap(a,project('North',5,'11:00','12:00')),/Overlapping/);
b.slots[0].zone='A2';
assert.doesNotMatch(linkedOverlap(a,b),/Overlapping/);
const points=[{x:0,y:0},{x:20,y:0},{x:0,y:0},{x:6,y:8}];
assert.equal(referenceLength(points,100),50);
assert.equal(referenceLength(points,0),null);
assert.equal(referenceLength(points.slice(0,3),100),null);
points[1].x=1;
assert.equal(referenceLength(points,100),null);
const clear={width:640,height:480,mean:100,contrast:40,focus:30,grid:Array(64).fill(80),signature:'0000'};
const score=(x,y,z)=>screenEvidence([x,y,z].map(s=>({...clear,...s})),[[],[],[]]);
assert.equal(score({focus:0},{},{}).pass,true);
assert.equal(score({focus:0},{contrast:0},{}).pass,false);
assert.equal(score({focus:0,contrast:0},{},{}).pass,false);
console.log('Passed linked reservation, photo scale and evidence checks');
