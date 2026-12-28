// Reads energy and protein (per 100 g / ml) from the text of a nutrition label.
function parseLabel(text){
  const t=text.replace(/(\d)\s*[,.]\s*(\d)/g,'$1.$2');
  const lines=t.split('\n');
  const out={kcal:null,prot:null};
  const k=t.match(/(\d+(?:\.\d+)?)\s*k\s*ca[l1I|]/i);
  const pair=t.match(/kj\s*\/\s*kcal\D*\d+\s*\/\s*(\d+)/i);
  if(pair) out.kcal=+pair[1];
  else if(k) out.kcal=+k[1];
  else { const j=t.match(/(\d+)\s*kj/i); if(j) out.kcal=Math.round(j[1]/4.184); }
  for(const l of lines){
    const m=l.match(/(?:eiwei(?:ss|ß|B)|prot[eéè]i?n?[aes]*|protein[ae]?)[^\d<]*<?\s*(\d+(?:\.\d)?)/i);
    if(m){out.prot=+m[1];break;}
  }
  return out;
}
if(typeof module!=='undefined') module.exports={parseLabel};
