// Ultralytics YOLOv8n 8.2.67, static float32 COCO export.
const Vision = (() => {
  const names = 'person|bicycle|car|motorcycle|airplane|bus|train|truck|boat|traffic light|fire hydrant|stop sign|parking meter|bench|bird|cat|dog|horse|sheep|cow|elephant|bear|zebra|giraffe|backpack|umbrella|handbag|tie|suitcase|frisbee|skis|snowboard|sports ball|kite|baseball bat|baseball glove|skateboard|surfboard|tennis racket|bottle|wine glass|cup|fork|knife|spoon|bowl|banana|apple|sandwich|orange|broccoli|carrot|hot dog|pizza|donut|cake|chair|couch|potted plant|bed|dining table|toilet|tv|laptop|mouse|remote|keyboard|cell phone|microwave|oven|toaster|sink|refrigerator|book|clock|vase|scissors|teddy bear|hair drier|toothbrush'.split('|');
  const size = 640;
  let session, wasmURL;
  function bytes(encoded) {
    const raw=atob(encoded), result=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++) result[i]=raw.charCodeAt(i);
    return result;
  }
  async function load() {
    if (session) return session;
    await window.ipReady;
    if (!window.ort || !window.localAssets) throw Error('Missing runtime or model bundle.');
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.simd = true;
    // Blob URL keeps the runtime usable even over file:// with no server.
    wasmURL ||= URL.createObjectURL(new Blob([bytes(localAssets.wasm)], {type:'application/wasm'}));
    ort.env.wasm.wasmPaths = {'ort-wasm-simd.wasm':wasmURL};
    session = await ort.InferenceSession.create(bytes(localAssets.model), {executionProviders:['wasm']});
    return session;
  }
  function prepare(image) {
    const w = image.naturalWidth, h = image.naturalHeight;
    const scale = size / Math.max(w, h);
    const dw = Math.max(1, Math.round(w*scale)), dh = Math.max(1, Math.round(h*scale));
    const left = Math.floor((size-dw)/2), top = Math.floor((size-dh)/2);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#727272';
    ctx.fillRect(0,0,size,size);
    ctx.drawImage(image,left,top,dw,dh);
    const pixels = ctx.getImageData(0,0,size,size).data;
    const plane = size*size, input = new Float32Array(3*plane);
    for (let i=0;i<plane;i++) {
      for (let c=0;c<3;c++) input[c*plane+i] = pixels[4*i+c]/255;
    }
    return {pixels,tensor:new ort.Tensor('float32',input,[1,3,size,size]),w,h,left,top,dw,dh};
  }
  function iou(a,b) {
    const overlap = Math.max(0,Math.min(a.r,b.r)-Math.max(a.x,b.x)) *
      Math.max(0,Math.min(a.b,b.b)-Math.max(a.y,b.y));
    const area = box => (box.r-box.x)*(box.b-box.y);
    return overlap/(area(a)+area(b)-overlap);
  }
  function decode({data,dims},fit) {
    if (dims.join(',') !== '1,84,8400') throw Error('Unexpected detector output.');
    const count = dims[2], candidates = [], kept = [];
    for (let i=0;i<count;i++) {
      let score = 0, label;
      for (let c=0;c<names.length;c++) {
        const value = data[(4+c)*count+i];
        if (value>score) {score=value; label=names[c];}
      }
      if (score < 0.25) continue;
      const cx=data[i], cy=data[count+i], halfW=data[2*count+i]/2, halfH=data[3*count+i]/2;
      candidates.push({label,score,x:cx-halfW,y:cy-halfH,r:cx+halfW,b:cy+halfH});
    }
    for (const box of candidates.sort((a,b)=>b.score-a.score)) {
      if (!kept.some(k=>k.label===box.label && iou(k,box)>0.45)) kept.push(box);
      if (kept.length===300) break;
    }
    const X = x=>Math.max(0,Math.min(fit.w,(x-fit.left)*fit.w/fit.dw));
    const Y = y=>Math.max(0,Math.min(fit.h,(y-fit.top)*fit.h/fit.dh));
    return kept.map(o=>({...o,x:X(o.x),r:X(o.r),y:Y(o.y),b:Y(o.b)})).filter(o=>o.r>o.x && o.b>o.y);
  }
  async function detect(src) {
    const image = new Image();
    image.src=src;
    await image.decode();
    const fit=prepare(image);
    const model=await load();
    const output=await model.run({images:fit.tensor});
    const boxes=decode(output.output0,fit);
    // A colour cue on the central torso is not a PPE or occupation classification.
    for(const box of boxes)if(box.label==='person'){
      const width=(box.r-box.x)*fit.dw/fit.w,height=(box.b-box.y)*fit.dh/fit.h;
      if(width<12||height<32)continue;
      const x=fit.left+box.x*fit.dw/fit.w,y=fit.top+box.y*fit.dh/fit.h;
      let seen=0,bright=0;
      for(let v=Math.ceil(y+.2*height);v<y+.55*height;v++)for(let u=Math.ceil(x+.23*width);u<x+.77*width;u++){
        const k=4*(v*size+u),r=fit.pixels[k],g=fit.pixels[k+1],b=fit.pixels[k+2];
        if(r>165&&g>68&&g<r*1.27&&Math.min(r,g)>b+52&&r>b+95)bright++;
        seen++;
      }
      if(seen>=70&&bright/seen>=.26)box.bright=true;
    }
    return boxes;
  }
  function draw(canvas,image,boxes) {
    const scale=Math.min(2,1280/Math.max(image.naturalWidth,image.naturalHeight));
    canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
    const ctx=canvas.getContext('2d');
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    const font=Math.max(10,Math.round(canvas.width/30));
    ctx.font='600 '+font+'px Arial';
    ctx.lineWidth=Math.max(2,font/8);
    const labels=[];
    for (const o of boxes.slice().sort((a,b)=>b.score-a.score)) {
      const x=o.x*scale,y=o.y*scale;
      ctx.strokeStyle=o.tool?'#ffc154':'#2fffe0';
      ctx.strokeRect(x,y,(o.r-o.x)*scale,(o.b-o.y)*scale);
      const label=o.label+(o.tool?'? ':' ')+Math.round(o.score*100)+'%';
      const width=ctx.measureText(label).width+12;
      const tx=Math.max(0,Math.min(x,canvas.width-width)),height=font*1.3;
      const choices=[Math.max(height,y),o.b*scale+height,y+height,o.b*scale,y-height-3];
      const ty=choices.find(t=>t>=height&&t<=canvas.height&&!labels.some(l=>tx<l.end+2&&tx+width>l.x-2&&Math.abs(t-l.t)<height+2));
      if(ty==null)continue;
      labels.push({x:tx,end:tx+width,t:ty});
      ctx.fillStyle='#063d49'; ctx.fillRect(tx,ty-font*1.3,width,font*1.3);
      ctx.fillStyle='white'; ctx.fillText(label,tx+6,ty-font*.25);
    }
  }
  function summary(pair) {
    const labels = [...new Set(pair.flat().map(b=>b.label))];
    return labels.map(label=>label+' '+pair.map(group=>group.filter(b=>b.label===label).length).join(' → ')).join('  ·  ')
      || 'No supported objects detected in these images.';
  }
  return {load,detect,draw,summary};
})();
