'use strict';
// All pixels and feature matches stay on this device. The worker is disposable.
importScripts('/assets/opencv.js','/assets/ort.wasm.min.js');
function describe(C,image,mirror=false){
 const src=C.matFromImageData(image),gray=new C.Mat(),mask=new C.Mat();
 const points=new C.KeyPointVector(),descriptors=new C.Mat(),orb=new C.ORB();
 try{
  C.cvtColor(src,gray,C.COLOR_RGBA2GRAY);
  if(mirror)C.flip(gray,gray,1);
  orb.detectAndCompute(gray,mask,points,descriptors);
  const keys=[];
  for(let i=0;i<points.size();i++)keys.push(points.get(i).pt);
  const bytes=descriptors.data.slice(0,48*32);
  let compact='';
  for(let i=0;i<bytes.length;i+=2)compact+=String.fromCharCode(bytes[i]);
  return {keys,descriptors,gray,compact:btoa(compact)};
 }finally{orb.delete();src.delete();mask.delete();points.delete()}
}
function compare(C,a,b){
 if(Math.min(a.keys.length,b.keys.length)<12)return null;
 const allocations=[];
 const keep=o=>{allocations.push(o);return o};
 try{
  const matcher=keep(new C.BFMatcher(C.NORM_HAMMING,true)),matches=keep(new C.DMatchVector());
  matcher.match(a.descriptors,b.descriptors,matches);
  const src=[],dst=[];
  for(let i=0;i<matches.size();i++){
   const m=matches.get(i);
   if(m.distance>48)continue;
   const p=a.keys[m.queryIdx],q=b.keys[m.trainIdx];
   src.push(p.x,p.y);dst.push(q.x,q.y);
  }
  if(src.length<24)return null;
  const coords=v=>keep(C.matFromArray(v.length/2,1,C.CV_32FC2,v));
  const mask=keep(new C.Mat()),H=keep(C.findHomography(coords(src),coords(dst),C.RANSAC,3,mask));
  if(H.empty())return null;
  const count=mask.data.reduce((s,v)=>s+Number(!!v),0);
  if(count<12||count<src.length*.24)return null;
  const aligned=keep(new C.Mat()),cover=keep(new C.Mat()),size=new C.Size(b.gray.cols,b.gray.rows);
  C.warpPerspective(a.gray,aligned,H,size);
  const ones=keep(new C.Mat(a.gray.rows,a.gray.cols,C.CV_8UC1,new C.Scalar(255)));
  C.warpPerspective(ones,cover,H,size);
  let n=0,x=0,y=0,xx=0,yy=0,xy=0;
  const p=aligned.data,q=b.gray.data,w=cover.data;
  for(let i=0;i<w.length;i+=2)if(w[i]===255){
   x+=p[i];y+=q[i];xx+=p[i]**2;yy+=q[i]**2;xy+=p[i]*q[i];n++;
  }
  if(n<w.length*.15||n*xx-x*x<=0||n*yy-y*y<=0)return null;
  const corr=(n*xy-x*y)/Math.sqrt((n*xx-x*x)*(n*yy-y*y));
  const scale=Math.sqrt((n*yy-y*y)/(n*xx-x*x));
  let changes=0;
  for(let i=0;i<w.length;i+=2)if(w[i]===255&&Math.abs((p[i]-x/n)*scale-(q[i]-y/n))>35)changes++;
  return {count,corr:Math.min(1,Math.max(-1,corr)),change:changes/n};
 }finally{allocations.reverse().forEach(o=>o.delete())}
}
async function originModel(wasm,images){
 ort.env.wasm.numThreads=1;
 ort.env.wasm.wasmPaths={'ort-wasm-simd.wasm':wasm};
 const response=await fetch('/assets/origin.bin');
 if(!response.ok)throw Error();
 const session=await ort.InferenceSession.create(await response.arrayBuffer(),{executionProviders:['wasm']});
 const scores=[];
 for(let i=0;i<images.length;i++){
  postMessage({step:'Checking image origin · '+(i+1)+' of '+images.length});
  const data=images[i].data,area=640*640,values=new Float32Array(area*3);
  for(let k=0;k<area;k++)for(let c=0;c<3;c++)values[c*area+k]=data[4*k+c]/255;
  const outputs=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',values,[1,3,640,640])});
  const probs=outputs[session.outputNames[0]].data;
  if(probs.length!==2||!probs.every(v=>v>=0&&v<=1)||Math.abs(probs[0]+probs[1]-1)>.01)throw Error();
  scores.push(probs[1]);
 }
 return scores;
}
self.onmessage=async({data:{images,wasm}})=>{
 const result={pairs:[],prints:[],scores:[]};
 try{
  const C={cv:await self.cv};
  const list=images.map(img=>describe(C.cv,img));
  result.prints=list.map(d=>d.compact);
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
   const direct=compare(C.cv,list[i],list[j]);
   const flip=direct?.corr>.96?null:compare(C.cv,list[i],describe(C.cv,images[j],true));
   const best=flip&&(!direct||flip.corr>direct.corr)?flip:direct;
   if(best)result.pairs.push({i,j,...best,mirrored:best===flip});
  }
  result.cv=true;
 }catch(e){postMessage({warning:'OpenCV: '+e.message})}
 try{result.scores=await originModel(wasm,images)}catch(e){postMessage({warning:'Origin: '+e.message})}
 postMessage({result});
};
