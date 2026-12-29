const KEY='mealapp.v1', $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const fresh=()=>({...structuredClone(SEED),plan:[],checked:{},manual:[],day:{},people:[{name:'F',share:55},{name:'R',share:45}]});
let db, view='meals', q='', cat='';
try{db=JSON.parse(localStorage.getItem(KEY))}catch(e){}
db=db||fresh();
// older saves kept a count per meal; spread those over days
function upgrade(d){if(!Array.isArray(d.plan)){d.plan=[];let n=0;for(const[id,c]of Object.entries(d.week||{}))for(let k=0;k<c;k++)d.plan.push({id,day:n++%7+1})}delete d.week;d.meals.forEach(m=>{if(m.cat==='Lunch & dinner')m.cat='Lunch';if(m.pieces===undefined){const o=SEED.meals.find(x=>x.id===m.id);if(o?.pieces)m.pieces=o.pieces}});return d}
const CATS=['Breakfast','Lunch','Dessert'];
const allCats=()=>[...new Set([...CATS,...db.meals.map(m=>m.cat)])];
upgrade(db);
// When a newer data.js has been published, take its recipes. Things added on this device are kept.
const LISTS=['meals','ingredients','extras'];
const idsOf=d=>Object.fromEntries(LISTS.map(k=>[k,d[k].map(x=>x.id)]));
function takePublished(d){
  if(!((SEED.version||0)>(d.version||0)))return false;
  for(const k of LISTS){const now=new Set(SEED[k].map(x=>x.id)),before=new Set(d.seen?.[k]||d[k].map(x=>x.id).filter(id=>/^[mix]\d{1,3}$/.test(id)));
    d[k]=[...structuredClone(SEED[k]),...d[k].filter(x=>!now.has(x.id)&&!before.has(x.id))]}
  d.version=SEED.version;d.seen=idsOf(SEED);return true}
if(takePublished(db))save();
db.seen=db.seen||idsOf(SEED);
const planned=()=>db.plan.map((p,n)=>({n,day:p.day,m:db.meals.find(x=>x.id===p.id)})).filter(x=>x.m).sort((a,b)=>a.day-b.day);
const dayPick=(attr,label,sel)=>`<select ${attr} aria-label="${label}">${sel?'':`<option value="">${label}</option>`}${[1,2,3,4,5,6,7].map(d=>`<option value="${d}" ${d===sel?'selected':''}>Day ${d}</option>`).join('')}</select>`;
function save(){try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){alert('Could not save on this device. Download a backup from Settings.')}}
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const ing=id=>db.ingredients.find(i=>i.id===id);
const r0=n=>Math.round(n), r1=n=>Math.round(n*10)/10;
const byName=(a,b)=>a.name.localeCompare(b.name);
function nutr(m){let k=0,p=0;for(const[id,g]of Object.entries(m.items)){const i=ing(id);if(i){k+=g*i.kcal/100;p+=g*i.prot/100}}return{k:k/m.portions,p:p/m.portions}}
// what each person eats: one piece if the recipe is cut into pieces, otherwise their share of the meal
function eats(m){const n=nutr(m);return db.people.map(x=>{const f=m.pieces>0?m.portions/m.pieces:x.share/100;return{name:x.name,k:n.k*f,p:n.p*f}})}
const total=meals=>db.people.map((x,n)=>meals.reduce((a,m)=>{const e=eats(m)[n];return{name:x.name,k:a.k+e.k,p:a.p+e.p}},{name:x.name,k:0,p:0}));
const split=l=>l.map(e=>`${esc(e.name)}: ${r0(e.k)} kcal, ${r0(e.p)} g protein`).join('<br>');
function shopping(){const t={};for(const{m}of planned())for(const[id,g]of Object.entries(m.items)){const i=ing(id);if(i)t[id]=(t[id]||0)+g/i.per}
  return db.ingredients.filter(i=>t[i.id]).map(i=>({id:i.id,name:i.name,unit:i.unit,qty:/^(buc|pack)$/i.test(i.unit)?Math.ceil(t[i.id]-1e-6):r0(t[i.id])}))}

