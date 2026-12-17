'use strict';
// Connected dark regions relative to a local mean. Geometry indicates where to look,
// not a probability of damage. Always ask for a ground inspection.
function surfaceRegions(y){
 const mask=new Uint8Array(192*192),sum=new Float64Array(193*193),found=[];
 for(let r=0;r<192;r++)for(let c=0;c<192;c++){
  const k=(r+1)*193+c+1;sum[k]=y[r*192+c]+sum[k-1]+sum[k-193]-sum[k-194];
 }
 const area=(x,u)=>sum[(u+9)*193+x+9]-sum[(u-8)*193+x+9]-sum[(u+9)*193+x-8]+sum[(u-8)*193+x-8];
 for(let r=9;r<183;r++)for(let c=9;c<183;c++){
  const i=r*192+c;
  if(y[i]<140&&area(c,r)/289-y[i]>32)mask[i]=1;
 }
 for(let i=0;i<mask.length;i++){
  if(!mask[i])continue;
  const todo=[i];mask[i]=0;
  let left=192,top=192,right=0,bottom=0;
  for(let n=0;n<todo.length;n++){
   const k=todo[n],c=k%192,r=Math.floor(k/192);
   left=Math.min(left,c);right=Math.max(right,c);top=Math.min(top,r);bottom=Math.max(bottom,r);
   for(const step of [-193,-192,-191,-1,1,191,192,193])if(mask[k+step]){mask[k+step]=0;todo.push(k+step);}
  }
  const w=right-left+1,h=bottom-top+1,long=Math.max(w,h);
  if(todo.length<24||long<12||long>158||w*h>11000)continue;
  const linear=long>=4*Math.min(w,h)||todo.length/(w*h)<.22;
  if(!linear&&todo.length<90)continue;
  found.push({x:left,y:top,w,h,linear,size:todo.length});
 }
 return found.sort((a,b)=>b.size-a.size).slice(0,4);
}
function surfaceName(work,r){
 if(/trench|drain|pipe|utility|excav/i.test(work))return r.linear?'Check open seam or trench edge':'Check void or uncovered excavation';
 if(/marking|paint|stripe/i.test(work))return 'Inspect line continuity and worn paint';
 if(/road|pav|concrete|asphalt|resurfac/i.test(work))return r.linear?'Possible crack or joint':'Check surface depression or patch';
 return r.linear?'Check linear shadow or gap':'Check dark surface region';
}
function surfaceView(r){
 if(!r?.images?.[2]||!r.screen||r.test)return '';
 const boxes=r.quality?.[2]?.regions||[],work=r.activity||jobs[current]?.name||'';
 const box=(n,i)=>`<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" fill="#ffb12222" stroke="#ffb122" stroke-width="1.3"/><text x="${n.x}" y="${n.y-1}" font-size="8" stroke="#142c46" stroke-width=".4" fill="white">${i+1}</text>`;
 return `<details class="survey"><summary>Compare before &amp; after · ${boxes.length} visual regions</summary>
 <div class="surfacePair"><div><div class="surfaceSwipe"><img alt="After work" src="${esc(r.images[2])}"><svg viewBox="0 0 192 192" preserveAspectRatio="none">${boxes.map(box).join('')}</svg><img alt="Before work" src="${esc(r.images[0])}"></div>
 <label>After only / Before only<input type="range" data-swipe aria-label="Before photo coverage" min="0" max="100" value="38"></label></div>
 <div><b>${r.illustrated?'Illustration · Practice only':'Inspection cues'}</b>
 ${boxes.map((b,i)=>'<p><b>'+(i+1)+'</b> · '+surfaceName(work,b)+'</p>').join('')||'<p>No matching high-contrast regions. Inspect all contract requirements.</p>'}
 <p class="small">Orange boxes mark dark lines and patches on the after photo. Shadows, tools and camera angles can look similar. YOLO percentages apply to objects only. Confirm any suspected defect on site.</p></div></div></details>`;
}
document.addEventListener('input',e=>{if(e.target.matches('[data-swipe]'))e.target.closest('.surfacePair').style.setProperty('--cover',e.target.value+'%');});
