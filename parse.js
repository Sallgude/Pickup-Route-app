// Reads the route sheet without AI.
// parseRoutePages(pages): pages = [[{s,x,y,w,h}]] from pdf.js text items (y grows upward).
// parseRouteCSV(text): one row per child.
(function(root){
const DAYS=['mon','tue','wed','thu','fri'];
const med=a=>{if(!a.length)return 0;const b=[...a].sort((x,y)=>x-y);return b[b.length>>1]};
const TIME=/^\d{1,2}:\d{2}$/;

function toLines(items,tol){
  const s=[...items].sort((a,b)=>b.y-a.y||a.x-b.x),out=[];
  for(const it of s){const l=out[out.length-1];if(l&&Math.abs(l.y-it.y)<=tol)l.items.push(it);else out.push({y:it.y,items:[it]})}
  out.forEach(l=>{l.items.sort((a,b)=>a.x-b.x);l.text=l.items.map(i=>i.s).join(' ')});
  return out;
}
// split an item holding several words into words with estimated positions
function explode(it){
  const parts=it.s.split(/(\s+)/);if(parts.length<2)return [it];
  const n=it.s.length||1,out=[];let pos=0;
  for(const p of parts){if(p.trim()){const x=it.x+it.w*pos/n,w=it.w*p.length/n;out.push({s:p,x,y:it.y,w,h:it.h,cx:x+w/2})}pos+=p.length}
  return out;
}
// join the pieces of one cell: sub-columns left to right, wrapped lines top to bottom
function cellText(toks,tol){
  if(!toks.length)return '';
  const cl=[];
  for(const t of [...toks].sort((a,b)=>a.cx-b.cx)){
    const c=cl.find(c=>Math.abs(c.cx-t.cx)<tol||(t.x<c.x1&&t.x+t.w>c.x0&&Math.abs(c.y-t.y)>1));
    if(c){c.t.push(t);c.x0=Math.min(c.x0,t.x);c.x1=Math.max(c.x1,t.x+t.w)}else cl.push({cx:t.cx,x0:t.x,x1:t.x+t.w,y:t.y,t:[t]});
  }
  return cl.map(c=>{
    const ls=toLines(c.t,1.5);
    return ls.reduce((acc,l)=>!acc?l.text:(/^[a-z]/.test(l.text)&&/[a-z]$/i.test(acc)?acc+l.text:acc+' '+l.text),'');
  }).join(' ').replace(/\s+/g,' ').replace(/(^|\s)(n\/a|-{2,})(?=\s|$)/gi,' ').trim();
}

function parsePage(raw,out){
  const items=raw.filter(i=>i.s&&i.s.trim()).map(i=>({s:i.s.trim(),x:i.x,y:i.y,w:i.w||0,h:i.h||8,cx:i.x+(i.w||0)/2}));
  if(!items.length)return;
  const tol=Math.max(1.5,med(items.map(i=>i.h))*0.3);
  if(!out.listDate){const d=items.find(i=>/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(i.s));if(d)out.listDate=d.s}
  const words=items.flatMap(explode);
  const L=toLines(words,tol);
  // find day-name rows
  const heads=[];
  L.forEach((ln,i)=>{
    const d={};
    ln.items.forEach(it=>{const k=it.s.toLowerCase().replace(/[^a-z]/g,'').slice(0,3);if(DAYS.includes(k)&&!(k in d)&&/^[a-z]{3,9}\.?$/i.test(it.s))d[k]=it.cx});
    if(Object.keys(d).length>=4)heads.push({i,y:ln.y,d});
  });
  heads.forEach((h,hi)=>{
    const dx=DAYS.map(k=>h.d[k]).filter(v=>v!=null),colw=med(dx.slice(1).map((v,i)=>v-dx[i]))||30;
    DAYS.forEach((k,j)=>{if(h.d[k]==null)h.d[k]=(h.d[DAYS[j-1]]??h.d[DAYS[j+1]]-colw)+(h.d[DAYS[j-1]]!=null?colw:0)});
    // header row with "Name"
    let hdr=null;
    for(let j=h.i+1;j<Math.min(L.length,h.i+4);j++)if(L[j].items.some(t=>/^name$/i.test(t.s))){hdr=j;break}
    if(hdr==null)return;
    const H=L[hdr],find=re=>H.items.find(t=>re.test(t.s));
    // release times (on the header row or between)
    const times={};
    for(let j=h.i;j<=hdr;j++)L[j].items.filter(t=>TIME.test(t.s)).forEach(t=>{
      let best=null,bd=1e9;DAYS.forEach(k=>{const dd=Math.abs(h.d[k]-t.cx);if(dd<bd){bd=dd;best=k}});
      if(bd<colw*0.8&&!times[best]&&!/^0?0:00$/.test(t.s))times[best]=t.s;
    });
    // school name and phone: the nearest text row above the days row
    let name='',phone='',address='';
    const prevEnd=hi>0?heads[hi-1].y:Infinity;
    for(let j=h.i-1;j>=0&&j>=h.i-3;j--){
      const ln=L[j];if(ln.y>=prevEnd)break;
      if(/projected/i.test(ln.text)||/primary list/i.test(ln.text))break;
      const ph=ln.text.match(/\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4}/);
      const nm=ln.items.filter(t=>t.x+t.w<h.d.mon-colw*0.5).map(t=>t.s).join(' ').trim();
      if(nm&&!/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(nm)){name=nm;phone=ph?ph[0].trim():'';address=ln.items.filter(t=>t.x>h.d.fri+colw*0.5).map(t=>t.s).join(' ').replace(/\s+/g,' ').trim();break}
    }
    if(!name)name='School '+(out.schools.length+1);
    // columns
    const nameT=find(/^name$/i),tg=H.items.filter(t=>/^(teacher|gate|\/)$/i.test(t.s));
    const C=[['name',nameT.cx],['sex',find(/^s$/i)?.cx],['grade',find(/^g$/i)?.cx],['teacher',tg.length?(Math.min(...tg.map(t=>t.x))+Math.max(...tg.map(t=>t.x+t.w)))/2:null],['room',find(/^rm$/i)?.cx],['booster',find(/^b$/i)?.cx]]
      .filter(c=>c[1]!=null).concat(DAYS.map(k=>[k,h.d[k]]));
    const parentStart=h.d.fri+colw/2;
    // narrow columns get a box as wide as the spacing to their nearest neighbour; name and teacher fill the gaps
    const boxes=C.map(([k,x],i)=>{
      if(k==='name'||k==='teacher')return null;
      const w=Math.min(i>0?x-C[i-1][1]:1e9,i<C.length-1?C[i+1][1]-x:1e9);
      return [k,x-w/2,x+w/2];
    }).filter(Boolean);
    const firstBox=Math.min(...boxes.map(b=>b[1]));
    const gBox=boxes.find(b=>b[0]==='grade'),rBox=boxes.find(b=>b[0]==='room')||boxes.find(b=>b[0]==='booster');
    const colOf=t=>{
      if(t.cx>parentStart)return 'parent';
      if(t.cx<firstBox-0.5)return 'name';
      for(const [k,a,b] of boxes)if(t.cx>=a-0.5&&t.cx<=b+0.5)return k;
      if(C.some(c=>c[0]==='teacher')&&(!gBox||t.cx>gBox[2])&&(!rBox||t.cx<rBox[1]))return 'teacher';
      let b=null,bd=1e9;for(const [k,x] of C){const d=Math.abs(x-t.cx);if(d<bd){bd=d;b=k}}return b;
    };
    // body ends at "Projected" or at the next block
    let endY=-Infinity;
    for(let j=hdr+1;j<L.length;j++){if(/^projected/i.test(L[j].text.trim())||(heads[hi+1]&&j>=heads[hi+1].i-1)){endY=L[j].y;break}}
    if(heads[hi+1]&&endY===-Infinity)endY=heads[hi+1].y;
    const body=words.filter(t=>t.y<H.y-tol&&t.y>endY+tol).map(t=>({...t,col:colOf(t)}));
    // rows anchored on the name column
    const nameItems=body.filter(t=>t.col==='name'&&/[a-z]/i.test(t.s));
    const anchors=toLines(nameItems,tol).map(l=>l.y);
    const gap=med(anchors.slice(1).map((v,i)=>anchors[i]-v))||(med(items.map(i=>i.h))*1.6);
    const rows=anchors.map(y=>({y,t:[]}));
    for(const t of body){
      let b=null,bd=1e9;for(const r of rows){const d=Math.abs(r.y-t.y);if(d<bd){bd=d;b=r}}
      if(b&&bd<gap*0.6)b.t.push(t);
    }
    const note=L[h.i].items.filter(t=>t.x+t.w<h.d.mon-colw*0.5).map(t=>t.s).join(' ').trim();
    const school={name,phone,address,note,times,kids:[]};
    for(const r of rows){
      const by=k=>r.t.filter(t=>t.col===k);
      const nm=cellText(by('name'),colw*0.6);if(!nm)continue;
      const ci=nm.indexOf(',');
      const kid={last:ci>=0?nm.slice(0,ci).trim():nm,first:ci>=0?nm.slice(ci+1).trim().replace(/\s+[MF]$/,''):'',
        grade:cellText(by('grade'),8),teacher:cellText(by('teacher'),colw*0.6),room:cellText(by('room'),8),
        booster:cellText(by('booster'),8),parent:cellText(by('parent'),colw*0.6),
        days:DAYS.filter(k=>by(k).some(t=>/^(1|x|y|✓|✔)$/i.test(t.s)))};
      school.kids.push(kid);
    }
    out.schools.push(school);
  });
}
function mergeSchools(schools){
  const m=[];
  for(const s of schools){
    const n=s.name.toLowerCase().replace(/[^a-z0-9]/g,'');
    const t=m.find(x=>x.name.toLowerCase().replace(/[^a-z0-9]/g,'')===n);
    if(!t){m.push(s);continue}
    if(!t.phone)t.phone=s.phone;if(!t.note)t.note=s.note;if(!t.address)t.address=s.address;DAYS.forEach(d=>{if(!t.times[d]&&s.times[d])t.times[d]=s.times[d]});
    s.kids.forEach(k=>{if(!t.kids.some(x=>x.last===k.last&&x.first===k.first))t.kids.push(k)});
  }
  return m;
}
// "Chandler Expansion?" and similar overflow blocks belong to their main school
const EXT=/[\s\-–(]*(expansion|extension|ext\.?|overflow|cont(inued|\.)?|part\s*\d+|\(?\d+\)?)[\s?)]*$/i;
function combineExtensions(schools){
  const key=n=>n.toLowerCase().replace(/[^a-z0-9]/g,'');
  const out=[];
  for(const s of schools){
    const base=s.name.replace(EXT,'').trim();
    const isExt=base&&base!==s.name.trim();
    const main=isExt&&(out.find(x=>key(x.name)===key(base))||out.find(x=>key(x.name).startsWith(key(base)))||schools.find(x=>x!==s&&!EXT.test(x.name)&&key(x.name).startsWith(key(base))));
    if(!main){out.push(s);continue}
    if(!out.includes(main))out.push(main);
    if(!main.phone)main.phone=s.phone;if(!main.note)main.note=s.note;if(!main.address)main.address=s.address;
    DAYS.forEach(d=>{if(!main.times[d]&&s.times?.[d])main.times[d]=s.times[d]});
    s.kids.forEach(k=>{if(!main.kids.some(x=>x.last===k.last&&x.first===k.first))main.kids.push(k)});
  }
  return out.filter((s,i)=>out.indexOf(s)===i);
}
function parseRoutePages(pages){
  const out={listDate:'',schools:[]};
  pages.forEach(p=>parsePage(p,out));
  out.schools=combineExtensions(mergeSchools(out.schools));
  return out;
}

// ---------- CSV ----------
function csvRows(text){
  const rows=[];let row=[],f='',q=false;
  text=text.replace(/^\uFEFF/,'');
  const sep=(text.split('\n')[0].match(/\t/g)||[]).length>(text.split('\n')[0].match(/,/g)||[]).length?'\t':',';
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
    else if(c==='"')q=true;
    else if(c===sep){row.push(f);f=''}
    else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(f);rows.push(row);row=[];f=''}
    else f+=c;
  }
  if(f||row.length){row.push(f);rows.push(row)}
  return rows.filter(r=>r.some(c=>c.trim()));
}
function parseRouteCSV(text){
  const rows=csvRows(text);if(rows.length<2)return {listDate:'',schools:[]};
  const h=rows[0].map(c=>c.toLowerCase().trim());
  const col=(...res)=>h.findIndex(c=>res.some(r=>r.test(c)));
  const ix={school:col(/^school/),phone:col(/^(school\s*)?phone/),address:col(/address/),note:col(/note/),name:col(/^(child|student|kid)?\s*name$/),last:col(/^last/),first:col(/^first/),
    grade:col(/^(g|gr|grade)$/),teacher:col(/teacher|gate/),room:col(/^(rm|room)/),booster:col(/^(b|booster)/),parent:col(/parent|guardian|contact/)};
  const dayCol={},timeCol={};
  DAYS.forEach(d=>{
    dayCol[d]=h.findIndex(c=>c.startsWith(d)&&!/time|release/.test(c));
    timeCol[d]=h.findIndex(c=>c.startsWith(d)&&/time|release/.test(c));
  });
  const g=(r,i)=>i>=0?String(r[i]??'').trim():'';
  const schools=[];
  for(const r of rows.slice(1)){
    const sn=g(r,ix.school)||'School';
    let s=schools.find(x=>x.name===sn);
    if(!s){s={name:sn,phone:'',address:'',note:'',times:{},kids:[]};schools.push(s)}
    if(!s.phone)s.phone=g(r,ix.phone);if(!s.address)s.address=g(r,ix.address);if(!s.note)s.note=g(r,ix.note);
    DAYS.forEach(d=>{const t=g(r,timeCol[d]);if(t&&!s.times[d])s.times[d]=t});
    let last=g(r,ix.last),first=g(r,ix.first);
    if(!last&&!first){const n=g(r,ix.name);if(!n)continue;const ci=n.indexOf(',');if(ci>=0){last=n.slice(0,ci).trim();first=n.slice(ci+1).trim()}else{const p=n.split(/\s+/);first=p.shift();last=p.join(' ')}}
    s.kids.push({last,first,grade:g(r,ix.grade),teacher:g(r,ix.teacher),room:g(r,ix.room),booster:g(r,ix.booster),parent:g(r,ix.parent),
      days:DAYS.filter(d=>/^(1|x|y|yes|true|✓|✔)$/i.test(g(r,dayCol[d])))});
  }
  return {listDate:'',schools:combineExtensions(schools)};
}
function routeToCSV(route){
  const q=v=>{v=String(v??'');return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  const head=['School','Phone','Address','Note','Mon Time','Tue Time','Wed Time','Thu Time','Fri Time','Last','First','Grade','Teacher','Room','Booster','Mon','Tue','Wed','Thu','Fri','Parent'];
  const lines=[head.join(',')];
  for(const s of route.schools)for(const k of s.kids)
    lines.push([s.name,s.phone,s.address||'',s.note||'',...DAYS.map(d=>s.times?.[d]||''),k.last,k.first,k.grade,k.teacher,k.room,k.booster,...DAYS.map(d=>(k.days||[]).includes(d)?'1':''),k.parent].map(q).join(','));
  return lines.join('\n');
}
const api={parseRoutePages,parseRouteCSV,routeToCSV,combineExtensions};
if(typeof module!=='undefined')module.exports=api;else Object.assign(root,api);
})(typeof window!=='undefined'?window:globalThis);