let lastDay=0,showWeek=false;
// running totals while choosing: the bar shows the last day picked, a tap shows every day
function preview(){
  const l=planned(),days=[...new Set(l.map(x=>x.day))];
  if(!l.length)return '<div class="mut card">Choose a day for a meal to see the week here.</div>';
  const d=days.includes(lastDay)?lastDay:days[0],of=n=>l.filter(e=>e.day===n).map(e=>e.m);
  const line=ms=>total(ms).map(e=>`<span><b>${esc(e.name)}</b> ${r0(e.k)} kcal · ${r0(e.p)} g</span>`).join('');
  return `<details class="card" ${showWeek?'open':''}><summary><b>Day ${d}</b><span class="nut">${line(of(d))}</span><span class="mut">${showWeek?'Hide week':'Show week'}</span></summary><div class="days">${days.map(n=>`<div class="pday"><div><b>Day ${n}</b><div class="mut">${of(n).map(m=>esc(m.name)).join(', ')}</div></div><div class="nut">${line(of(n))}</div></div>`).join('')}</div></details>`;
}
const drawPreview=()=>{const p=$('#preview');if(p){p.innerHTML=preview();const d=p.querySelector('details');if(d)d.ontoggle=()=>{showWeek=d.open;d.querySelector('summary .mut').textContent=d.open?'Hide week':'Show week'}}};
const views={
meals(){
  const cats=allCats();
  return `<h1>Meals</h1><div class="bar"><input id="q" type="search" placeholder="Search meal or ingredient" value="${esc(q)}"><select id="cat"><option value="">All categories</option>${cats.map(c=>`<option ${c===cat?'selected':''}>${esc(c)}</option>`).join('')}</select><button data-a="editMeal">New recipe</button><button class="pri" data-a="sendPhotos">Photos</button><button class="pri" data-a="sendList">Ing. list</button><button data-a="resetWeek">Reset</button></div><div id="preview"></div><div class="card" id="list">${mealCards()}</div>`},
week(){
  const l=planned(),days=[...new Set(l.map(x=>x.day))];
  if(!l.length)return `<h1>This week</h1><p>No meals yet. Choose a day for a meal in the Meals tab.</p>`;
  return `<h1>This week</h1><div class="bar"><button class="pri" data-a="shareBoth">Send both tables</button><button data-a="shareDays">Daily totals image</button><button data-a="shareGrid">Ingredients image</button></div>`+days.map(d=>{const x=l.filter(e=>e.day===d),t=total(x.map(e=>e.m));
    return `<h2>Day ${d}</h2><div class="card">${x.map(({m,n})=>`<div class="row"><div class="grow"><b>${esc(m.name)}</b></div><div style="width:110px;flex:none">${dayPick(`data-move="${n}"`,'Day',d)}</div><button data-a="unplan" data-id="${n}" aria-label="Remove">×</button></div>`).join('')}<div class="mut" style="margin-top:8px">${split(t)}</div></div>`}).join('')+`<p><button data-a="clearWeek">Start a new week</button></p>`},
shop(){
  const list=[...shopping(),...db.manual.map(x=>({id:x.id,name:x.name,unit:'',qty:'',man:1}))];
  return `<h1>Shopping list</h1><div class="bar"><input id="man" placeholder="Add something else"><button data-a="addMan">Add</button><button class="pri" data-a="shareList">Share list</button><button data-a="copy">Copy list</button></div>`+(list.length?`<div class="card">${list.map(x=>`<div class="row ${db.checked[x.id]?'done':''}"><input type="checkbox" data-c="${x.id}" ${db.checked[x.id]?'checked':''} aria-label="${esc(x.name)}"><div class="grow">${esc(x.name)}</div><span>${x.qty} ${esc(x.unit)}</span>${x.man?`<button data-a="delMan" data-id="${x.id}" aria-label="Remove">×</button>`:''}</div>`).join('')}</div>`:`<p>Pick meals and the list fills itself.</p>`)},
extras(){
  let k=0,p=0;for(const x of db.extras){const g=db.day[x.id]||0;k+=g*x.kcal/x.base;p+=g*x.prot/x.base}
  return `<h1>Daily extras</h1><p id="daytot"><b>${r0(k)} kcal, ${r1(p)} g protein</b></p><div class="bar"><button data-a="clearDay">Reset amounts</button><button data-a="editExtra">New extra</button></div><div class="card">${[...db.extras].sort(byName).map(x=>`<div class="row"><div class="grow">${esc(x.name)}<div class="mut">${x.kcal} kcal per ${x.base} g</div></div><input type="number" min="0" inputmode="decimal" placeholder="g" data-day="${x.id}" value="${db.day[x.id]||''}" aria-label="grams of ${esc(x.name)}"><button data-a="editExtra" data-id="${x.id}">Edit</button></div>`).join('')}</div>`},
ings(){
  return `<h1>Ingredients</h1><div class="bar"><input id="q" type="search" placeholder="Search" value="${esc(q)}"><button class="pri" data-a="editIng">New ingredient</button><button data-a="scan">Scan a label</button></div><div class="card" id="list">${ingRows()}</div>`},
settings(){
  return `<h1>Settings</h1><h2>Calorie split</h2><div class="card">${db.people.map((p,n)=>`<div class="bar"><input data-pn="${n}" value="${esc(p.name)}" aria-label="Name"><input type="number" data-ps="${n}" value="${p.share}" aria-label="Share in percent"></div>`).join('')}<div class="mut">Percent of each meal that each person eats.</div></div>
  <h2>Phone and laptop</h2><p>Data stays on each device. To move it, download a backup here and load it on the other device. Loading replaces what is on that device.</p><div class="bar"><button class="pri" data-a="export">Download backup</button><label class="btn" style="margin:0">Load backup<input type="file" id="imp" accept=".json,application/json" hidden></label></div>
  <h2>Share your changes with everyone</h2><p>This makes a new <b>data.js</b> with your recipes, ingredients and extras. Upload it to GitHub to replace the old one. Your week, daily amounts and calorie split are not included.</p><button class="pri" data-a="publish">Publish my recipes</button>
  <h2>Start over</h2><button data-a="reset">Restore the original recipes</button>`}
};
function mealCards(){const s=q.toLowerCase();
  const l=db.meals.filter(m=>(!cat||m.cat===cat)&&(!s||m.name.toLowerCase().includes(s)||Object.keys(m.items).some(id=>ing(id)?.name.toLowerCase().includes(s))));
  return l.map(m=>{const days=db.plan.filter(p=>p.id===m.id).map(p=>p.day).sort();
    return `<div class="meal"><div class="pick"><select data-set="${m.id}" aria-label="Day for ${esc(m.name)}">${days.length>1?`<option value="" selected hidden>Day ${days.join(', ')}</option>`:''}<option value="0" ${days.length?'':'selected'}>…</option>${[1,2,3,4,5,6,7].map(d=>`<option value="${d}" ${days.length===1&&days[0]===d?'selected':''}>Day ${d}</option>`).join('')}</select></div><button class="name" data-a="showMeal" data-id="${m.id}"><b>${esc(m.name)}</b><span class="mut">${esc(m.cat)}${m.pieces>0?` · ${m.pieces} pieces, values per piece`:m.portions>1?` · makes ${m.portions} meals`:''}</span></button><div class="nut">${eats(m).map(e=>`<span><b>${esc(e.name)}</b> ${r0(e.k)} kcal · ${r0(e.p)} g protein</span>`).join('')}</div></div>`}).join('')||'<p>Nothing found.</p>'}
