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

const {stripedBarrier,compareReference}=context;
const rgba=new Uint8ClampedArray(192*192*4);
assert.equal(stripedBarrier(rgba,192,192),false);
for(let y=80;y<90;y++)for(let x=40;x<136;x++){
 const red=Math.floor((x-40)/12)%2===0;
 rgba.set(red?[225,55,25,255]:[234,236,235,255],4*(y*192+x));
}
assert.equal(stripedBarrier(rgba,192,192),true);
assert.match(compareReference(899,'mm',900),/Below/);
assert.match(compareReference(900,'cm',90),/At or above/);
assert.match(compareReference(100,'%',95),/density test/);
const depth={values:[20,250],w:2,h:1};
assert.match(compareReference(901,'mm',900,depth,[{x:0,y:0},{x:1,y:0}],2,1),/Reframe/);
console.log('Passed striped barrier, depth warnings and contract comparisons');

import {workReview,previousFeatures,observations} from '../worker/review.js';
{
 const print=btoa('0123456789abcdef'.repeat(48));
 const input={images:['a','b'],quality:[{},{}],analysis:{cv:true,scores:[.01,.95],prints:[print,print],
  pairs:[{i:0,j:1,change:.01,corr:.99,count:50,mirrored:true}]}};
 const reviewed=workReview(input);
 assert.equal(reviewed.rows.length,5);
 assert.equal(reviewed.decision,'Manual Review');
 assert.equal(reviewed.flagged,true);
 assert.match(reviewed.rows[3].reason,/reflection/);
 assert.equal(workReview(input,{},true).decision,'Rejected');
 assert.equal(previousFeatures([print],[print]),true);
 assert.equal(previousFeatures([print],[btoa('x'.repeat(768))]),false);
 assert.deepEqual(observations({scores:[2,'1']},2).scores,[null,null]);
 const receipts=[1,2].map(()=>({signature:'receipt',geo:{ok:true,source:'camera'}}));
 assert.equal(workReview({...input,stamps:receipts}).rows[4].status,'Pass');
 input.analysis.gps=[{i:0,inside:false}];
 assert.equal(workReview({...input,stamps:receipts}).rows[4].status,'Unverified');
 assert.ok(workReview({...input,analysis:null}).rows.every(x=>x.status==='Unverified'));
 console.log('PASS five evidence criteria, synthetic warning, exact blocking, prior matches, missing data and GPS contradictions');
}

import {stageFindings} from '../worker/review.js';
{
 const record={images:['before','during','after'],results:[[],[{label:'person',score:.9}],[]],tools:[[],[{label:'excavator',score:.7}],[{label:'jackhammer',score:.9}]]};
 const findings=stageFindings(record,{name:'Trenching'});
 assert.match(findings[0].note,/baseline/);
 assert.match(findings[1].note,/consistent with Trenching/);
 assert.match(findings[1].note,/crew protection/);
 assert.match(findings[2].note,/cleared/);
 assert.match(stageFindings(record,{name:'Resurfacing'})[1].note,/another activity/);
 assert.match(stageFindings(record,{name:'Road markings'})[2].note,/line width/);
 assert.doesNotMatch(stageFindings({...record,tools:[]},{name:'Road markings'})[1].note,/consistent with/);
 console.log('PASS stage-specific equipment, safety and finish findings');
}
