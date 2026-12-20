import * as T from 'three';

const amber=0xffb739,ink=0x15183c,steel=0x36566b,glass=0x343765,cream=0xfff5cb;

// Build the lattice, windows and road markings in batches, with one draw per group.
function kit(scene){
  const cube=new T.BoxGeometry(),round=new T.CylinderGeometry(1,1,1,24);
  const paint=new T.MeshStandardMaterial({roughness:.62,metalness:.12});
  const batches=new Map(),tmp=new T.Object3D();
  function part(parent,color,x,y,z,w,h,d,geometry=cube,angle=0){
    tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(0,0,angle);tmp.updateMatrix();
    if(!batches.has(parent))batches.set(parent,new Map());
    const group=batches.get(parent);
    if(!group.has(geometry))group.set(geometry,[]);
    group.get(geometry).push([tmp.matrix.clone(),new T.Color(color)]);
  }
  function beam(parent,color,a,b,r){
    const start=new T.Vector3(...a),end=new T.Vector3(...b);
    const len=start.distanceTo(end);
    tmp.position.lerpVectors(start,end,.5);
    tmp.scale.set(r,len,r);tmp.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize());
    tmp.updateMatrix();
    if(!batches.has(parent))batches.set(parent,new Map());
    const group=batches.get(parent);
    if(!group.has(cube))group.set(cube,[]);
    group.get(cube).push([tmp.matrix.clone(),new T.Color(color)]);
  }
  function finish(){
    for(const [parent,batch] of batches)for(const [geometry,parts] of batch){
      const mesh=new T.InstancedMesh(geometry,paint,parts.length);
      parts.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)});
      parent.add(mesh);
    }
    batches.clear();
  }
  const group=(parent=scene)=>{const g=new T.Group();parent.add(g);return g};
  return {part,beam,group,finish,round};
}

function vehicle({part,group,round}){
  const truck=group(),body=group(truck),wheels=[];
  const box=(...args)=>part(body,...args);
  box(ink,.1,.43,0,6.6,.22,1.52);
  box(0x749099,-.76,.64,0,4.98,.17,1.76);
  box(amber,2.48,1.25,0,1.55,1.55,1.64);
  box(glass,2.59,1.49,0,1.4,.66,1.68);
  box(amber,2.46,1.91,0,1.64,.23,1.77);
  // Cab trim, split windshield, steps and an amber roof light.
  box(steel,2.52,1.48,0,.065,.65,1.71);
  box(ink,2.26,2.06,0,.47,.09,.55);
  box(0xff8e30,2.26,2.16,0,.31,.14,.37);
  box(steel,2.02,.51,0,.52,.13,1.85);
  box(cream,2.5,.93,0,1.47,.055,1.67);
  box(ink,3.27,.81,0,.08,.39,.97);
  box(steel,3.34,.49,0,.12,.16,1.73);
  for(const side of [-1,1]){
    box(cream,3.29,.8,.65*side,.08,.19,.29);
    box(0xef624a,-3.19,.48,.69*side,.06,.17,.15);
    box(amber,3.2,1.47,.81*side,.1,.72,.08);
    box(steel,3,1.46,.94*side,.11,.24,.18);
    box(ink,2.11,1.04,.83*side,.18,.04,.05);
    for(let i=0;i<7;i++)box(cream,-3+i*.69,.65,.885*side,.24,.065,.025);
    for(const x of [-2.6,-1.71,1.25,2.64]){
      const hub=group(truck);hub.position.set(x,.35,side*.78);wheels.push(hub);
      hub.rotation.x=Math.PI/2;
      part(hub,0x091420,0,0,0,.36,.31,.36,round);
      part(hub,0xa7bbbe,0,side*.16,0,.21,.035,.21,round);
      part(hub,ink,0,.19*side,0,.115,.035,.115,round);
      part(hub,cream,.15,.185*side,0,.035,.02,.035);
    }
  }
  return {truck,body,wheels};
}

function container({part,group,beam}){
  const load=group();
  part(load,0xe18a20,0,.94,0,4.15,1.88,1.64);
  for(const side of [-1,1]){
    for(let i=-9;i<=9;i++)part(load,amber,i*.21,.94,side*.83,.105,1.76,.055);
    for(const y of [.06,1.82])part(load,0xffdd88,0,y,side*.84,4.22,.12,.1);
    for(const x of [-2.03,2.03])part(load,amber,x,.94,side*.84,.14,1.85,.12);
  }
  part(load,ink,0,.94,.885,2.45,1.23,.04);
  const line=[[-1,.92],[-.59,.92],[-.37,1.34],[-.08,.49],[.25,1.24],[.44,.92],[1,.92]];
  line.slice(1).forEach(([x,y],i)=>beam(load,0xffd077,[...line[i],.92],[x,y,.92],.09));
  return load;
}

