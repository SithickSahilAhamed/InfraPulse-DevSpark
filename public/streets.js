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
   const r=await fetch(path,{signal:AbortSignal.timeout(9500),credentials:'omit'});
   if(!r.ok||/image|html/i.test(r.headers.get('Content-Type')||''))throw Error('Not vector data');
   const layers=window.decodeStreetTile(await r.arrayBuffer());
   return {layers,local};
  })().catch(()=>{memo.delete(key);return null;});
  memo.set(key,result);if(memo.size>72)memo.delete(memo.keys().next().value);
  return result;
 }
 function paint(ctx,layers,offsetX,offsetY,size,z,labels){
  ctx.save();ctx.translate(offsetX,offsetY);ctx.beginPath();ctx.rect(0,0,size+.4,size+.4);ctx.clip();
  ctx.fillStyle='#f2f1ea';ctx.fillRect(0,0,size+1,size+1);
  const each=(id,fn)=>{
   const l=layers[id];if(!l)return;
   const k=size/l.extent;
   for(let n=0;n<l.length;n++){
    const f=l.feature(n),props=f.properties;
    fn(f,props.class,props,k);
   }
  };
  const trace=(f,k)=>{
   ctx.beginPath();
   for(const line of f.loadGeometry()){
    for(let i=0;i<line.length;i++){const pt=line[i];if(!i)ctx.moveTo(pt.x*k,pt.y*k);else ctx.lineTo(pt.x*k,pt.y*k);}
    if(f.type===3)ctx.closePath();
   }
  };
  for(const id of ['landcover','landuse','water','waterway','building']){
   if(id==='building'&&z<15)continue;
   each(id,(f,c,p,k)=>{
    const color=({park:'#bedfb7',garden:'#c5e5b9',wood:'#b1d9b2',grass:'#cbe7bf',cemetery:'#cce5c5',hospital:'#f5ded6',school:'#f2e8c8',university:'#efe8cb',industrial:'#e2e2e4',railway:'#dddde0',pitch:'#b9dfc1',stadium:'#cae8bf',sand:'#f5e4bc'})[c]||({building:'#dad8d2',water:'#a9d8ed',waterway:'#a9d8ed'})[id];
    if(!color)return;trace(f,k);
    if(f.type===3){ctx.fillStyle=color;ctx.fill('evenodd');}
    if(id==='building'||id==='waterway'){ctx.strokeStyle=id==='building'?'#c9c8c2':color;ctx.lineWidth=id==='building'?.6:2;ctx.stroke();}
   });
  }
  ctx.lineCap='round';ctx.lineJoin='round';
  const roads=[];
  each('transportation',(f,c,p,k)=>{
   const rank=({motorway:6,trunk:6,primary:5,secondary:4,tertiary:3,minor:2,residential:2,service:1,rail:0,transit:0,path:0})[c]??1;
   if((rank===0&&z<15)||(rank<2&&z<14))return;
   roads.push({rank,f,k,c});
  });
  roads.sort((a,b)=>a.rank-b.rank);
  for(const edge of [true,false])for(const {rank,f,k,c} of roads){
   const width=Math.max(1,Math.min(52,(1.4+rank*1.75)*Math.pow(2,(z-16)*.63)));
   trace(f,k);ctx.lineWidth=width+(edge?1.7:0);
   ctx.strokeStyle=rank===0?(c==='rail'?'#9fa9ae':'#cbcbc6'):edge?'#c9c6bb':rank>=4?'#ffda8c':rank===3?'#fff4d6':'#fff';
   if(!rank)ctx.setLineDash([3,3]);ctx.stroke();ctx.setLineDash([]);
  }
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
   if(f.type!==1||id==='poi'&&(z<15||!['railway','park','hospital','college','school','attraction','museum','town_hall','stadium','bus_station'].includes(c)))return;
   const name=p['name:en']||p.name;if(!name||name.length>44)return;
   const pt=f.loadGeometry()[0][0];
   labels.push({name,x:offsetX+pt.x*k,y:offsetY+pt.y*k,angle:0,rank:id==='place'?5:2});
  });
  ctx.restore();
 }
 function typography(ctx,labels,w,h){
  const used=[],names=new Set();ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
  for(const {x,y,name,rank,angle} of labels.sort((a,b)=>b.rank-a.rank)){
   if(x<10||x>w-10||y<12||y>h-10||names.has(name))continue;
   ctx.font=rank===5?'bold 15px Inter, sans-serif':'500 12px Inter, sans-serif';
   const half=ctx.measureText(name).width/2;
   const a=half*Math.abs(Math.cos(angle))+12,b=half*Math.abs(Math.sin(angle))+11;
   if(used.some(o=>Math.abs(o.x-x)<o.a+a&&Math.abs(o.y-y)<o.b+b))continue;
   names.add(name);used.push({x,y,a,b});
   ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.lineWidth=3.3;ctx.strokeStyle='#fffffff0';ctx.strokeText(name,0,0);
   ctx.fillStyle=rank===5?'#263e55':rank===2?'#096e69':'#545861';ctx.fillText(name,0,0);ctx.restore();
  }
 }
 function attach(map){
  map.setMaxZoom(19);map.setMinZoom(2);
  const canvas=L.DomUtil.create('canvas','leaflet-zoom-hide ipAtlas',map.getPane('tilePane'));
  canvas.style.pointerEvents='none';canvas.style.position='absolute';
  const badge=L.control({position:'topright'});
  badge.onAdd=()=>L.DomUtil.create('div','ipMapStatus');badge.addTo(map);
  const state=badge.getContainer();
  Object.assign(state.style,{background:'#fffffff0',borderRadius:'7px',font:'600 12px/1.5 Inter, sans-serif',color:'#274b60',padding:'5px 9px',boxShadow:'0 1px 4px #122e5530',maxWidth:'200px'});
  state.setAttribute('role','status');
  map.attributionControl.addAttribution('<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://openmaptiles.org" target="_blank" rel="noopener">OpenMapTiles</a> · Data from <a href="https://openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>');
  let turn=0;
  function render(){
   const ticket=++turn,sz=map.getSize(),w=sz.x,h=sz.y;if(!w||!h)return;
   const z=map.getZoom(),level=z>=14?14:z>=12?12:Math.max(0,z-1),size=256*2**(z-level);
   const d=Math.min(devicePixelRatio||1,2),bounds=map.getPixelBounds(),lo=bounds.min,hi=bounds.max;
   L.DomUtil.setPosition(canvas,map.containerPointToLayerPoint([0,0]));
   canvas.style.width=w+'px';canvas.style.height=h+'px';canvas.width=w*d;canvas.height=h*d;
   const ctx=canvas.getContext('2d');ctx.scale(d,d);
   const labels=[],requests=[];
   state.textContent='Loading streets…';
   let available=0,offline=0;
   for(let y=Math.max(0,Math.floor(lo.y/size));y<=Math.min(2**level-1,Math.floor(hi.y/size));y++)for(let x=Math.floor(lo.x/size);x<=Math.floor(hi.x/size);x++){
    const left=x*size-lo.x,top=y*size-lo.y,n=2**level;
    requests.push(load(level,(x%n+n)%n,y).then(tile=>{
     if(ticket!==turn||!tile)return;
     paint(ctx,tile.layers,left,top,size,z,labels);
     available++;if(tile.local)offline++;
     if(available===1)state.textContent=tile.local?'Mumbai · Local streets':'Street map';
    }));
   }
   Promise.allSettled(requests).then(()=>{
    if(ticket!==turn)return;
    typography(ctx,labels,w,h);
    if(!available){
     ctx.fillStyle='#4a647c';ctx.font='12px Inter, sans-serif';
     for(let u=55;u<w;u+=210)for(let v=70;v<h;v+=105){
      const g=map.containerPointToLatLng([u,v]).wrap();ctx.fillText(g.lat.toFixed(4)+', '+g.lng.toFixed(4),u,v);
     }
    }
    state.textContent=!available?'GPS grid · Streets unavailable':available<requests.length?'Partial street coverage':available===offline?'Mumbai · Local streets':'Street map';
   });
  }
  map.on('moveend resize',render);map.on('unload',()=>{turn++;});
  if(map.getZoom()!=null)render();
 }
 return {attach};
})();
