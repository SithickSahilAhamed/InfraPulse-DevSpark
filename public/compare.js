// Run on demand on the viewer's device. Nothing in this output grants approval.
async function compareImages(reference,citizen,node,ta=false){
 const t=(a,b)=>ta?b:a;
 node.textContent=t('Loading YOLOv8 and comparing both photos…','YOLOv8 மூலம் படங்களை ஒப்பிடுகிறோம்…');
 async function pixels(src){
  const im=new Image();im.src=src;await im.decode();
  const canvas=document.createElement('canvas');canvas.width=canvas.height=40;
  const ctx=canvas.getContext('2d');ctx.drawImage(im,0,0,40,40);
  const data=ctx.getImageData(0,0,40,40).data,light=[];
  for(let i=0;i<data.length;i+=4)light.push((data[i]*.299+data[i+1]*.587+data[i+2]*.114));
  const mean=light.reduce((a,b)=>a+b,0)/light.length;
  if(light.reduce((sum,v)=>sum+(v-mean)**2,0)/light.length<18)throw new Error('blank');
  return light;
 }
 try{
  const [a,b]=await Promise.all([pixels(reference),pixels(citizen)]);
  const diff=Math.round(100*a.reduce((s,v,i)=>s+Math.abs(v-b[i]),0)/a.length/255);
  const areas=[];
  for(let row=0;row<8;row++)for(let column=0;column<8;column++){
   let total=0;
   for(let y=0;y<5;y++)for(let x=0;x<5;x++){
    const index=(row*5+y)*40+column*5+x;total+=b[index]-a[index];
   }
   areas.push(total/25);
  }
  await window.loadBundle();
  const pair=[await Vision.detect(reference),await Vision.detect(citizen)];
  node.textContent=t('YOLOv8 · Vendor → citizen\n','YOLOv8 · ஒப்பந்ததாரர் → பொதுமக்கள்\n')+
    (pair.flat().length?Vision.summary(pair):t('No supported objects detected.','அடையாளம் காணக்கூடிய பொருட்கள் இல்லை.'))+
    t('\nAverage brightness difference across the frame · ','\nபட ஒளிர்வின் சராசரி வேறுபாடு · ')+diff+'%'+
    t('\nAngle and lighting affect these results. Only an inspector can confirm a defect.','\nகோணம் மற்றும் ஒளி முடிவை மாற்றலாம். ஆய்வாளர் மட்டுமே குறையை உறுதி செய்ய முடியும்.');
  const prompt=document.createElement('p');
  prompt.textContent=diff<=2?t('Almost identical views. Check whether this is a fresh site photo.','இரு படங்களும் மிக ஒத்துள்ளன. புதிய தளப் புகைப்படமா எனச் சரிபார்க்கவும்.'):
   t('Orange areas appear darker in the citizen photo. Check shadows and possible surface changes.','ஆரஞ்சு பகுதிகள் பொதுமக்கள் படத்தில் இருண்டுள்ளன. நிழலையும் மேற்பரப்பு மாற்றங்களையும் சரிபார்க்கவும்.');
  const grid=document.createElement('div');
  grid.setAttribute('role','img');
  grid.setAttribute('aria-label',areas.filter(v=>v < -55).length+t(' of 64 areas darker',' / 64 பகுதிகள் இருண்டுள்ளன'));
  grid.style.cssText='display:grid;grid-template-columns:repeat(8,1fr);gap:2px;width:100%;max-width:220px;margin-top:10px';
  for(const v of areas){
   const square=document.createElement('span');square.style.cssText='aspect-ratio:1.45;border-radius:2px;background:'+(v < -55?'#e88230':'#c5d8eb');
   grid.append(square);
  }
  node.append(prompt,grid);
  return {change:diff,dark:areas.filter(v=>v < -55).length,objects:Vision.summary(pair).slice(0,400)};
 }catch(e){node.textContent=e.message==='blank'?t('Too little detail for comparison. Try a clearer photo.','தெளிவான படத்தைப் பயன்படுத்தவும்.'):t('AI unavailable on this device. The inspector can still review both photos.','AI கிடைக்கவில்லை. ஆய்வாளர் படங்களை ஆய்வு செய்யலாம்.');}
}
