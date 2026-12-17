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
  await window.loadBundle();
  const pair=[await Vision.detect(reference),await Vision.detect(citizen)];
  node.textContent=t('YOLOv8 · Vendor → citizen\n','YOLOv8 · ஒப்பந்ததாரர் → பொதுமக்கள்\n')+
    (pair.flat().length?Vision.summary(pair):t('No supported objects detected.','அடையாளம் காணக்கூடிய பொருட்கள் இல்லை.'))+
    t('\nAverage brightness difference across the frame · ','\nபட ஒளிர்வின் சராசரி வேறுபாடு · ')+diff+'%'+
    t('\nAngle and lighting affect these results. Only an inspector can confirm a defect.','\nகோணம் மற்றும் ஒளி முடிவை மாற்றலாம். ஆய்வாளர் மட்டுமே குறையை உறுதி செய்ய முடியும்.');
 }catch(e){node.textContent=e.message==='blank'?t('Too little detail for comparison. Try a clearer photo.','தெளிவான படத்தைப் பயன்படுத்தவும்.'):t('AI unavailable on this device. The inspector can still review both photos.','AI கிடைக்கவில்லை. ஆய்வாளர் படங்களை ஆய்வு செய்யலாம்.');}
}
