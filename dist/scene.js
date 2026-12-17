// The schematic and rehearsal pairs share this projected road segment.
// Coordinates are drawing units only. No geographic data is used.
function roadScene(stage = -1, corrected = false, zoneCode = "A1") {
  const hero=stage<0;
  const point=(u,v,z=0)=>[310+u+v*.92,127-u*.39+v*.47-z];
  let s='<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="520" viewBox="0 0 600 260">';
  const poly=(pts,color)=> s+='<polygon points="'+pts.map(p=>point(...p).join(',')).join(' ')+'" fill="'+color+'"/>';
  function rect(u,v,w,d,z,c) {
    poly([[u,v,z],[u+w,v,z],[u+w,v+d,z],[u,v+d,z]],c);
  }
  function block(u,v,w,d,h,t,l,r,z=0) {
    poly([[u,v,z],[u,v+d,z],[u,v+d,z+h],[u,v,z+h]],l);
    poly([[u,v+d,z],[u+w,v+d,z],[u+w,v+d,z+h],[u,v+d,z+h]],r);
    rect(u,v,w,d,z+h,t);
  }
  function symbol(id,u,v,k=1) {
    const [x,y]=point(u,v);
    s+='<use href="#'+id+'" transform="translate('+x+' '+y+') scale('+k+')"/>';
  }
  s+=`<defs>
    <pattern id="grid" width="90" height="34" patternUnits="userSpaceOnUse"><path d="M0 17 45 0 90 17 45 34Z" fill="none" stroke="#355679" stroke-width=".65"/></pattern>
    <g id="tree"><ellipse rx="13" ry="5" fill="#102d42" opacity=".55"/><path d="M0 0V-24" stroke="#93c5bd" stroke-width="3"/>
    <path d="M0-45Q-21-23-10-13Q0-4 10-13Q20-24 0-45" fill="#0d9e92"/><path d="M0-45Q-22-22-9-12L0-19" fill="#4ad4ad"/><path d="M0-30V-8L10-13L12-21" fill="#067474"/></g>
    <g id="cone"><path fill="#10243a" d="M-7-1 0-4 8-1 0 3Z"/><path fill="#ff793f" d="M-5-1 -1-14 1-14 5-1 0 1Z"/><path fill="#fff" d="M-3-6 -2-9 2-9 3-6Z"/></g>
    <g id="lamp"><path fill="none" stroke="#a1bfd6" stroke-width="2" d="M0 0V-53l-13-7"/><path stroke="#f3ffff" stroke-width="3" d="M-21-64l10 5"/></g>
    <g id="barrier"><path stroke="#dbe8ee" stroke-width="2" d="M-12-8v12M12 2v13"/><path d="M-16-12 16 2V11L-16-3Z" fill="#fff"/><path d="M-16-12l6 3 4 10-6-2zm12 5 6 3 4 11-6-3zM8-1l6 2 2 10-5-2Z" fill="#ff753a"/></g>
    </defs><rect width="600" height="260" fill="#102d4e"/><rect width="600" height="260" fill="url(#grid)"/>`;
  function building(u,v,w,d,h) {
    block(u,v,w,d,h,'#496c8c','#234665','#305676');
    rect(u+3,v+3,w-6,d-6,h+.1,'#365774');
    block(u+w*.45,v+8,12,10,5,'#60829c','#2a4866','#496580',h);
    for(let z=7;z<h-6;z+=11) {
      for(let x=4;x<w-4;x+=9) poly([[u+x,v+d,z],[u+x+5,v+d,z],[u+x+5,v+d,z+5],[u+x,v+d,z+5]],(x+z)%7===0?'#83cbd1':'#183c5d');
      for(let y=4;y<d-4;y+=10) poly([[u,v+y,z],[u,v+y+5,z],[u,v+y+5,z+5],[u,v+y,z+5]],'#153650');
    }
  }
  block(-355,-166,780,330,12,'#214c64','#193955','#193955',-21);
  for(const u of [-295,-160,-25,110,245]) {
    block(u,-161,123,90,7,'#41667b','#213e5a','#244363',-8);
    building(u+6,-153,48,45,u===-160?78:44);
    building(u+63,-157,50,62,u===-295?68:36);
    for(const x of [17,42,97]) symbol('tree',u+x,-84,x===17?.92:.63);
  }
  rect(-400,-73,800,146,-4,'#263b53');
  for(const v of [-71,60]) {
    for(let i=-390;i<420;i+=24) block(i,v,23.5,11,4,'#85a1b2','#476883','#456684',-4);
  }
  for(const v of [-54,52]) rect(-400,v,810,2,0,'#a1bacb');
  for(let u=-396;u<420;u+=36) rect(u,0,20,2,0,'#edf6f8');
  rect(-150,6,300,43,0,hero?'#16788a':'#556677');
  if(hero) {
    rect(-150,6,300,43,0,'#127583');
    for(const v of [6,48]) rect(-150,v,300,2,0,'#44f6dc');
    for(const u of [-150,148]) rect(u,6,2,44,0,'#44f6dc');
    for(let u=-130;u<145;u+=27) rect(u,26,14,2,0,'#4abbb8');
  } else if(stage<=1) {
    rect(-145,12,290,29,0,'#ad7755');
    rect(-138,17,276,19,0,stage===0?'#432d23':'#805337');
    if(stage>0) {
      block(-135,22,270*stage,8,4,'#61d6ef','#497e92','#2487a6');
      for(let j=-117;j<270*stage-135;j+=45) block(j,21,4,10,6,'#c7e5ef','#669fa9','#6994b7');
    }
  } else {
    rect(-150,6,300*Math.min(1,stage-1),43,0,'#192d43');
    if(stage>2) {
      rect(-150,45,300*(stage-2),3,0,'#ffcf55');
      for(let u=-147;u<300*(stage-2)-150;u+=42) rect(u,9,24,3,0,'#fff');
    }
  }
  for(const u of [-139,-83,-27,29,85,141]) symbol('cone',u,5);
  for(const u of [-147,145]) symbol('barrier',u,24);
  if(corrected) for(const u of [-93,-45,3,51,99]) symbol('cone',u,49);
  for(const u of [-188,103,270]) symbol('lamp',u,-62);
  for(const u of [-180,-34,112,258]) {
    block(u,75,135,82,6,'#196269','#214760','#193e5a',-7);
    for(const x of [13,37,102,122]) symbol('tree',u+x,88+x%9,x%2?.76:.94);
    if(u>0) building(u+31,106,65,42,u===112?36:66);
    symbol('lamp',u+76,66);
  }
  if(hero) {
    const [x,y]=point(5,26);
    s+=`<g transform="translate(${x} ${y})"><ellipse rx="23" ry="9" fill="#32f2d3" opacity=".25"/><ellipse rx="14" ry="5" fill="none" stroke="#90fff0" stroke-width="1.7"/><circle r="3" fill="#fff"/>
    <path d="M0-5Q-28-34-28-48A28 28 0 1 1 28-48Q28-34 0-5Z" fill="#36efd2" stroke="#8affef" stroke-width="2"/>
    <text x="0" y="-41" font-family="Arial,sans-serif" font-weight="bold" font-size="21" fill="#0c3450" text-anchor="middle">${zoneCode}</text></g>`;
  }
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s+'</svg>');
}