function ingRows(){const s=q.toLowerCase();return db.ingredients.filter(i=>i.name.toLowerCase().includes(s)).sort(byName).map(i=>`<div class="row"><div class="grow">${esc(i.name)}<div class="mut">${i.kcal} kcal · ${r1(i.prot)} g protein per 100 g/ml${i.per!==1?` · 1 ${esc(i.unit)} = ${i.per} g`:''}</div></div><button data-a="editIng" data-id="${i.id}">Edit</button></div>`).join('')||'<p>Nothing found.</p>'}

const tabs=[['meals','Meals'],['week','Week'],['shop','Shop'],['extras','Extras'],['ings','Ingredients'],['settings','Settings']];
function render(){$('#nav').innerHTML=tabs.map(([v,n])=>`<button class="${v===view?'on':''}" data-v="${v}">${n}</button>`).join('');$('#main').innerHTML=views[view]();drawPreview()}
const dlg=$('#dlg');
function open(html){dlg.innerHTML=html;if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
const close=()=>{dlg.close();render()};
const foot=(del)=>`<div class="bar" style="margin-top:14px"><button class="pri" type="submit">Save</button><button type="button" data-a="close">Cancel</button>${del?`<button type="button" data-a="${del}">Delete</button>`:''}</div>`;
const F=(label,name,val,type='text',extra='')=>`<label>${label}<input name="${name}" type="${type}" ${type==='number'?'step="any" min="0" inputmode="decimal"':''} value="${esc(val)}" ${extra}></label>`;
function form(html,onSave){open(`<form>${html}</form>`);dlg.querySelector('form').onsubmit=e=>{e.preventDefault();if(onSave(new FormData(e.target))!==false){save();close()}}}

let editing;
function itemRow(id,qty){const i=ing(id);return `<div class="row" data-ing="${id}"><div class="grow">${esc(i.name)}</div><input type="number" step="any" min="0" value="${qty}" aria-label="Amount"><span>${esc(i.unit)}</span><button type="button" data-a="rmRow" aria-label="Remove">×</button></div>`}

const actions={
close,
unplan(n){db.plan.splice(+n,1);db.checked={};save();render()},
shareList(){share({title:'Cumparaturi',text:listText()})},
shareDays(){share({files:[daysImage()]})},
shareGrid(){share({files:[gridImage()]})},
shareBoth(){share({files:[daysImage(),gridImage()]})},
resetWeek(){if(db.plan.length&&confirm('Clear the day for every meal?')){db.plan=[];db.checked={};lastDay=0;save();render()}},
sendPhotos(){if(!planned().length)return alert('Choose a day for at least one meal first.');share({files:[daysImage(),gridImage()]})},
sendList(){if(!planned().length&&!db.manual.length)return alert('Choose a day for at least one meal first.');share({title:'Cumparaturi',text:listText()})},
clearWeek(){if(confirm('Clear the selected meals and the shopping list?')){db.plan=[];db.checked={};db.manual=[];save();render()}},
addMan(){const v=$('#man').value.trim();if(v){db.manual.push({id:uid('c'),name:v});save();render()}},
delMan(id){db.manual=db.manual.filter(x=>x.id!==id);save();render()},
copy(){const t=listText();navigator.clipboard.writeText(t).then(()=>alert('Copied.'),()=>prompt('Copy the list:',t))},
showMeal(id){const m=db.meals.find(x=>x.id===id);open(`<h1>${esc(m.name)}</h1>${m.pieces>0?`<p class="mut">One piece of ${m.pieces}. The amounts below are for the whole recipe.</p>`:''}<p>${split(eats(m))}</p><div class="card">${Object.entries(m.items).filter(([i])=>ing(i)).map(([i,g])=>`<div class="row"><div class="grow">${esc(ing(i).name)}</div><span>${r1(g/ing(i).per)} ${esc(ing(i).unit)}</span></div>`).join('')}</div>${m.notes?`<h2>Method</h2><p style="white-space:pre-wrap">${esc(m.notes)}</p>`:''}<div class="bar" style="margin-top:14px"><button class="pri" data-a="editMeal" data-id="${m.id}">Edit recipe</button><button data-a="close">Close</button></div>`)},
editMeal(id){const m=db.meals.find(x=>x.id===id)||{id:uid('m'),name:'',cat:'Lunch',portions:1,items:{},notes:''};editing=m.id;
  form(`<h1>${id?'Edit recipe':'New recipe'}</h1>${F('Name','name',m.name,'text','required')}<label>Category<select name="cat">${allCats().map(c=>`<option ${c===m.cat?'selected':''}>${esc(c)}</option>`).join('')}</select></label>${F('Number of meals it makes','portions',m.portions,'number','min="1"')}${F('Cut into pieces (desserts; 0 if not)','pieces',m.pieces||0,'number')}<h2>Ingredients</h2><div id="rows">${Object.entries(m.items).filter(([i])=>ing(i)).map(([i,g])=>itemRow(i,+(g/ing(i).per).toFixed(2))).join('')}</div><div class="bar" style="margin-top:8px"><select id="pick" aria-label="Add ingredient"><option value="">Add an ingredient…</option>${[...db.ingredients].sort(byName).map(i=>`<option value="${i.id}">${esc(i.name)}</option>`).join('')}</select></div><label>Method<textarea name="notes">${esc(m.notes)}</textarea></label>${foot(id&&'delMeal')}`,d=>{
    const items={};dlg.querySelectorAll('[data-ing]').forEach(r=>{const n=+r.querySelector('input').value;if(n>0)items[r.dataset.ing]=n*ing(r.dataset.ing).per});
    Object.assign(m,{name:d.get('name').trim(),cat:d.get('cat').trim()||'Other',portions:+d.get('portions')||1,pieces:+d.get('pieces')||0,items,notes:d.get('notes')});if(!id)db.meals.push(m)})},
rmRow(_,el){el.closest('.row').remove()},
delMeal(){if(confirm('Delete this recipe?')){db.meals=db.meals.filter(m=>m.id!==editing);db.plan=db.plan.filter(p=>p.id!==editing);save();close()}},
editIng(id,el,pre){const i=ing(id)||{id:uid('i'),name:'',unit:'gr',per:1,kcal:'',prot:'',...pre};editing=i.id;
  form(`<h1>${id?'Edit ingredient':'New ingredient'}</h1>${pre?'<p><b>Check these values against the pack before saving.</b></p>':''}${F('Name','name',i.name,'text','required list="ref" autocomplete="off"')}<datalist id="ref">${id?'':SEED.ref.map(r=>`<option value="${esc(r[0])}">`).join('')}</datalist><label>Unit<select name="unit">${[...new Set(['gr','ml','buc','pack',i.unit])].map(u=>`<option ${u===i.unit?'selected':''}>${esc(u)}</option>`).join('')}</select></label>${F('Grams in one unit (1 for gr or ml; weight of one piece for buc)','per',i.per,'number','required')}${F('kcal per 100 g / ml','kcal',i.kcal,'number','required')}${F('Protein (g) per 100 g / ml','prot',i.prot,'number','required')}${foot(id&&'delIng')}`,d=>{
    const name=d.get('name').trim(),per=+d.get('per')||1;
    if(db.ingredients.some(x=>x.id!==i.id&&x.name.toLowerCase()===name.toLowerCase())){alert('An ingredient with this name already exists.');return false}
    Object.assign(i,{name,unit:d.get('unit'),per,kcal:+d.get('kcal'),prot:+d.get('prot')});if(!ing(i.id))db.ingredients.push(i)})},
delIng(){const used=db.meals.filter(m=>editing in m.items);if(confirm(used.length?`Used in ${used.length} recipes. Delete it and remove it from them?`:'Delete this ingredient?')){used.forEach(m=>delete m.items[editing]);db.ingredients=db.ingredients.filter(i=>i.id!==editing);save();close()}},
editExtra(id){const x=db.extras.find(e=>e.id===id)||{id:uid('x'),name:'',kcal:'',prot:0,base:100};editing=x.id;
  form(`<h1>${id?'Edit extra':'New extra'}</h1>${F('Name','name',x.name,'text','required')}${F('Per how many grams','base',x.base,'number','required')}${F('kcal','kcal',x.kcal,'number','required')}${F('Protein (g)','prot',x.prot,'number')}${foot(id&&'delExtra')}`,d=>{Object.assign(x,{name:d.get('name').trim(),base:+d.get('base')||100,kcal:+d.get('kcal'),prot:+d.get('prot')});if(!id)db.extras.push(x)})},
delExtra(){if(confirm('Delete this extra?')){db.extras=db.extras.filter(e=>e.id!==editing);delete db.day[editing];save();close()}},
clearDay(){db.day={};save();render()},
scan(){open(`<h1>Add from a label</h1><p>Photograph the nutrition table straight on, in good light. You check the values before anything is saved.</p><label>Photo<input type="file" id="photo" accept="image/*"></label><p id="status" class="mut">The first scan needs internet to download the text reader.</p><h2>Or use the barcode number</h2><div class="bar"><input id="code" inputmode="numeric" placeholder="Digits under the barcode"><button data-a="barcode">Look up</button></div><div class="mut">Data from Open Food Facts, a free public database.</div><div class="bar" style="margin-top:14px"><button data-a="close">Close</button></div>`)},
async barcode(){const c=$('#code').value.replace(/\D/g,''),s=$('#status');if(!c)return;s.textContent='Looking up…';
  try{const j=await(await fetch(`https://world.openfoodfacts.org/api/v2/product/${c}.json?fields=product_name,brands,nutriments`)).json();const p=j.product;if(!p)throw 0;
    actions.editIng(null,null,{name:p.product_name||'',kcal:p.nutriments?.['energy-kcal_100g']??'',prot:p.nutriments?.proteins_100g??''})}
  catch(e){s.textContent='Not found, or no connection. Try a photo, or enter it by hand.'}},
export(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(db)],{type:'application/json'}));a.download='meal-planner-backup-'+new Date().toISOString().slice(0,10)+'.json';a.click()},
publish(){
  if(!confirm('Make a data.js with the recipes on this device? Do this on the device with your latest changes.'))return;
  const out={version:Date.now(),ingredients:db.ingredients,meals:db.meals,extras:db.extras,ref:SEED.ref};
  download(new File(['window.SEED='+JSON.stringify(out)+';\n'],'data.js',{type:'text/javascript'}));
  db.version=out.version;db.seen=idsOf(out);save()},