function yardScene(k){
  const {group,part,beam}=k;
  const world=group(),hoist=group(),cables=group(),trolley=group(),sling=group(hoist);
  const roadY=.02;
  part(world,ink,0,-1.25,2,64,2.5,6);
  part(world,0x474379,0,-1.1,-10,80,.18,25);
  for(let x=-29;x<30;x+=2)part(world,cream,x,roadY,3.46,1,.02,.065);
  for(const z of [-.85,4.85]){
    part(world,0xc8e2de,0,.04,z,64,.14,.14);
    for(let x=-28;x<28;x+=2)part(world,0x2d2c54,x,.08,z,1,.13,.16);
  }
  // Tower crane with a triangular jib, braced mast, counterweight and trolley.
  const mx=-5.3,mast=group(world);
  mast.position.z=-2.4;
  for(const z of [-.58,.58]){
    for(const x of [mx-.56,mx+.56])part(mast,amber,x,4.65,z,.16,9.3,.16);
    for(let i=0;i<9;i++){
      const dx=i%2?.55:-.55;
      beam(mast,amber,[mx+dx,i,z],[mx-dx,i+1,z],.095);
      part(mast,0xd38029,mx,i,z,1.14,.075,.1);
    }
    part(world,amber,.2,9.07,z,20,.15,.14);
    for(let i=-9;i<=9;i++){
      beam(world,amber,[i-.5,9.1,z],[i,9.86,0],.07);
      beam(world,amber,[i+.5,9.1,z],[i,9.86,0],.07);
    }
    beam(world,amber,[mx+z,9.15,z],[mx,11.8,0],.13);
  }
  part(world,0xffe3a1,.2,9.86,0,20,.12,.12);
  for(const x of [-9.6,.5,8.9])beam(world,steel,[mx,11.8,0],[x,9.9,0],.05);
  part(world,cream,mx,11.94,0,.18,.24,.18);
  part(world,ink,mx,8.63,-1.18,2.4,.5,4.1);
  part(world,amber,mx+1,8.9,.66,1.15,1.56,1.24);
  part(world,glass,mx+1,9,.67,1.18,1.03,1.27);
  for(let i=0;i<4;i++)part(world,steel,-9.5+.42*i,8.85,0,.4,1.64,1.6);
  part(mast,steel,mx,.29,0,2.15,.58,2.15);
  part(trolley,ink,0,8.93,0,1,.33,1.4);
  for(const x of [-.14,.14])part(cables,ink,x,-.5,0,.048,1,.048);
  part(hoist,steel,0,0,0,.48,.43,.38);
  for(const x of [-1.93,1.93])for(const z of [-.68,.68])beam(sling,ink,[0,0,0],[x,-1.32,z],.045);
  // Curved suspension cables, deck and towers behind the work site.
  part(world,0x3c6776,0,1.43,-6,60,.36,1.4);
  for(const x of [-11,4,19]){
    part(world,0x71959a,x,2.96,-6,.4,8.2,.6);
    for(let i=0;i<15;i++){
      const y=t=>2.18+4.65*((t-7.5)/7.5)**2;
      beam(world,0xd1d9bc,[x+i,y(i),-6],[x+i+1,y(i+1),-6],.065);
      beam(world,steel,[x+i,1.48,-6],[x+i,y(i),-6],.035);
    }
  }
  for(let i=0;i<36;i++){
    const x=i*1.64-30,h=1.6+Math.sin(i*83)**4*5.2,z=-12-(i%3)*2;
    part(world,0x353668,x,h/2-1,z,1.48,h,1.9);
    for(let j=0;j<h-1;j+=.56){
      part(world,0x8888b5,x,j,z+.96,1.51,.09,.06);
      if((i+Math.round(j*2))%3===0)part(world,cream,x+.25,j+.2,z+.97,.36,.14,.04);
    }
  }
  return {hoist,cables,trolley,sling};
}

