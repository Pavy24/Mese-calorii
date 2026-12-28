// Draws the two weekly tables as images and hands them to the phone's share menu.
const listText=()=>[...shopping(),...db.manual].filter(x=>!db.checked[x.id]).map(x=>'☐ '+x.name+(x.qty?` - ${x.qty} ${x.unit}`:'')).join('\n');

function canvas(w,h){const c=document.createElement('canvas');c.width=w*2;c.height=h*2;const x=c.getContext('2d');x.scale(2,2);x.fillStyle='#fff';x.fillRect(0,0,w,h);x.textBaseline='middle';return[c,x]}
function cell(x,text,left,top,w,h,{bg,color='#111',bold,right}={}){
  if(bg){x.fillStyle=bg;x.fillRect(left,top,w,h)}
  x.fillStyle=color;x.font=(bold?'bold ':'')+'13px system-ui,sans-serif';x.textAlign=right?'right':'left';
  let t=String(text);if(x.measureText(t).width>w-10){while(t&&x.measureText(t+'…').width>w-10)t=t.slice(0,-1);t+='…'}
  x.fillText(t,right?left+w-6:left+6,top+h/2);
}
function toFile(c,name){const b=atob(c.toDataURL('image/png').split(',')[1]);return new File([Uint8Array.from(b,ch=>ch.charCodeAt(0))],name,{type:'image/png'})}

function daysImage(){
  const l=planned(),days=[...new Set(l.map(x=>x.day))],W=[70,330,70,70,70,70],H=28,width=W.reduce((a,b)=>a+b);
  const[c,x]=canvas(width,H*(1+l.length+days.length));let y=0;
  const row=(vals,o={})=>{let left=0;vals.forEach((v,n)=>{cell(x,v,left,y,W[n],H,{...o,right:n>1});left+=W[n]});y+=H};
  const[a,b]=db.people;
  row(['Alegere','Nume','cal. '+a.name,'prot. '+a.name,'cal. '+b.name,'prot. '+b.name],{bg:'#5b73a0',color:'#fff',bold:true});
  const vals=l=>l.flatMap(e=>[r0(e.k),r0(e.p)]);
  for(const d of days){const x=l.filter(e=>e.day===d);
    x.forEach((e,n)=>row([n?'':d,e.m.name,...vals(eats(e.m))],{bg:'#f2f4f9'}));
    row([d+' Total','',...vals(total(x.map(e=>e.m)))],{bg:'#d9deea',bold:true});}
  return toFile(c,'week.png');
}

function gridImage(){
  const l=planned(),rows=shopping(),NW=190,QW=80,UW=64,MW=84,H=22,HH=170,width=NW+QW+UW+MW*l.length;
  const[c,x]=canvas(width,HH+H*rows.length);
  x.fillStyle='#4472c4';x.fillRect(0,0,width,HH);
  const head={color:'#fff',bold:true};
  cell(x,'Alimente',0,HH-H,NW,H,head);cell(x,'Cantitate',NW,HH-H,QW,H,head);cell(x,'Unitate',NW+QW,HH-H,UW,H,head);
  l.forEach(({m},n)=>{ // meal names run upwards, on up to three lines
    const left=NW+QW+UW+MW*n;x.save();x.translate(left,HH);x.rotate(-Math.PI/2);x.font='bold 13px system-ui,sans-serif';
    const lines=[''];for(const word of m.name.split(' ')){const k=lines.length-1,t=(lines[k]+' '+word).trim();if(lines[k]&&x.measureText(t).width>HH-12)lines.push(word);else lines[k]=t}
    lines.slice(0,4).forEach((t,k)=>cell(x,t,0,10+k*18,HH,18,head));x.restore()});
  rows.forEach((r,n)=>{const y=HH+H*n,bg=n%2?'#fff':'#e4eaf6';
    cell(x,r.name,0,y,NW,H,{bg});cell(x,r.qty,NW,y,QW,H,{bg,right:true});cell(x,r.unit,NW+QW,y,UW,H,{bg});
    l.forEach(({m},k)=>{const g=m.items[r.id];if(g)cell(x,`${r1(g/ing(r.id).per)} ${r.unit}`,NW+QW+UW+MW*k,y,MW,H,{bg:'#ffd966',right:true})})});
  x.strokeStyle='#9bb0d8';x.lineWidth=.5;x.beginPath();
  for(let n=0;n<=l.length;n++){const v=NW+QW+UW+MW*n;x.moveTo(v,0);x.lineTo(v,HH+H*rows.length)}
  for(let n=0;n<=rows.length;n++){x.moveTo(0,HH+H*n);x.lineTo(width,HH+H*n)}
  x.stroke();
  return toFile(c,'ingredients.png');
}

function listImage(){
  const rows=[...shopping(),...db.manual].filter(x=>!db.checked[x.id]),W=360,H=24,HH=34;
  const[c,x]=canvas(W,HH+H*rows.length);
  cell(x,'Cumparaturi',0,0,W,HH,{bg:'#4472c4',color:'#fff',bold:true});
  rows.forEach((r,n)=>{const y=HH+H*n,bg=n%2?'#fff':'#e4eaf6';cell(x,'☐ '+r.name,0,y,W-90,H,{bg});cell(x,r.qty?`${r.qty} ${r.unit}`:'',W-90,y,90,H,{bg,right:true})});
  return toFile(c,'shopping.png');
}

function download(f){const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click()}
async function share(data){
  if((data.text===''))return alert('The list is empty.');
  if(navigator.share&&(!data.files||navigator.canShare?.(data))){
    try{await navigator.share(data);return}catch(e){if(e.name==='AbortError')return}}
  if(data.files){data.files.forEach(download);alert('Sharing is not available here, so the images were downloaded.')}
  else navigator.clipboard.writeText(data.text).then(()=>alert('Sharing is not available here, so the list was copied.'),()=>prompt('Copy the list:',data.text));
}