reset(){if(confirm('This replaces everything on this device with the original recipes.')){db=fresh();db.seen=idsOf(SEED);save();render()}}
};

function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{s.remove();no()};document.head.append(s)})}
async function readPhoto(file){
  const s=$('#status');s.textContent='Reading the label… this can take a minute.';
  try{
    if(!window.Tesseract)await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
    const img=await createImageBitmap(file),k=Math.min(3,2400/Math.max(img.width,img.height)),c=document.createElement('canvas');
    c.width=img.width*k;c.height=img.height*k;const x=c.getContext('2d');x.filter='grayscale(1) contrast(1.3)';x.drawImage(img,0,0,c.width,c.height);
    const w=await Tesseract.createWorker(['deu','fra','eng']);const{data}=await w.recognize(c);await w.terminate();
    const v=parseLabel(data.text);
    if(!dlg.open)return;
    actions.editIng(null,null,{kcal:v.kcal??'',prot:v.prot??''});
  }catch(e){s.textContent='Could not read the photo. Check your connection, or add the ingredient by hand.'}
}
function valid(d){return d&&['ingredients','meals','extras','people','manual'].every(k=>Array.isArray(d[k]))&&[...d.ingredients,...d.meals,...d.extras,...d.manual].every(o=>/^\w+$/.test(o.id)&&typeof o.name==='string')&&d.meals.every(m=>m.items&&Object.values(m.items).every(Number.isFinite))&&d.ingredients.every(i=>[i.kcal,i.prot,i.per].every(Number.isFinite)&&i.per>0)&&d.extras.every(e=>[e.kcal,e.prot,e.base].every(Number.isFinite))&&d.meals.every(m=>Number.isFinite(m.portions)&&m.portions>0&&(m.pieces===undefined||Number.isFinite(m.pieces)))&&(d.plan===undefined||Array.isArray(d.plan)&&d.plan.every(p=>/^\w+$/.test(p.id)&&[1,2,3,4,5,6,7].includes(p.day)))&&d.people.length===2&&d.people.every(p=>Number.isFinite(p.share))&&[d.week||{},d.day||{}].every(o=>Object.values(o).every(Number.isFinite))}