// Bridge deck in the foreground, with separate pylon groups for responsive framing.
function crossing({group,part,beam}){
  const deck=group();
  const piers=[];
  part(deck,0x20244b,0,-.36,0,240,.7,4.6);
  for(const side of [-1,1]){
    part(deck,0x8286b7,0,-.19,side*2.32,240,.22,.09);
    part(deck,amber,0,-.44,side*2.32,240,.06,.08);
    part(deck,0xe7d8be,0,.025,side*1.92,240,.045,.05);
  }
  for(let x=-115;x<=115;x+=2.4){
    part(deck,cream,x,.014,1.25,1.15,.028,.06);
    part(deck,steel,x,.23,-2.17,.055,.46,.055);
    part(deck,0x686b96,x,-1.02,0,.28,.74,3.8);
    part(deck,0xa7b4ed,x,.46,-2.17,2.42,.055,.055);
  }
  for(const direction of [-1,1]){
    const pier=group();
    for(const side of [-1,1]){
      const foot=direction*.6;
      beam(pier,side===1?0xb0b2e0:0x636a9c,[foot,-.5,-2.15],[side*.16,7.8,-2.15],.28);
      part(pier,amber,side*.16,7.83,-2.15,.3,.14,.3);
      for(let i=0;i<6;i++){
        beam(pier,0xe2dcca,[side*.16,7.52-i*.43,-2.15],
          [side*(9.6-i*1.35),.14,-2.15],.047);
      }
    }
    piers.push(pier);
  }
  return {piers};
}

