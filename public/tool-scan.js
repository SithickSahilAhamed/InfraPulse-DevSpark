// Dedicated worker for the opt-in tool model. It receives only resized RGB pixels.
let pipelineReady;
async function loadTools(){
 const {pipeline,env,RawImage}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js');
 env.allowLocalModels=false;
 env.backends.onnx.wasm.numThreads=1;
 const detector=await pipeline('zero-shot-object-detection','Xenova/owlvit-base-patch32',{
  dtype:'q8',device:'wasm',
  progress_callback:info=>{
   if(info.status==='progress'&&info.file?.endsWith('.onnx')&&info.total)self.postMessage({progress:Math.floor(100*info.loaded/info.total)});
  }
 });
 return {detector,RawImage};
}
self.onmessage=async ({data})=>{
 try{
  const {detector,RawImage}=await (pipelineReady??=loadTools());
  self.postMessage({ready:true});
  const input=new RawImage(new Uint8ClampedArray(data.pixels),data.width,data.height,3);
  const boxes=await detector(input,data.labels,{threshold:.12,percentage:true,top_k:40});
  self.postMessage({boxes});
 }catch{pipelineReady=null;self.postMessage({failed:true});}
};
