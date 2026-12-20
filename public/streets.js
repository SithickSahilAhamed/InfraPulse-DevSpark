'use strict';
// Leaflet positions our canvas using the same projection as work zones. Vector
// files hold map data, never images from an error page.
const InfraStreets=(()=>{
 const memo=new Map(),base='https://tiles.openfreemap.org/planet';
 const bundled=(z,x,y)=>z===14&&x>=11505&&x<=11507&&y>=7312&&y<=7315||z===12&&x>=2876&&x<=2877&&y>=1827&&y<=1829;
 let source;
 async function endpoint(){
  if(!source)source=fetch(base,{signal:AbortSignal.timeout(7500),credentials:'omit'}).then(async r=>{
   if(!r.ok)throw Error('Unavailable');
   const url=(await r.json()).tiles[0];
   if(!url.startsWith(base+'/')||!url.endsWith('.pbf'))throw Error('No vector URL');
   return url;
  }).catch(e=>{source=null;throw e;});
  return source;
 }
 async function load(z,x,y){
  const key=[z,x,y].join('-'),local=bundled(z,x,y);
  if(memo.has(key))return memo.get(key);
  const result=(async()=>{
   const path=local?'/assets/fort/'+key+'.pbf':(await endpoint()).replace('{z}',z).replace('{x}',x).replace('{y}',y);
   try{
    const r=await fetch(path,{signal:AbortSignal.timeout(9500),credentials:'omit'});
    if(!r.ok||/image|html/i.test(r.headers.get('Content-Type')||''))throw Error('Not vector data');
    const layers=window.decodeStreetTile(await r.arrayBuffer());
    if(!Object.keys(layers).length)throw Error('Empty tile');
    return {layers,local};
   }catch(error){
    if(!local)throw error;
    const backup=await fetch('/motion/'+key+'.json',{signal:AbortSignal.timeout(5000)});
    if(!backup.ok)throw error;
    const bytes=Uint8Array.from(atob(await backup.json()),c=>c.charCodeAt(0));
    return {layers:window.decodeStreetTile(bytes.buffer),local};
   }
  })().catch(()=>{memo.delete(key);return null;});
  memo.set(key,result);if(memo.size>72)memo.delete(memo.keys().next().value);
  return result;
 }
 // Only the project and location maps carry work-zone overlays.
 const palette={
  booked:['#b87617','#ffbd44','Work booked now'],
  locked:['#289153','#70d98d','Road relaid: dig lock'],
  idle:['#79838f','#c3cbd2','Idle'],
  proposed:['#7752be','#b69bea','Work area (dashed: proposed)']
 };
 const refreshers=new WeakMap();
 function zoneStyle(kind,focus=false){
  const [color,fillColor]=palette[kind];
  return {ipZone:kind,ipFocus:focus,color,fillColor,weight:focus?1.8:1.2,opacity:.86,
   fillOpacity:kind==='idle'?.13:.16,dashArray:kind==='proposed'?'5 4':undefined};
 }
 function legend(map){
  map.zoomControl?.setPosition('topright');
  const key=L.control({position:'topleft'});
  key.onAdd=()=>{
   const box=L.DomUtil.create('div','ipZoneKey');
   box.setAttribute('role','group');box.setAttribute('aria-label','Zone status');
   box.innerHTML='<div class="ipKeyTitle">Zone status</div>'+Object.entries(palette).map(([kind,[edge,fill,name]])=>
    `<div class="ipKeyLine"><i aria-hidden="true" style="background:${fill};border:1px ${kind==='proposed'?'dashed':'solid'} ${edge}"></i>${name}</div>`).join('');
   return box;
  };
  key.addTo(map);
 }
 // Clip the basemap's actual streets to each Leaflet radius. These highlights
 // have no hit targets and do not infer a surveyed route or change the pin.
 function highlights(ctx,roads,zones,left,top,size){
  for(const {x,y,r,kind} of zones){
   const cx=x-left,cy=y-top;
   if(cx+r<0||cy+r<0||cx-r>size||cy-r>size||r<2)continue;
   const [edge,fill]=palette[kind];
   ctx.save();ctx.beginPath();ctx.arc(cx,cy,r,0,2*Math.PI);ctx.clip();
   ctx.lineCap='butt';
   for(const border of [true,false]){
    ctx.strokeStyle=border?edge:fill;ctx.globalAlpha=border?.75:.84;
    ctx.setLineDash(border&&kind==='proposed'?[5,3]:[]);
    for(const {rank,path,width} of roads){
     if(!rank)continue;
     ctx.lineWidth=Math.max(Math.min(9,r*.5),width+2)+(border?2:0);
     ctx.stroke(path);
    }
   }
   ctx.restore();
  }
 }
 // A decorative light pass along visible vector roads. No traffic or GPS data.
 function streetLights(map,canvas){
  const svg=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag);
  const layer=svg('svg');
  layer.classList.add('streetLights','leaflet-zoom-hide');
  layer.setAttribute('aria-hidden','true');
  canvas.after(layer);
  const control=L.control({position:'bottomright'});
  const button=document.createElement('button');
  button.type='button';button.className='streetToggle';button.hidden=true;
  button.title='Street highlights · Illustrative, not live traffic or directions';
  let paused=false;
  function label(){
   button.textContent=paused?'Play map lights':'Pause map lights';
   layer.classList.toggle('paused',paused);
  }
  label();
  button.onclick=()=>{paused=!paused;label()};
  control.onAdd=()=>{L.DomEvent.disableClickPropagation(button);return button};
  control.addTo(map);
  const observer=new IntersectionObserver(([entry])=>layer.classList.toggle('offscreen',!entry.isIntersecting));
  observer.observe(canvas);
  map.on('unload',()=>observer.disconnect());
  return (w,h,roads,zones)=>{
   layer.replaceChildren();
   layer.setAttribute('width',w);layer.setAttribute('height',h);
   L.DomUtil.setPosition(layer,map.containerPointToLayerPoint([0,0]));
   // Highlight a real street segment near the pin, never a straight line
   // between zones. Score by distance to the projected segment, not vertices.
   const focus=zones.find(z=>z.focus);
   let best,score=Infinity;
   if(focus)for(const road of roads){
    for(let i=1;i<road.points.length;i++){
     const [x,y]=road.points[i-1],[u,v]=road.points[i],dx=u-x,dy=v-y;
     const t=Math.max(0,Math.min(1,((focus.x-x)*dx+(focus.y-y)*dy)/(dx*dx+dy*dy||1)));
     const distance=Math.hypot(x+t*dx-focus.x,y+t*dy-focus.y);
     const cost=distance+1600/road.length;
     if(distance<=focus.r&&cost<score){best=road;score=cost}
    }
   }
   if(best){
    const trace=svg('g');
    trace.classList.add('zoneTrace');
    trace.style.setProperty('--duration',Math.max(2.5,best.length/75)+'s');
    trace.style.setProperty('--delay','0s');
    for(const width of [10,5,3]){
     const path=svg('path');
     path.setAttribute('d','M'+best.points.join('L'));
     path.style.strokeWidth=width;
     if(width===3){
      path.setAttribute('stroke-dasharray','16 38');
      path.style.setProperty('--distance','-108');
     }else path.style.animation='none';
     trace.append(path);
    }
    layer.append(trace);
   }
   const tiles=new Set();
   for(const {points,length} of roads.sort((a,b)=>b.length-a.length)){
    if(tiles.size>=10)break;
    const mid=points[Math.floor(points.length/2)];
    const key=Math.floor(mid[0]/125)+':'+Math.floor(mid[1]/85);
    if(tiles.has(key)||points===best?.points)continue;
    tiles.add(key);
    const group=svg('g');
    group.style.setProperty('--delay',(-tiles.size*1.73)+'s');
    group.style.setProperty('--duration',Math.min(18,Math.max(6,length/34))+'s');
    for(const size of [20,9,4]){
     const path=svg('path');
     path.setAttribute('d','M'+points.join('L'));
     path.setAttribute('stroke-dasharray',size+' '+(length+45-size));
     path.style.setProperty('--distance',-(length+45));
     group.append(path);
    }
    layer.append(group);
   }
   button.hidden=!tiles.size&&!best;
  };
 }
 function collectStreet(road,left,top,size,w,h,lights){
  if(road.rank<2||road.width<2||road.f.type!==2)return;
  for(const line of road.f.loadGeometry()){
   let points=[],length=0;
   function finish(){
    if(length>42)lights.push({length,points});
    points=[];length=0;
   }
   for(const pt of line){
    const x=pt.x*road.k,y=pt.y*road.k;
    if(x<0||y<0||x>size||y>size||x+left< -90||y+top< -90||x+left>w+90||y+top>h+90){finish();continue}
    const next=[Math.round(x+left),Math.round(y+top)],last=points.at(-1);
    if(last)length+=Math.hypot(next[0]-last[0],next[1]-last[1]);
    points.push(next);
   }
   finish();
  }
 }
 function paint(ctx,layers,offsetX,offsetY,size,z,labels,zones,lights,w,h){
  ctx.save();ctx.translate(offsetX,offsetY);ctx.beginPath();ctx.rect(0,0,size+.4,size+.4);ctx.clip();
  ctx.fillStyle='#f6f4f0';ctx.fillRect(0,0,size+1,size+1);
  const each=(id,fn)=>{
   const l=layers[id];if(!l)return;
   const k=size/l.extent;
   for(let n=0;n<l.length;n++){
    const f=l.feature(n),props=f.properties;
    fn(f,props.class,props,k);
   }
  };
  const trace=(f,k,pen=ctx)=>{
   if(pen===ctx)ctx.beginPath();
   for(const line of f.loadGeometry()){
    for(let i=0;i<line.length;i++){const pt=line[i];if(!i)pen.moveTo(pt.x*k,pt.y*k);else pen.lineTo(pt.x*k,pt.y*k);}
    if(f.type===3)pen.closePath();
   }
  };
  for(const id of ['landcover','landuse','park','water','waterway','building']){
   if(id==='building'&&z<14)continue;
   each(id,(f,c,p,k)=>{
    const color=({park:'#c9ecbb',garden:'#c5e5b9',wood:'#b1d9b2',grass:'#cbe7bf',cemetery:'#cce5c5',hospital:'#f6dcdf',school:'#eee2d8',university:'#efe8cb',industrial:'#ece8e6',railway:'#eceaeb',pitch:'#b9dfc1',stadium:'#cae8bf',sand:'#f5e4bc'})[c]||({park:'#cdebbd',building:'#dedde4',water:'#add9ef',waterway:'#add9ef'})[id];
    if(!color)return;trace(f,k);
    if(f.type===3){
     if(id==='building'&&z>=15){
      ctx.save();ctx.translate(1.4,2.2);trace(f,k);ctx.fillStyle='#433c5c26';ctx.fill('evenodd');ctx.restore();
      trace(f,k);
     }
     ctx.fillStyle=color;ctx.fill('evenodd');
    }
    if(id==='building'||id==='waterway'){ctx.strokeStyle=id==='building'?'#d1cbc6':color;ctx.lineWidth=id==='building'?.6:2;ctx.stroke();}
   });
  }
  ctx.lineCap='round';ctx.lineJoin='round';
  const roads=[];
  each('transportation',(f,c,p,k)=>{
   const rank=({motorway:6,trunk:6,primary:5,secondary:4,tertiary:3,minor:2,residential:2,service:1,rail:0,transit:0,path:0})[c]??1;
   if((rank===0&&z<15)||(rank<2&&z<14))return;
   const path=zones.length?new Path2D():null;
   if(path)trace(f,k,path);
   const width=Math.max(1,Math.min(42,(1.1+rank*1.65)*Math.pow(2,(z-16)*.6)));
   roads.push({rank,path,width,c,f,k});
   if(lights&&z>=14)collectStreet(roads.at(-1),offsetX,offsetY,size,w,h,lights);
  });
  roads.sort((a,b)=>a.rank-b.rank);
  for(const edge of [true,false])for(const {rank,path,width,c,f,k} of roads){
   ctx.lineWidth=width+(edge?1.35:0);
   ctx.strokeStyle=rank===0?(c==='rail'?'#acafb4':'#d6d3cf'):edge?'#dfdad2':rank>=4?'#ffe3a0':rank===3?'#fffbdc':'#fff';
   if(!rank)ctx.setLineDash([3,3]);
   if(path)ctx.stroke(path);else{trace(f,k);ctx.stroke();}
   ctx.setLineDash([]);
  }
  if(z>=16){
   ctx.save();ctx.strokeStyle='#b5995fa6';ctx.lineWidth=.85;ctx.setLineDash([5,6]);
   for(const {rank,path,f,k} of roads)if(rank>=4){
    if(path)ctx.stroke(path);else{trace(f,k);ctx.stroke()}
   }
   ctx.restore();
  }
  highlights(ctx,roads,zones,offsetX,offsetY,size);
  each('transportation_name',(f,c,p,k)=>{
   const name=p['name:en']||p.name;if(!name||f.type!==2||z<13||c==='path')return;
   for(const line of f.loadGeometry()){
    const a=line[0],b=line.at(-1);let angle=Math.atan2(b.y-a.y,b.x-a.x);
    if(angle>Math.PI/2)angle-=Math.PI;if(angle< -Math.PI/2)angle+=Math.PI;
    if(Math.hypot(b.x-a.x,b.y-a.y)*k<name.length*4)continue;
    labels.push({name,x:offsetX+(a.x+b.x)*k/2,y:offsetY+(a.y+b.y)*k/2,angle,rank:['primary','trunk','secondary'].includes(c)?3:1});
   }
  });
  for(const id of ['place','poi','water_name'])each(id,(f,c,p,k)=>{
   if(f.type!==1||id==='poi'&&(z<14||!['library','police','railway','park','hospital','college','school','attraction','museum','town_hall','stadium','bus_station'].includes(c)))return;
   const name=p['name:en']||p.name;if(!name||name.length>44)return;
   const pt=f.loadGeometry()[0][0];
   labels.push({name,x:offsetX+pt.x*k,y:offsetY+pt.y*k,angle:0,kind:c,rank:id==='place'?5:c==='hospital'?4:2});
  });
  ctx.restore();
 }
 function typography(ctx,labels,w,h,zones,key){
  const used=zones.map(({x,y})=>({x,y,a:16,b:15})),names=new Set();
  if(key)used.push({x:0,y:0,a:key.offsetWidth+12,b:key.offsetHeight+12});
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
  const fits=({x,y,a,b})=>x-a>=0&&x+a<=w&&y-b>=0&&y+b<=h&&!used.some(o=>Math.abs(o.x-x)<o.a+a&&Math.abs(o.y-y)<o.b+b);
  for(const {x,y,name,rank,angle,kind} of labels.sort((a,b)=>b.rank-a.rank||a.y-b.y||a.x-b.x)){
   if(x<0||x>w||y<0||y>h||names.has(name))continue;
   const hospital=kind==='hospital',place=rank===5;
   ctx.font=place?'600 13px Inter, sans-serif':rank===3?'600 11px Inter, sans-serif':'500 10.5px Inter, sans-serif';
   const half=ctx.measureText(name).width/2;
   const a=half*Math.abs(Math.cos(angle))+6,b=half*Math.abs(Math.sin(angle))+7;
   if(hospital){
    const mark={x,y,a:8,b:8};if(!fits(mark))continue;
    used.push(mark);ctx.save();ctx.translate(x,y);ctx.fillStyle='#c63c4c';
    ctx.beginPath();ctx.arc(0,0,6,0,Math.PI*2);ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=1;ctx.stroke();
    ctx.fillStyle='white';ctx.fillRect(-3.5,-.9,7,1.8);ctx.fillRect(-.9,-3.5,1.8,7);ctx.restore();
   }
   const pt=(hospital?[[x,y+16],[x,y-16],[x+a+9,y],[x-a-9,y]]:[[x,y]])
    .map(([x,y])=>({x,y,a,b})).find(fits);
   if(!pt)continue;
   names.add(name);used.push(pt);
   ctx.save();ctx.translate(pt.x,pt.y);ctx.rotate(angle);ctx.lineWidth=2.6;ctx.strokeStyle='#ffffffeb';ctx.strokeText(name,0,0);
   ctx.fillStyle=hospital?'#a23548':place?'#58587c':kind==='park'?'#467247':rank===2?'#546d83':'#54545b';
   ctx.fillText(name,0,0);ctx.restore();
  }
 }
 function attach(map,container){
  map.setMaxZoom(19);map.setMinZoom(2);
  const canvas=L.DomUtil.create('canvas','leaflet-zoom-hide ipAtlas',map.getPane('tilePane'));
  canvas.style.pointerEvents='none';canvas.style.position='absolute';
  const zoned=['editMap','workMap'].includes(container?.id);
  if(zoned)legend(map);
  const illuminate=map.getContainer&&typeof IntersectionObserver!=='undefined'?streetLights(map,canvas):null;
  const badge=L.control({position:'topright'});
  badge.onAdd=()=>L.DomUtil.create('div','ipMapStatus');badge.addTo(map);
  const state=badge.getContainer();
  Object.assign(state.style,{background:'#fffffff0',borderRadius:'7px',font:'600 12px/1.5 Inter, sans-serif',color:'#274b60',padding:'5px 9px',boxShadow:'0 1px 4px #122e5530',maxWidth:'200px'});
  state.setAttribute('role','status');
  map.attributionControl.addAttribution('<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://openmaptiles.org" target="_blank" rel="noopener">OpenMapTiles</a> · Data from <a href="https://openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>');
  let turn=0,frame;
  const key=container?.querySelector('.ipZoneKey');
  if(zoned)refreshers.set(map,()=>{
   cancelAnimationFrame(frame);frame=requestAnimationFrame(render);
  });
  function render(){
   const ticket=++turn,sz=map.getSize(),w=sz.x,h=sz.y;if(!w||!h)return;
   const z=map.getZoom(),level=z>=14?14:z>=12?12:Math.max(0,z-1),size=256*2**(z-level);
   const d=Math.min(devicePixelRatio||1,2),bounds=map.getPixelBounds(),lo=bounds.min,hi=bounds.max;
   L.DomUtil.setPosition(canvas,map.containerPointToLayerPoint([0,0]));
   canvas.style.width=w+'px';canvas.style.height=h+'px';canvas.width=w*d;canvas.height=h*d;
   const ctx=canvas.getContext('2d');ctx.scale(d,d);
   const labels=[],requests=[],zones=[],lights=illuminate?[]:null;
   if(zoned)map.eachLayer(layer=>{
    const kind=layer.options?.ipZone;if(!kind)return;
    const center=layer.getLatLng(),pt=map.latLngToContainerPoint(center);
    const edge=map.latLngToContainerPoint([center.lat,layer.getBounds().getEast()]);
    zones.push({x:pt.x,y:pt.y,r:Math.abs(edge.x-pt.x),kind,focus:layer.options.ipFocus});
   });
   state.textContent='Loading streets…';
   let available=0,offline=0;
   for(let y=Math.max(0,Math.floor(lo.y/size));y<=Math.min(2**level-1,Math.floor(hi.y/size));y++)for(let x=Math.floor(lo.x/size);x<=Math.floor(hi.x/size);x++){
    const left=x*size-lo.x,top=y*size-lo.y,n=2**level;
    requests.push(load(level,(x%n+n)%n,y).then(tile=>{
     if(ticket!==turn||!tile)return;
     paint(ctx,tile.layers,left,top,size,z,labels,zones,lights,w,h);
     available++;if(tile.local)offline++;
     if(available===1)state.textContent=tile.local?'Mumbai · Local streets':'Street map';
    }));
   }
   Promise.allSettled(requests).then(()=>{
    if(ticket!==turn)return;
    typography(ctx,labels,w,h,zones,key);
    illuminate?.(w,h,lights,zones);
    if(zoned)state.hidden=available===requests.length&&available>0;
    if(!available){
     ctx.fillStyle='#4a647c';ctx.font='12px Inter, sans-serif';
     for(let u=55;u<w;u+=210)for(let v=70;v<h;v+=105){
      const g=map.containerPointToLatLng([u,v]).wrap();ctx.fillText(g.lat.toFixed(4)+', '+g.lng.toFixed(4),u,v);
     }
    }
    state.textContent=!available?'GPS grid · Streets unavailable':available<requests.length?'Partial street coverage':available===offline?'Mumbai · Local streets':'Street map';
   });
  }
  map.on('moveend resize',render);map.on('unload',()=>{turn++;cancelAnimationFrame(frame);refreshers.delete(map);});
  window.addEventListener?.('online',render);
  map.on('unload',()=>window.removeEventListener?.('online',render));
  if(map.getZoom()!=null)render();
 }
 return {attach,zoneStyle,refresh:map=>refreshers.get(map)?.()};
})();
