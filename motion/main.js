import {gsap} from 'gsap';
import {ScrollTrigger} from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
const root=document.documentElement;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const login=document.querySelector('#loginPage');
const workspace=document.querySelector('#workspace');
const board=document.querySelector('#summary');
let currentTitle,current, release=()=>{};

// Capture geometry only. The application still validates and signs in synchronously.
let loginRect,finishDrive;
login?.querySelector('#loginForm')?.addEventListener('submit',()=>{
  loginRect=login.getBoundingClientRect();
  requestAnimationFrame(()=>{loginRect=null});
},true);

function depart(model,dispose){
  const rect=loginRect;
  login.inert=true;
  login.style.setProperty('--start-top',rect.top+'px');
  login.style.setProperty('--start-width',rect.width+'px');
  login.classList.add('driving');
  // Use the same animation clock for the wheels, truck and final fade.
  const drive=model?.depart();
  const fade=gsap.timeline({onComplete:finish});
  // On short screens the submit button can be a full scroll below the artwork.
  if(rect.top<0)fade.to(login,{y:-rect.top,duration:.32,ease:'power2.out'},0);
  if(drive)fade.add(drive,0);
  fade.to(login,{opacity:0,duration:.21,ease:'sine.inOut'},(drive?.duration()??1.05)-.125);
  const timer=setTimeout(finish,4500);
  function finish(){
    if(finishDrive!==finish)return;
    finishDrive=null;
    clearTimeout(timer);
    fade.kill();
    gsap.set(login,{clearProps:'opacity,transform'});
    login.classList.remove('driving');
    login.style.removeProperty('--start-top');
    login.style.removeProperty('--start-width');
    login.inert=false;
    window.removeEventListener('keydown',finish,true);
    dispose();
  }
  finishDrive=finish;
  fade.onfinish=finish;
  window.addEventListener('keydown',finish,true);
}