export function createSite(canvas,context,box,yard,gsap){
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,120);
  const sunlight=new T.DirectionalLight(0xffedd1,2.45);
  sunlight.position.set(8,12,6);
  const rim=new T.DirectionalLight(0xd5cfff,2.1);
  rim.position.set(-7,6,-9);
  scene.add(new T.HemisphereLight(0xe6ffff,0x6f93af,1.7),sunlight,rim);
  const k=kit(scene),{truck,body,wheels}=vehicle(k),load=container(k);
  const site=yard?yardScene(k):crossing(k);
  if(yard){
    scene.fog=new T.Fog(0xb8a4d3,32,53);
    const sun=new T.Mesh(new T.CircleGeometry(2.65,64),new T.MeshBasicMaterial({color:0xfff4d1,fog:false}));
    sun.position.set(4.6,3.65,-17);
    scene.add(sun);
  }
  if(yard){
    // Soft contact shadows on the tarmac and the passing trailer bed.
    function shadow(parent,width,depth,y){
      const plane=new T.Mesh(new T.PlaneGeometry(width,depth),new T.ShaderMaterial({
        transparent:true,depthWrite:false,uniforms:{strength:{value:1}},
        vertexShader:`varying vec2 p; void main(){
          p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
        fragmentShader:`uniform float strength; varying vec2 p; void main(){
          float edge=max(abs(p.x),abs(p.y));
          gl_FragColor=vec4(.035,.023,.095,strength*.72*(1.-smoothstep(.54,1.,edge)));
        }`
      }));
      plane.rotation.x=-Math.PI/2;
      plane.position.y=y;
      parent.add(plane);
      return plane;
    }
    shadow(truck,8.7,3.6,.032);
    site.shade=shadow(scene,5.4,2.3,.731);
  }
  k.finish();
  const state={x:-9.75,y:4.38,rail:4.25,compression:0,retract:0,yaw:-.11,travel:0,look:0,drift:0};
  let span=22,visible=false,disposed=false;
  const target=new T.Vector3();
  function draw(){
    if(!visible||disposed||document.hidden||context.isContextLost())return;
    const x=yard?state.x:span*(state.x+state.travel*.25)+4*state.x;
    const rigX=yard?state.rail:0;
    truck.position.set(x,0,0);
    body.position.y=-state.compression;
    wheels.forEach(hub=>hub.rotation.y=-x/.36);
    const aboard=!yard||state.y<=.726;
    load.position.set(aboard?x-.76:rigX,yard?state.y-state.compression:.725,0);
    if(yard){
      site.shade.visible=state.y<4.2&&!aboard;
      site.shade.position.x=rigX;
      site.shade.material.uniforms.strength.value=T.MathUtils.clamp((4.2-state.y)/3.5,0,1);
      const hook=state.y-state.compression+3.2+state.retract*3.55;
      site.sling.scale.setScalar(Math.max(.001,1-state.retract*2.4));
      site.trolley.position.x=rigX;
      site.hoist.position.set(rigX,hook,0);
      site.cables.position.set(rigX,8.92,0);
      site.cables.scale.y=8.92-hook;
      const angle=state.yaw+state.drift+state.look+state.travel*.17;
      target.set(-.74,5.65,0);
      camera.position.set(31*Math.sin(angle),11+state.travel*4+state.drift*9,31*Math.cos(angle));
    }else{
      // Rise from road level as the visitor scrolls through the banner.
      const rise=state.travel+state.drift;
      target.set(0,3.42,0);
      camera.position.set(0,7+rise*11,36);
      site.piers[0].position.x=span*.235;
      site.piers[1].position.x=span*.439;
    }
    camera.lookAt(target);
    renderer.render(scene,camera);
  }
  function resize(){
    const w=box.clientWidth,h=yard?box.clientHeight:box.clientWidth<600?114:154;
    if(!w||!h)return;
    const ratio=w/h;
    const height=yard?Math.max(13.9,13.6/ratio):9.8;
    span=height*ratio;
    camera.left=-span/2;camera.right=span/2;
    camera.top=height/2;camera.bottom=-height/2;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
    renderer.setSize(w,h);
    canvas.style.top=yard?'0':'auto';
    if(!yard)canvas.style.bottom='3px';
    draw();
  }
  const sizes=new ResizeObserver(resize);sizes.observe(box);
  resize();
  const timeline=gsap.timeline({paused:true,onUpdate:draw});
  if(yard){
    timeline.to(state,{yaw:.085,duration:4.6,ease:'power2.inOut'},0)
      .to(state,{x:1.76,duration:2.03,ease:'sine.out'},0)
      .to(state,{y:4.7,duration:.7,ease:'sine.inOut'},0)
      .to(state,{rail:1,duration:1.59,ease:'sine.inOut'},.23)
      .to(state,{y:.725,duration:1.43,ease:'sine.inOut'},1.94)
      .to(state,{compression:.075,duration:.105,ease:'power1.out'},3.37)
      .to(state,{compression:0,duration:.29,ease:'back.out(1.35)'},3.475)
      .to(state,{retract:1,duration:.86,ease:'power2.inOut'},3.49)
      .to(state,{rail:4.25,duration:2.7,ease:'sine.inOut'},4.95);
    // A slow orbit keeps the parked truck in frame after the lift.
    timeline.to(state,{drift:-.21,duration:8,repeat:-1,yoyo:true,ease:'sine.inOut'},5);
  }else{
    state.x=-.85;
    // Both ends are outside the frustum, even when the page is scrolled.
    timeline.repeat(-1)
      .to(state,{x:.13,duration:3.1,ease:'power2.out'},0)
      .to(state,{drift:.16,duration:4.8,ease:'sine.inOut',yoyo:true,repeat:1},0)
      .to(state,{x:.65,duration:3.3,ease:'power2.in'},6.3);
  }
  const move=gsap.quickTo(state,'look',{duration:.72,ease:'power3.out',onUpdate:draw});
  const scroll=gsap.quickTo(state,'travel',{duration:.34,ease:'power2.out',onUpdate:draw});
  function steer(e){
    if(!visible||e.pointerType!=='mouse')return;
    const rect=box.getBoundingClientRect();
    move(((e.clientX-rect.left)/rect.width-.5)*.28);
  }
  const reset=()=>move(0);
  const parent=box.parentElement;
  if(yard){parent.addEventListener('pointermove',steer);parent.addEventListener('pointerleave',reset)}
  let departure,firstFrame;
  function resume(){
    if(departure)return;
    cancelAnimationFrame(firstFrame);
    if(!visible||document.hidden){timeline.pause();return}
    draw();
    // Compile and paint before starting the clock on slower GPUs.
    firstFrame=requestAnimationFrame(()=>{
      if(!disposed&&!departure&&visible&&!document.hidden)timeline.play();
    });
  }
  document.addEventListener('visibilitychange',resume);
  return {
    scroll,
    depart(){
      visible=true;
      timeline.pause();
      move.tween.pause();
      scroll.tween.pause();
      // Finish seating the container and lift the hook before rolling away.
      const settle=Math.max(0,4.16-timeline.time())*.14;
      departure=gsap.timeline({onUpdate:draw});
      if(settle)departure.to(timeline,{time:4.16,duration:settle,ease:'none'});
      departure.to(state,{x:span*.55+4,duration:1.08,ease:'power1.in'},settle);
      draw();
      return departure;
    },
    setVisible(value){visible=value;resume()},
    dispose(){
      disposed=true;cancelAnimationFrame(firstFrame);departure?.kill();timeline.kill();move.tween.kill();scroll.tween.kill();
      sizes.disconnect();document.removeEventListener('visibilitychange',resume);
      parent.removeEventListener('pointermove',steer);parent.removeEventListener('pointerleave',reset);
      const resources=new Set();
      scene.traverse(o=>{
        if(o.isInstancedMesh)o.dispose();
        if(o.isMesh){resources.add(o.geometry);resources.add(o.material)}
      });
      resources.forEach(obj=>obj.dispose());renderer.dispose();
    }
  };
}
