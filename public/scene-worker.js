'use strict';
// Local inference only. Model requests carry no project, identity or photo data.
importScripts('/assets/ort.wasm.min.js');
const models={
 surface:['Xenova/segformer-b0-finetuned-cityscapes-1024-1024','86b77475730108e13ee34de744faf0690f2b1b79e79849b268798b18a6583a50'],
 depth:['onnx-community/depth-anything-v2-small','fcf51f1b230362b28690bb9d1809bf0431f29cad20534e3f589bd7285547f20d']
};
self.onmessage=async({data:{kind,rgba,size,wasm}})=>{
 try{
  const [id,expected]=models[kind];
  const response=await fetch('https://huggingface.co/'+id+'/resolve/main/onnx/model_quantized.onnx',
   {credentials:'omit',referrerPolicy:'no-referrer',cache:'force-cache'});
  if(!response.ok)throw Error();
  const bytes=await response.arrayBuffer();
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  if(Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')!==expected)throw Error();
  self.postMessage({running:true});
  ort.env.wasm.numThreads=1;
  ort.env.wasm.wasmPaths={'ort-wasm-simd.wasm':wasm};
  const model=await ort.InferenceSession.create(bytes,{executionProviders:['wasm']});
  const area=size*size,rgb=new Float32Array(3*area);
  const mean=[.485,.456,.406],std=[.229,.224,.225];
  for(let i=0;i<area;i++)for(let c=0;c<3;c++)rgb[c*area+i]=(rgba[4*i+c]/255-mean[c])/std[c];
  const output=await model.run({pixel_values:new ort.Tensor('float32',rgb,[1,3,size,size])});
  const {dims,data}=kind==='surface'?output.logits:output.predicted_depth;
  const w=dims.at(-1),h=dims.at(-2),n=w*h,values=new Uint8Array(n);
  if(!data.every(Number.isFinite))throw Error();
  if(kind==='surface'){
   for(let i=0;i<n;i++)for(let c=1;c<19;c++){
    if(data[c*n+i]>data[values[i]*n+i])values[i]=c;
   }
  }else{
   let min=Infinity,max=-Infinity;
   for(const d of data){min=Math.min(min,d);max=Math.max(max,d)}
   if(max<=min)throw Error();
   for(let i=0;i<n;i++)values[i]=Math.round((data[i]-min)*255/(max-min));
  }
  self.postMessage({values,w,h},[values.buffer]);
 }catch{self.postMessage({failed:true})}
};