function animatePage(host){
  const yard=host.classList.contains('loginArt');
  const sceneBox=yard?host.querySelector('.yard'):host;
  const rail=document.createElement("div");
  rail.className="reading-line";rail.setAttribute("aria-hidden","true");
  if(!yard)document.body.append(rail);
  let closed=false,frame,progress=0,visible=false,model;
  const context=gsap.context(()=>{
    if(yard){
      const choices=login.querySelectorAll('#accountChoices button');
      if(choices.length)gsap.from(choices,{
        y:12,opacity:.6,duration:.48,stagger:.055,ease:'power3.out',clearProps:'opacity,transform'
      });
    }else{
      gsap.fromTo(rail,{scaleX:0},{scaleX:1,ease:'none',scrollTrigger:{
        start:0,end:'max',scrub:.18,onRefresh:t=>{rail.hidden=t.end<=1}
      }});
      const road=host.querySelector('#road');
      if(road)gsap.to(road,{scale:1.16,transformOrigin:'72% 50%',ease:'none',
        scrollTrigger:{trigger:host,start:'top top',end:'bottom top',scrub:.32}
      });
      gsap.from(host.querySelectorAll('h1,#location,.progress'),{
        y:14,autoAlpha:0.5,duration:.46,stagger:.075,ease:'power3.out',clearProps:'opacity,visibility,transform'
      });
    }
    ScrollTrigger.create({
      trigger:host,start:0,end:'bottom top',
      onUpdate:self=>{progress=self.progress;model?.scroll(progress)}
    });
  });
  // Animate decorative accents only. Do not replace the browser's native focus or scroll.
  const reveals=new Set();
  function reveal(items){
    const tween=gsap.from(items,{y:24,rotationX:5,transformPerspective:950,
      opacity:.7,duration:.58,stagger:{amount:Math.min(.32,items.length*.065)},
      ease:'power3.out',clearProps:'opacity,transform',onComplete:()=>reveals.delete(tween)});
    reveals.add(tween);
  }
  // Observe stable section boundaries. Live updates replace their contents frequently.
  const nodes=new Map();
  const seen=new WeakSet();
  function sync(){
    if(closed)return;
    for(const [node,trigger] of nodes){
      if(!node.isConnected){trigger.kill();nodes.delete(node)}
    }
    if(!yard){
      for(const node of document.querySelectorAll('#view>.panel,#view>.grid,#insights>.panel,#audit .flowZone,#audit .log>.row,#work>article,#weekly,.deskStats')){
        if(seen.has(node)||!node.offsetHeight)continue;
        seen.add(node);
        if(node.getBoundingClientRect().top<innerHeight*.86)continue;
        const trigger=ScrollTrigger.create({
          trigger:node,start:'top 94%',once:true,
          onEnter:()=>{
            if(closed||node.contains(document.activeElement))return;
            const items=node.matches('.flowZone')?[...node.querySelectorAll('h3,li')]:
              node.matches('.grid,.deskStats')?[...node.children]:[node];
            if(items.length)reveal(items);
          }
        });
        nodes.set(node,trigger);
      }
    }
    ScrollTrigger.refresh(true);
  }
  const queue=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(sync)};
  const layout=new ResizeObserver(queue);
  layout.observe(workspace||document.querySelector('main'));
  const changes=new MutationObserver(queue);
  for(const el of document.querySelectorAll('#view,#work,#insights,#audit'))changes.observe(el,{childList:true,subtree:el.id==='audit'});
  queue();
  const view=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    model?.setVisible(visible);
  });
  view.observe(sceneBox);
  // WebGL is optional. Leave the original artwork untouched until a frame is ready.
  const canvas=document.createElement('canvas');
  canvas.className='site-motion';
  canvas.setAttribute('aria-hidden','true');
  const fallback=()=>{
    canvas.remove();
    if(yard&&!closed)host.classList.add('yardFallback');
  };
  let gl;
  try{gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})}
  catch{/* The static illustration is also available with canvas access blocked. */}
  if(!gl)fallback();
  else{
    import('./site.js').then(({createSite})=>{
      if(closed)return;
      model=createSite(canvas,gl,sceneBox,yard,gsap);
      model.scroll(progress);
      model.setVisible(visible);
      host.append(canvas);
      canvas.addEventListener('webglcontextlost',()=>{fallback();model?.setVisible(false)},{once:true});
    }).catch(fallback);
  }
  return signingIn=>{
    closed=true;cancelAnimationFrame(frame);layout.disconnect();changes.disconnect();view.disconnect();
    context.revert();rail.remove();reveals.forEach(t=>t.revert());
    nodes.forEach(t=>t.kill());
    function dispose(){
      host.classList.remove('yardFallback');
      canvas.remove();model?.dispose();
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    }
    if(yard&&signingIn&&loginRect&&!document.hidden){
      if(!canvas.isConnected)host.classList.add('yardFallback');
      depart(canvas.isConnected?model:null,dispose);
    }else dispose();
  };
}

function update(){
  const host=board?(board.querySelector('h1')?board:null):
    !login.hidden?login.querySelector('.loginArt'):!workspace.hidden?document.querySelector('#hero'):null;
  const next=reduced.matches||root.classList.contains('calm')?null:host;
  if(current===next&&(!board||!next||board.querySelector('h1')===currentTitle))return;
  currentTitle=board?.querySelector('h1');
  finishDrive?.();
  release(next?.id==='hero');
  loginRect=null;
  current=next;
  root.classList.toggle('motion-ready',!!next);
  release=next?animatePage(next):()=>{};
}
const observer=new MutationObserver(update);
observer.observe(root,{attributes:true,attributeFilter:['class']});
if(board)observer.observe(board,{childList:true});
else for(const el of [login,workspace])observer.observe(el,{attributes:true,attributeFilter:['hidden']});
reduced.addEventListener('change',update);
update();