document.addEventListener('click',e=>{const b=e.target.closest('[data-a],[data-v]');if(!b)return;
  if(b.dataset.v){view=b.dataset.v;q='';render();scrollTo(0,0)}else actions[b.dataset.a](b.dataset.id,b)});
document.addEventListener('input',e=>{const t=e.target;
  if(t.name==='name'&&t.getAttribute('list')==='ref'&&dlg.querySelector('#ref').children.length){const r=SEED.ref.find(x=>x[0]===t.value);if(r){const f=t.form;f.kcal.value=r[1];f.prot.value=r[2]||''}}
  if(t.id==='q'){q=t.value;$('#list').innerHTML=view==='meals'?mealCards():ingRows()}
  if(t.dataset.day){db.day[t.dataset.day]=+t.value;save();let k=0,p=0;for(const x of db.extras){const g=db.day[x.id]||0;k+=g*x.kcal/x.base;p+=g*x.prot/x.base}$('#daytot').innerHTML=`<b>${r0(k)} kcal, ${r1(p)} g protein</b>`}});
document.addEventListener('change',e=>{const t=e.target;
  if(t.dataset.set&&t.value){db.plan=db.plan.filter(p=>p.id!==t.dataset.set);if(+t.value){db.plan.push({id:t.dataset.set,day:+t.value});lastDay=+t.value}db.checked={};save();$('#list').innerHTML=mealCards();drawPreview()}
  if(t.dataset.move){db.plan[t.dataset.move].day=+t.value;save();render()}
  if(t.id==='cat'){cat=t.value;$('#list').innerHTML=mealCards()}
  if(t.id==='pick'&&t.value){if(!dlg.querySelector(`[data-ing="${t.value}"]`))$('#rows').insertAdjacentHTML('beforeend',itemRow(t.value,''));t.value=''}
  if(t.dataset.c){db.checked[t.dataset.c]=t.checked;save();render()}
  if(t.dataset.pn){db.people[t.dataset.pn].name=t.value;save()}
  if(t.dataset.ps){const n=+t.dataset.ps,v=Math.min(100,Math.max(0,+t.value));db.people[n].share=v;db.people[1-n].share=100-v;save();render()}
  if(t.id==='photo'&&t.files[0])readPhoto(t.files[0]);
  if(t.id==='imp'&&t.files[0])t.files[0].text().then(x=>{const d=JSON.parse(x);if(!valid(d))throw 0;if(confirm('Replace the data on this device with this backup?')){db=upgrade({checked:{},day:{},...d});takePublished(db);save();render()}}).catch(()=>alert('This is not a valid backup file.'));});
render();
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js');
