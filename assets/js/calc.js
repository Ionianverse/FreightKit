/* FreightKit calculator formulas.
   Each entry takes the form values and returns { rows, steps, table, warn }.
   rows: [label, value, 'main'?]   steps: working shown to the user   table: { title, head, rows }
   The form fields live in scripts/calculators.py; app.js reads the form and draws the result. */
(()=>{
'use strict';

/* ---------- currency and number display ---------- */
const CURRENCIES={USD:['$','en-US'],INR:['₹','en-IN'],EUR:['€','en-US'],GBP:['£','en-US'],AED:['AED ','en-US'],SAR:['SAR ','en-US'],CNY:['CN¥','en-US'],JPY:['¥','en-US'],SGD:['S$','en-US'],CAD:['CA$','en-US'],AUD:['A$','en-US'],MXN:['MX$','en-US'],OTHER:['','en-US']};
let cur=CURRENCIES.USD;
const group=(n,min,max,loc)=>n.toLocaleString(loc||'en-US',{minimumFractionDigits:min,maximumFractionDigits:max});
const clean=(n,d)=>{const r=Number(Number(n).toFixed(d));return Object.is(r,-0)?0:r;};
/* N: up to d decimals. X: always d decimals. M: money. P: percent. */
const N=(n,d=2)=>Number.isFinite(n)?group(clean(n,d),0,d):String(n);
const X=(n,d=2)=>Number.isFinite(n)?group(clean(n,d),d,d):String(n);
const M=(n,d=2)=>{if(!Number.isFinite(n))return String(n);const v=clean(n,d);return (v<0?'-':'')+cur[0]+group(Math.abs(v),d,d,cur[1]);};
const P=(n,d=1)=>X(n,d)+'%';
const o=(x,def=0)=>Number.isFinite(x)?x:def;          // optional number
const has=x=>Number.isFinite(x);
const plural=(n,word)=>N(n)+' '+word+(Math.abs(n)===1?'':'s');

/* ---------- units ---------- */
const CM={mm:0.1,cm:1,m:100,in:2.54,ft:30.48};
const KG={kg:1,g:0.001,t:1000,lb:0.45359237,oz:0.028349523125};
const LB=0.45359237, FT3=0.028316846592;
const cm=(x,u)=>x*(CM[u]||1), kg=(x,u)=>x*(KG[u]||1);
const wt=(k)=>N(k,2)+' kg ('+N(k/LB,2)+' lb)';
const fl=x=>Math.floor(x+1e-9), ce=x=>Math.ceil(x-1e-9);
const roundUp=(x,step)=>step>0?ce(x/step)*step:x;

/* "50 x 40 x 30, 10, 12" or tab/semicolon separated: one carton size per line */
function sizeLines(text,label,unit,weightUnit){
  return String(text||'').split(/\r?\n/).map((l,i)=>[l.trim(),i+1]).filter(l=>l[0]).map(([l,no])=>{
    const n=l.split(/[\s,;x×*]+/i).filter(Boolean).map(Number);
    if(n.length<4||n.length>5||n.some(x=>!Number.isFinite(x)||x<=0))throw new Error(label+', line '+no+': enter length, width, height, quantity'+(weightUnit?' and (optional) weight per carton':'')+', for example 50, 40, 30, 10'+(weightUnit?', 12':'')+'.');
    if(!Number.isInteger(n[3]))throw new Error(label+', line '+no+': the quantity must be a whole number.');
    return {l:cm(n[0],unit),w:cm(n[1],unit),h:cm(n[2],unit),q:n[3],kg:n[4]?kg(n[4],weightUnit):NaN};
  });
}

/* Best number of a×b cartons on an L×W floor: straight, rotated, or two blocks (part straight, part rotated). */
function layer(L,W,a,b){
  let best={n:fl(L/a)*fl(W/b),text:'All cartons the same way (length along length)',s:0,r:0,cut:'',i:0};best.s=best.n;
  const put=(s,r,cut,i)=>{if(s+r>best.n)best={n:s+r,s,r,cut,i,text:s&&r?'Mixed: '+s+' straight + '+r+' turned':(r?'All cartons turned 90°':'All cartons the same way (length along length)')};};
  put(0,fl(L/b)*fl(W/a),'x',0);
  const cap=20000;
  for(let i=0,m=Math.min(cap,fl(L/a));i<=m;i++)put(i*fl(W/b),fl((L-i*a)/b)*fl(W/a),'x',i);
  for(let j=0,m=Math.min(cap,fl(W/b));j<=m;j++)put(j*fl(L/a),fl((W-j*b)/a)*fl(L/b),'y',j);
  return best;
}

/* ---------- dates ---------- */
function isoDate(text,label){
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text||'').trim());
  const d=m&&new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));
  if(!d||d.getUTCFullYear()!==+m[1]||d.getUTCMonth()!==+m[2]-1||d.getUTCDate()!==+m[3])throw new Error(label+' is not a valid date. Use YYYY-MM-DD.');
  return d;
}
const DAY=86400000, DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const ymd=d=>d.toISOString().slice(0,10), longDate=d=>ymd(d)+' ('+DAYS[d.getUTCDay()]+')';
const today=()=>{const n=new Date();return new Date(Date.UTC(n.getFullYear(),n.getMonth(),n.getDate()));};
const PERIOD={day:[1,'day'],week:[7,'week'],month:[365/12,'month'],year:[365,'year']};
const perDay=(x,p)=>x/(PERIOD[p]||PERIOD.day)[0];

/* ---------- reference data ---------- */
const BOX={ // internal length, width, height (cm), typical maximum cargo weight (kg)
  '20ft':[589,235,239,28200,"20' standard"],'40ft':[1203,235,239,27600,"40' standard"],'40HC':[1203,235,269,26300,"40' high cube"],
  '45HC':[1355,235,269,26500,"45' high cube"],'40RF':[1158,229,240,29600,"40' high-cube reefer"]};
const USABLE={'20ft':28,'40ft':58,'40HC':68};
const CO2={road:[62,'Truck'],rail:[22,'Rail'],barge:[31,'Inland barge'],shortsea:[16,'Short-sea ship'],sea:[8,'Deep-sea container ship'],air:[602,'Air, long haul'],airmed:[800,'Air, medium haul'],airshort:[1580,'Air, short haul']};
const UNITS={
  Weight:{g:[0.001],kg:[1],tonne:[1000],oz:[0.028349523125],lb:[LB],'US ton (short)':[907.18474],'UK ton (long)':[1016.0469088]},
  Length:{mm:[0.001],cm:[0.01],m:[1],km:[1000],inch:[0.0254],ft:[0.3048],yard:[0.9144],mile:[1609.344],'nautical mile':[1852]},
  Area:{'cm²':[0.0001],'m²':[1],'in²':[0.00064516],'ft²':[0.09290304]},
  Volume:{'cm³':[1e-6],litre:[0.001],CBM:[1],'in³':[1.6387064e-5],'ft³':[FT3],'US gallon':[0.003785411784],'UK gallon':[0.00454609]},
  Density:{'kg/m³':[1],'lb/ft³':[LB/FT3]},
  Pressure:{kPa:[1],bar:[100],psi:[6.894757293168],'kg/m² load':[0.00980665]},
  Speed:{'km/h':[1],mph:[1.609344],knot:[1.852]},
  Temperature:{'°C':[1,0],'°F':[5/9,-32*5/9],K:[1,-273.15]}
};
const familyOf=u=>Object.keys(UNITS).find(f=>u in UNITS[f]);
const convert=(x,a,b,f)=>{const A=UNITS[f][a],B=UNITS[f][b];return (x*A[0]+(A[1]||0)-(B[1]||0))/B[0];};
const sig=x=>{if(x===0)return '0';const a=Math.abs(x);if(a>=1e15||a<1e-9)return x.toExponential(6);return N(x,a>=1000?4:a>=1?6:Math.min(12,6-Math.floor(Math.log10(a))));};

/* total days split over "days:rate" steps; the last rate continues */
function tiered(text,days,label){
  const steps=String(text||'').split(/[,;\n]+/).map(s=>s.trim()).filter(Boolean).map(s=>{
    const m=/^(\d+|rest|then|after)\s*(?:days?)?\s*[:=@]\s*(\d+(?:\.\d+)?)$/i.exec(s);
    if(!m)throw new Error(label+': write each step as days:rate, for example 5:75, 5:120, rest:200.');
    return [/\d/.test(m[1])?Number(m[1]):Infinity,Number(m[2])];
  });
  if(!steps.length)throw new Error(label+': enter at least one step, for example 5:75, rest:120.');
  let left=days,sum=0;const parts=[];
  steps.forEach(([d,r],i)=>{const n=Math.min(left,i===steps.length-1?Infinity:d);if(n>0){sum+=n*r;parts.push(n+' × '+M(r));left-=n;}});
  return {sum,text:parts.join(' + ')||'0 days'};
}

const C={};

/* ==================== Freight & cargo ==================== */
C['volumetric-weight']=v=>{
  const lines=[{l:cm(v.length,v.dimunit),w:cm(v.width,v.dimunit),h:cm(v.height,v.dimunit),q:v.qty}].concat(sizeLines(v.more,'More carton sizes',v.dimunit));
  const cc=lines.reduce((s,x)=>s+x.l*x.w*x.h*x.q,0), pcs=lines.reduce((s,x)=>s+x.q,0), cbm=cc/1e6;
  const div=v.divisor==='custom'?v.customdiv:Number(v.divisor);
  if(!(div>0))throw new Error('Enter a divisor greater than zero.');
  const vol=cc/div, act=kg(v.actual,v.wtunit)*(v.acttype==='each'?pcs:1), step=Number(v.round)||0;
  const raw=Math.max(act,vol), chg=roundUp(raw,step);
  return {rows:[['Chargeable weight',wt(chg),'main'],['Billed on',Math.abs(vol-act)<1e-9?'Both are equal':(vol>act?'Volume (cargo is light for its size)':'Actual weight (cargo is heavy for its size)')],['Volumetric weight',wt(vol)],['Actual weight',wt(act)],['Total volume',X(cbm,3)+' CBM ('+N(cbm/FT3,2)+' ft³)'],['Cartons',N(pcs)],['Density',cbm>0?N(act/cbm,1)+' kg per CBM':'—']],
    steps:['Total volume = '+N(cc,0)+' cm³ = '+X(cbm,4)+' CBM.','Volumetric weight = '+N(cc,0)+' ÷ '+N(div)+' = '+N(vol,2)+' kg.','Chargeable weight = the higher of '+N(act,2)+' kg actual and '+N(vol,2)+' kg volumetric'+(step?', rounded up to the next '+step+' kg':'')+' = '+N(chg,2)+' kg.']};
};
C['cbm-calculator']=v=>{
  const lines=[{l:cm(v.length,v.dimunit),w:cm(v.width,v.dimunit),h:cm(v.height,v.dimunit),q:v.qty,kg:has(v.wteach)?kg(v.wteach,v.wtunit):NaN}].concat(sizeLines(v.more,'More carton sizes',v.dimunit,v.wtunit));
  const each=lines.map(x=>x.l*x.w*x.h/1e6), cbm=lines.reduce((s,x,i)=>s+each[i]*x.q,0), pcs=lines.reduce((s,x)=>s+x.q,0);
  const weighed=lines.every(x=>has(x.kg)), some=lines.some(x=>has(x.kg)), mass=weighed?lines.reduce((s,x)=>s+x.kg*x.q,0):NaN;
  const rows=[['Total volume',X(cbm,3)+' CBM','main'],['In cubic feet',N(cbm/FT3,2)+' ft³'],['Total cartons',N(pcs)]];
  if(lines.length===1)rows.push(['One carton',X(each[0],4)+' CBM']);
  if(weighed)rows.push(['Total weight',wt(mass)],['Sea freight W/M (LCL)',X(Math.max(cbm,mass/1000),3)+' revenue tons']);
  rows.push(["Share of a 20' container",P(cbm/33.2*100)],["Share of a 40' high cube",P(cbm/76*100)]);
  return {rows,steps:lines.map((x,i)=>'Size '+(i+1)+': '+N(x.l,2)+' × '+N(x.w,2)+' × '+N(x.h,2)+' cm × '+x.q+' = '+X(each[i]*x.q,4)+' CBM.').concat(['Total = '+X(cbm,3)+' CBM.'],weighed?['W/M: LCL is billed on the higher of '+X(cbm,3)+' CBM and '+X(mass/1000,3)+' tonnes.']:[],["Container share uses the full inside volume (about 33 and 76 CBM). Real loads fill less because of gaps."]),
    warn:some&&!weighed?'Weight is left out because it is missing for one or more sizes.':'',
    table:lines.length>1?{title:'By carton size',head:['Size (cm)','Qty','CBM each','CBM total'],rows:lines.map((x,i)=>[N(x.l,2)+' × '+N(x.w,2)+' × '+N(x.h,2),N(x.q),X(each[i],4),X(each[i]*x.q,3)])}:null};
};
function boxDims(v){
  if(v.ctype==='custom')return [cm(v.bl,v.dimunit),cm(v.bw,v.dimunit),cm(v.bh,v.dimunit),NaN,'Your own space'];
  const b=BOX[v.ctype];if(!b)throw new Error('Choose a supported container type.');return b;
}
C['container-load']=v=>{
  const b=boxDims(v), l=cm(v.cl,v.dimunit), w=cm(v.cw,v.dimunit), h=cm(v.ch,v.dimunit), H=has(v.maxh)?Math.min(cm(v.maxh,v.dimunit),b[2]):b[2];
  const ways=v.tilt==='any'?[[l,w,h,'Upright'],[l,h,w,'On its long side'],[w,h,l,'On its end']]:[[l,w,h,'Upright']];
  let best=null;for(const [a,c,z,name] of ways){const lay=layer(b[0],b[1],a,c),layers=fl(H/z),n=lay.n*layers;if(!best||n>best.n)best={n,lay,layers,name,z,a,c};}
  const each=has(v.wteach)?kg(v.wteach,v.wtunit):NaN, pay=has(v.payload)?kg(v.payload,v.wtunit):b[3];
  const byWeight=has(each)&&each>0&&has(pay)?fl(pay/each):Infinity, total=Math.min(best.n,byWeight), box=b[0]*b[1]*b[2]/1e6, load=total*l*w*h/1e6;
  const rows=[['Cartons that fit',N(total),'main'],['Limited by',byWeight<best.n?'Weight ('+N(best.n)+' would fit by space)':'Space'],['Cartons per layer',N(best.lay.n)],['Layers',N(best.layers)],['Layout',best.lay.text],['Carton position',best.name],['Cargo volume',X(load,2)+' CBM'],['Space used',P(load/box*100)]];
  if(has(each))rows.push(['Cargo weight',wt(total*each)]);
  if(has(v.need)&&v.need>0){const c=total?ce(v.need/total):NaN;rows.push(['Containers for '+N(v.need)+' cartons',total?N(c):'Carton does not fit']);if(total)rows.push(['Cartons in the last container',N(v.need-(c-1)*total)]);}
  return {rows,draw:{...best.lay,L:b[0],W:b[1],a:best.a,b:best.c},warn:best.n===0?'This carton does not fit in the space with the choices above.':'',
    steps:['Inside size used: '+N(b[0],1)+' × '+N(b[1],1)+' × '+N(b[2],1)+' cm ('+b[4]+', approximate).','Floor plan: '+best.lay.text+' = '+N(best.lay.n)+' cartons per layer.','Layers = '+N(H,1)+' cm usable height ÷ '+N(best.z,1)+' cm = '+best.layers+' full layers.','By space: '+N(best.lay.n)+' × '+best.layers+' = '+N(best.n)+'.'].concat(has(each)&&has(pay)?['By weight: '+N(pay,0)+' kg ÷ '+N(each,2)+' kg = '+N(byWeight)+'. The lower number is used.']:['No carton weight entered, so the weight limit was not checked.'])};
};
C['cartons-per-pallet']=v=>{
  const u=v.dimunit,over=o(v.overhang), L=cm(v.pl+2*over,u), W=cm(v.pw+2*over,u), l=cm(v.cl,u), w=cm(v.cw,u), h=cm(v.ch,u);
  const lay=layer(L,W,l,w), room=Math.max(0,cm(v.maxh-v.palletheight,u)), layers=fl(room/h), space=lay.n*layers;
  const each=has(v.wteach)?kg(v.wteach,v.wtunit):NaN, limit=has(v.maxload)?kg(v.maxload,v.wtunit):NaN, tare=has(v.palletwt)?kg(v.palletwt,v.wtunit):0;
  const byWeight=has(each)&&each>0&&has(limit)?fl(limit/each):Infinity, total=Math.min(space,byWeight), used=total?ce(total/lay.n):0;
  const rows=[['Cartons per pallet',N(total),'main'],['Cartons per layer',N(lay.n)],['Layers',N(used||layers)],['Layout',lay.text],['Pallet area covered',P(lay.n*l*w/(cm(v.pl,u)*cm(v.pw,u))*100)],['Loaded height',N((cm(v.palletheight,u)+used*h)/CM[u],1)+' '+u]];
  if(has(each)||has(limit))rows.push(['Limited by',byWeight<space?'Weight ('+N(space)+' would fit by space)':'Space']);
  if(has(each))rows.push(['Pallet gross weight',wt(total*each+tare)]);
  if(has(v.need)&&v.need>0){const p=total?ce(v.need/total):NaN;rows.push(['Pallets for '+N(v.need)+' cartons',total?N(p):'Carton does not fit']);if(total)rows.push(['Cartons on the last pallet',N(v.need-(p-1)*total)]);}
  return {rows,draw:{...lay,L,W,a:l,b:w},warn:space===0?'This carton does not fit on the pallet with the sizes above.':'',
    steps:['Loading area = '+N(L/CM[u],1)+' × '+N(W/CM[u],1)+' '+u+(over?' including overhang':'')+'.','Best layer: '+lay.text+' = '+N(lay.n)+' cartons.','Height for cartons = '+N(v.maxh,1)+' − '+N(v.palletheight,1)+' = '+N(room/CM[u],1)+' '+u+' → '+layers+' full layers.','By space: '+N(lay.n)+' × '+layers+' = '+N(space)+'.'].concat(isFinite(byWeight)?['By weight: '+N(limit,0)+' kg ÷ '+N(each,2)+' kg = '+N(byWeight)+'. The lower number is used.']:[])};
};
const CLASSES=[[50,50],[35,55],[30,60],[22.5,65],[15,70],[12,85],[10,92.5],[8,100],[6,125],[4,175],[2,250],[1,300],[0,400]];
C['freight-class']=v=>{
  const u=v.sys==='metric'?'cm':'in', qty=o(v.qty,1), cuft=cm(v.length,u)*cm(v.width,u)*cm(v.height,u)*qty/1e6/FT3;
  const lbs=kg(v.weight,v.sys==='metric'?'kg':'lb')*(v.acttype==='each'?qty:1)/LB, d=lbs/cuft, i=CLASSES.findIndex(c=>d>=c[0]), up=CLASSES[i-1];
  const rows=[['Estimated freight class','Class '+CLASSES[i][1],'main'],['Density',N(d,2)+' lb/ft³ ('+N(d*LB/FT3,1)+' kg/m³)'],['Total volume',N(cuft,2)+' ft³'],['Total weight',N(lbs,1)+' lb ('+N(lbs*LB,1)+' kg)']];
  if(up)rows.push(['To reach class '+up[1],'Density of '+up[0]+' lb/ft³ (volume '+N(cuft-lbs/up[0],2)+' ft³ smaller)']);
  return {rows,steps:['Volume = '+N(cuft,2)+' ft³ for '+plural(qty,'piece')+'.','Density = '+N(lbs,1)+' lb ÷ '+N(cuft,2)+' ft³ = '+N(d,2)+' lb/ft³.','The 13-step density scale gives class '+CLASSES[i][1]+'.'],
    table:{title:'Density scale (lb/ft³)',head:['Density','Class'],rows:CLASSES.map((c,k)=>[k===0?'50 or more':(c[0]===0?'Below 1':c[0]+' to under '+CLASSES[k-1][0]),String(c[1])+(k===i?'  ← yours':'')])}};
};

/* ==================== Freight & transport ==================== */
C['demurrage-detention']=v=>{
  const rate=(mode,days,flat,tiers,label)=>mode==='tiered'?tiered(tiers,days,label):{sum:days*flat,text:days+' × '+M(flat)};
  if(v.basis==='combined'){
    const total=v.used+v.usedoff,d=Math.max(0,total-v.free),r=rate(v.ratemode,d,v.dem,v.demtiers,'Daily rate steps'),sum=r.sum*v.containers;
    return {rows:[['Total charge',M(sum),'main'],['Total days',N(total)],['Free days',N(v.free)],['Chargeable days per container',N(d)],['Charge per container',M(r.sum)]],steps:['Chargeable days = '+v.used+' + '+v.usedoff+' − '+v.free+' free = '+d+'.','Per container = '+r.text+' = '+M(r.sum)+'.','Total = '+M(r.sum)+' × '+plural(v.containers,'container')+' = '+M(sum)+'.']};
  }
  const a=Math.max(0,v.used-v.free),b=Math.max(0,v.usedoff-o(v.detfree)),x=rate(v.ratemode,a,v.dem,v.demtiers,'Demurrage rate steps'),y=rate(v.ratemode,b,v.det,v.dettiers,'Detention rate steps');
  const dem=x.sum*v.containers,det=y.sum*v.containers;
  return {rows:[['Total charge',M(dem+det),'main'],['Demurrage',M(dem)],['Detention',M(det)],['Chargeable demurrage days',N(a)],['Chargeable detention days',N(b)],['Charge per container',M(x.sum+y.sum)]],
    steps:['Demurrage days = '+v.used+' at port − '+v.free+' free = '+a+'. Per container: '+x.text+' = '+M(x.sum)+'.','Detention days = '+v.usedoff+' outside − '+o(v.detfree)+' free = '+b+'. Per container: '+y.text+' = '+M(y.sum)+'.','Total = ('+M(x.sum)+' + '+M(y.sum)+') × '+plural(v.containers,'container')+' = '+M(dem+det)+'.']};
};
C['freight-cost-per-kg']=v=>{
  const k=kg(v.weight,v.wtunit), rows=[['Cost per kg',M(v.cost/k,4),'main'],['Cost per lb',M(v.cost/(k/LB),4)],['Cost per tonne',M(v.cost/k*1000)]];
  const steps=['Weight = '+N(k,2)+' kg.','Cost per kg = '+M(v.cost)+' ÷ '+N(k,2)+' = '+M(v.cost/k,4)+'.'];
  if(has(v.units)&&v.units>0){rows.push(['Cost per unit',M(v.cost/v.units,4)]);steps.push('Cost per unit = '+M(v.cost)+' ÷ '+N(v.units)+' = '+M(v.cost/v.units,4)+'.');}
  if(has(v.cbm)&&v.cbm>0)rows.push(['Cost per CBM',M(v.cost/v.cbm)]);
  if(has(v.goods)&&v.goods>0){rows.push(['Freight as % of goods value',P(v.cost/v.goods*100,2)]);steps.push('Share of goods value = '+M(v.cost)+' ÷ '+M(v.goods)+' = '+P(v.cost/v.goods*100,2)+'.');}
  return {rows,steps};
};
C['air-vs-sea']=v=>{
  const air=v.airrate*v.airwt+o(v.airother), sea=v.seacost+o(v.seaother), days=v.seadays-v.airdays;
  const day=v.valmethod==='cargo'?v.cargoval*v.carryrate/100/365:v.dailyvalue, val=days*day, prem=air-sea, net=prem-val;
  const rows=[['Lower total after time value',Math.abs(net)<0.005?'Equal':(net<0?'Air':'Sea'),'main'],['Difference after time value',M(Math.abs(net))],['Air freight total',M(air)],['Sea freight total',M(sea)],['Extra cost of air',M(prem)],['Transit days saved by air',N(days)],['Value of the time saved',M(val)]];
  if(days>0&&prem>0)rows.push(['Air pays off when a day is worth',M(prem/days)+' or more']);
  return {rows,steps:['Air = '+M(v.airrate)+' × '+N(v.airwt)+' kg'+(o(v.airother)?' + '+M(v.airother):'')+' = '+M(air)+'.','Sea = '+M(sea)+'.'].concat(v.valmethod==='cargo'?['Value of one day = '+M(v.cargoval)+' × '+N(v.carryrate)+'% ÷ 365 = '+M(day)+'.']:[],['Time value = '+N(days)+' days × '+M(day)+' = '+M(val)+'.','Extra cost of air '+M(prem)+' − time value '+M(val)+' = '+M(net)+'. A minus figure favours air.'])};
};
C['lcl-vs-fcl']=v=>{
  const bill=Math.max(v.cbm,o(v.tonnes)), lcl=Math.max(v.lclmin,v.lclrate*bill)+o(v.lclfixed);
  const cap=has(v.usable)&&v.usable>0?v.usable:USABLE[v.fcltype], boxes=Math.max(1,ce(v.cbm/cap)), fcl=boxes*(v.fclrate+o(v.fclfixed));
  const diff=Math.abs(lcl-fcl), lower=diff<0.005?'Equal':(lcl<fcl?'LCL':'FCL');
  const be=v.lclrate>0?(v.fclrate+o(v.fclfixed)-o(v.lclfixed))/v.lclrate:NaN, minCost=v.lclmin+o(v.lclfixed);
  const beText=!has(be)?'—':minCost>=v.fclrate+o(v.fclfixed)?'FCL is lower at any volume':be>cap?'Above one container (LCL stays lower up to '+N(cap)+' CBM)':N(be,2)+' CBM';
  return {rows:[['Lower cost',lower,'main'],['Difference',M(diff)],['LCL total',M(lcl)],['FCL total',M(fcl)],['LCL billed quantity',N(bill,3)+(o(v.tonnes)>v.cbm?' tonnes (weight is higher)':' CBM')],['Containers needed',N(boxes)+' × '+v.fcltype],['How full',P(v.cbm/(boxes*cap)*100)],['FCL becomes cheaper above',beText]],
    steps:['LCL = higher of minimum '+M(v.lclmin)+' and '+M(v.lclrate)+' × '+N(bill,3)+' = '+M(Math.max(v.lclmin,v.lclrate*bill))+(o(v.lclfixed)?' + fixed '+M(v.lclfixed):'')+' = '+M(lcl)+'.','FCL = '+boxes+' container(s) × '+M(v.fclrate+o(v.fclfixed))+' = '+M(fcl)+' (about '+N(cap)+' CBM usable each).'].concat(has(be)&&be>0?['Break-even volume = (FCL total for one container − LCL fixed charges) ÷ LCL rate = '+N(be,2)+' CBM.']:[])};
};
C['cargo-insurance']=v=>{
  const up=1+v.addpct/100, cf=v.value+v.freight, r=v.rate/100;
  if(v.method==='cif'&&1-r*up<=0)throw new Error('The rate is too high for this method.');
  const base=v.method==='cif'?cf/(1-r*up):cf, ins=base*up, raw=ins*r, prem=Math.max(raw,o(v.minprem)), tax=prem*o(v.taxrate)/100;
  const rows=[['Premium'+(tax?' including tax':''),M(prem+tax),'main'],['Insured value',M(ins)]];
  if(tax)rows.push(['Premium before tax',M(prem)],['Tax on premium',M(tax)]);
  if(v.method==='cif')rows.push(['CIF value',M(base)]);
  if(prem>raw)rows.push(['Minimum premium used','Yes (rate gives '+M(raw)+')']);
  rows.push(['Premium as % of cargo value',v.value>0?P((prem+tax)/v.value*100,3):'—']);
  return {rows,steps:[v.method==='cif'?'CIF = (cargo + freight) ÷ (1 − rate × '+N(up,4)+') = '+M(base)+'. This includes the premium itself.':'Cargo + freight = '+M(cf)+'.','Insured value = '+M(base)+' × '+N(up,4)+' = '+M(ins)+'.','Premium = '+M(ins)+' × '+N(v.rate,4)+'% = '+M(raw)+(prem>raw?'; the minimum '+M(prem)+' applies':'')+'.']};
};
C['parcel-dim-weight']=v=>{
  const us=v.sys==='us', lu=us?'in':'cm', wu=us?'lb':'kg', div=us?(v.divus==='custom'?v.customdiv:Number(v.divus)):(v.divisor==='custom'?v.customdiv:Number(v.divisor));
  if(!(div>0))throw new Error('Enter a divisor greater than zero.');
  const side=x=>v.rounddim==='up'?ce(x):x, L=side(v.length), W=side(v.width), H=side(v.height), step=Number(v.roundwt)||0, qty=o(v.qty,1);
  const dim=L*W*H/div, raw=Math.max(v.actual,dim), chg=roundUp(raw,step);
  return {rows:[['Billable weight per parcel',N(chg,2)+' '+wu,'main'],['Total for '+plural(qty,'parcel'),N(chg*qty,2)+' '+wu],['DIM weight',N(dim,2)+' '+wu],['Actual weight',N(v.actual,2)+' '+wu],['Billed on',dim>v.actual?'DIM weight (size)':'Actual weight'],['To avoid DIM billing','Parcel volume of '+N(v.actual*div,0)+' '+lu+'³ or less (now '+N(L*W*H,0)+')']],
    steps:[(v.rounddim==='up'?'Each side rounded up: ':'Sides: ')+N(L,2)+' × '+N(W,2)+' × '+N(H,2)+' '+lu+'.','DIM weight = '+N(L*W*H,1)+' ÷ '+N(div)+' = '+N(dim,2)+' '+wu+'.','Billable = higher of '+N(v.actual,2)+' and '+N(dim,2)+(step?', rounded up to the next '+step+' '+wu:'')+' = '+N(chg,2)+' '+wu+'.']};
};
C['shipment-consolidation']=v=>{
  const sep=v.shipments*v.costeach, all=v.combined+o(v.extra)+o(v.delaydays)*o(v.delaycost), save=sep-all;
  const rows=[[save>=0?'Saving':'Extra cost',M(Math.abs(save)),'main'],['Separate shipments',M(sep)],['Consolidated total',M(all)],['Saving %',sep>0?P(save/sep*100):'Not defined when separate cost is zero'],['Saving per original shipment',M(save/v.shipments)]];
  if(o(v.peryear))rows.push(['Per year',M(save*v.peryear)]);
  return {rows,steps:['Separate = '+v.shipments+' × '+M(v.costeach)+' = '+M(sep)+'.','Consolidated = '+M(v.combined)+(o(v.extra)?' + extra '+M(v.extra):'')+(o(v.delaydays)*o(v.delaycost)?' + waiting '+N(v.delaydays)+' days × '+M(v.delaycost):'')+' = '+M(all)+'.','Saving = '+M(sep)+' − '+M(all)+' = '+M(save)+'. A minus figure means consolidation costs more.']};
};
C['transport-cost-per-delivery']=v=>{
  const fixed=v.fixed/v.deliveries, fuel=v.varmode==='distance'?o(v.fuelprice)/v.kmperl:0, perKm=fuel+o(v.otherkm), vari=v.varmode==='distance'?v.km*perKm:v.variable, per=fixed+vari;
  const fail=o(v.failed), ok=v.deliveries*(1-fail/100);
  const rows=[['Cost per delivery',M(per),'main'],['Fixed cost per delivery',M(fixed)],['Variable cost per delivery',M(vari)],['Total monthly cost',M(per*v.deliveries)]];
  if(fail>0)rows.push(['Cost per successful delivery',M(per*v.deliveries/ok)]);
  if(has(v.items)&&v.items>0)rows.push(['Cost per item',M(per/v.items,4)]);
  return {rows,steps:['Fixed = '+M(v.fixed)+' ÷ '+N(v.deliveries)+' = '+M(fixed)+'.'].concat(v.varmode==='distance'?['Cost per km = fuel '+M(o(v.fuelprice))+' ÷ '+N(v.kmperl)+' km per litre + other '+M(o(v.otherkm))+' = '+M(perKm,4)+'.','Variable = '+N(v.km)+' km × '+M(perKm,4)+' = '+M(vari)+'.']:[],['Per delivery = '+M(fixed)+' + '+M(vari)+' = '+M(per)+'.'],fail>0?['Successful deliveries = '+N(ok,1)+' of '+N(v.deliveries)+'.']:[])};
};
C['shipment-co2']=v=>{
  const KM={km:1,mi:1.609344,nm:1.852}[v.distunit]||1, t=kg(v.weight,{t:'t',kg:'kg',lb:'lb'}[v.wtunit]||'t')/1000, n=Number(v.legs)||1, legs=[];
  for(let i=1;i<=n;i++){const s=i===1?'':i, f=v['factor'+s]>0?v['factor'+s]:CO2[v['mode'+s]][0], km=v['distance'+s]*KM;legs.push({name:CO2[v['mode'+s]][1],km,f,kg:km*t*f/1000});}
  const sum=legs.reduce((s,l)=>s+l.kg,0), km=legs.reduce((s,l)=>s+l.km,0);
  return {rows:[['Estimated CO₂',N(sum/1000,3)+' tonnes ('+N(sum,1)+' kg)','main'],['Per tonne of cargo',N(sum/t,1)+' kg CO₂'],['Total distance',N(km,0)+' km'],['Average factor',N(sum*1000/(km*t),1)+' g per tonne-km']],
    steps:legs.map((l,i)=>'Leg '+(i+1)+' '+l.name+': '+N(l.km,0)+' km × '+N(t,3)+' t × '+N(l.f,1)+' g ÷ 1,000 = '+N(l.kg,1)+' kg.').concat(['Total = '+N(sum,1)+' kg CO₂.']),
    table:n===1?{title:'The same trip by other modes (standard factors)',head:['Mode','g per tonne-km','kg CO₂'],rows:Object.values(CO2).map(m=>[m[1],N(m[0]),N(legs[0].km*t*m[0]/1000,1)])}:{title:'By leg',head:['Leg','Distance (km)','kg CO₂','Share'],rows:legs.map((l,i)=>[(i+1)+'. '+l.name,N(l.km,0),N(l.kg,1),P(l.kg/sum*100)])}};
};

/* ==================== Costs & conversion ==================== */
C['landed-cost']=v=>{
  const cif=v.product+v.freight+v.insurance, base=v.dutybase==='fob'?v.product:cif, duty=base*v.dutyrate/100, tax=(cif+duty)*o(v.taxrate)/100, counted=v.taxback==='no'?tax:0, total=cif+duty+v.other+counted, unit=total/v.units;
  const rows=[['Landed cost per unit',M(unit,4),'main'],['Total landed cost',M(total)],['Duty',M(duty)]];
  if(tax)rows.push(['Import tax',M(tax)+(counted?' (included)':' (claimed back, not included)')]);
  rows.push(['Added on top of product cost',v.product>0?P((total/v.product-1)*100):'—']);
  if(o(v.margin)>0)rows.push(['Selling price for '+N(v.margin)+'% margin',M(unit/(1-v.margin/100))]);
  const part=(a,b)=>[a,M(b),M(b/v.units,4),P(b/total*100)];
  return {rows,steps:['Duty = '+M(base)+(v.dutybase==='fob'?' (product only)':' (product + freight + insurance)')+' × '+N(v.dutyrate,3)+'% = '+M(duty)+'.'].concat(tax?['Import tax = ('+M(cif)+' + '+M(duty)+') × '+N(v.taxrate,3)+'% = '+M(tax)+'.']:[],['Total = '+M(total)+'.','Per unit = '+M(total)+' ÷ '+N(v.units)+' = '+M(unit,4)+'.']),
    table:total>0?{title:'Where the cost comes from',head:['Part','Total','Per unit','Share'],rows:[part('Product',v.product),part('Freight',v.freight),part('Insurance',v.insurance),part('Duty',duty),part('Other charges',v.other)].concat(counted?[part('Import tax',counted)]:[])}:null};
};
C['customs-duty-estimator']=v=>{
  const cif=v.value+v.freight+v.insurance, base=v.dutybase==='fob'?v.value:cif, duty=base*v.dutyrate/100, extra=base*o(v.extraduty)/100, sur=duty*o(v.surcharge)/100, all=duty+extra+sur;
  const tb={cif_duty:cif+all,cif,fob_duty:v.value+all,cif_duty_fee:cif+all+v.clearance}[v.vatbase], vat=tb*v.vatrate/100, pay=all+vat+v.clearance, total=cif+pay;
  const rows=[['Duty, tax and fees to pay',M(pay),'main'],['Customs value',M(base)],['Duty',M(duty)]];
  if(sur)rows.push(['Surcharge on duty',M(sur)]);if(extra)rows.push(['Additional duty',M(extra)]);
  rows.push(['Import VAT / GST',M(vat)],['Clearance fee',M(v.clearance)],['Goods + freight + insurance + charges',M(total)],['Charges as % of goods value',v.value>0?P(pay/v.value*100):'—']);
  return {rows,steps:['Customs value = '+(v.dutybase==='fob'?'goods value only':'goods + freight + insurance')+' = '+M(base)+'.','Duty = '+M(base)+' × '+N(v.dutyrate,3)+'% = '+M(duty)+'.'].concat(sur?['Surcharge = duty × '+N(v.surcharge,3)+'% = '+M(sur)+'.']:[],extra?['Additional duty = '+M(base)+' × '+N(v.extraduty,3)+'% = '+M(extra)+'.']:[],['Tax base = '+M(tb)+'; tax = '+N(v.vatrate,3)+'% = '+M(vat)+'.','To pay = duty '+M(all)+' + tax '+M(vat)+' + clearance '+M(v.clearance)+' = '+M(pay)+'.'])};
};
C['unit-converter']=v=>{
  const f=familyOf(v.from);if(!f||f!==familyOf(v.to))throw new Error('Choose two units of the same kind, for example kg and lb.');
  if(f==='Temperature'){if(convert(v.value,v.from,'K',f)<-1e-9)throw new Error('That temperature is below absolute zero.');}else if(v.value<0)throw new Error('Enter zero or a positive number.');
  const out=convert(v.value,v.from,v.to,f);
  return {rows:[[sig(v.value)+' '+v.from,sig(out)+' '+v.to,'main']],steps:f==='Temperature'?[sig(v.value)+' '+v.from+' = '+sig(out)+' '+v.to+'.']:['1 '+v.from+' = '+sig(convert(1,v.from,v.to,f))+' '+v.to+'.',sig(v.value)+' × '+sig(convert(1,v.from,v.to,f))+' = '+sig(out)+'.'],
    table:{title:sig(v.value)+' '+v.from+' in other units',head:['Unit','Value'],rows:Object.keys(UNITS[f]).filter(u=>u!==v.from).map(u=>[u,sig(convert(v.value,v.from,u,f))])}};
};

/* ==================== Inventory & performance ==================== */
C['eoq']=v=>{
  const H=v.holdmode==='pct'?v.unitcost*v.holdpct/100:v.holding;if(!(H>0))throw new Error('Holding cost per unit must be greater than zero.');
  const eoq=Math.sqrt(2*v.demand*v.ordercost/H), cost=q=>v.demand/q*v.ordercost+q/2*H, pack=has(v.pack)&&v.pack>0?v.pack:1, moq=o(v.moq);
  let q=Math.max(pack,Math.floor(eoq/pack)*pack);if(cost(q+pack)<cost(q))q+=pack;if(q<moq)q=ce(moq/pack)*pack;
  const rows=[['Order quantity',N(q)+' units','main'],['Exact EOQ',N(eoq,1)+' units'],['Orders per year',N(v.demand/q,1)],['Days between orders',N(365*q/v.demand,0)],['Ordering cost per year',M(v.demand/q*v.ordercost)],['Holding cost per year',M(q/2*H)],['Total per year',M(cost(q))]];
  if(has(v.current)&&v.current>0){const s=cost(v.current)-cost(q);rows.push(['Your current quantity costs',M(cost(v.current))+' per year'],[s>=0?'Saving per year':'Extra per year',M(Math.abs(s))]);}
  return {rows,steps:(v.holdmode==='pct'?['Holding cost = '+M(v.unitcost)+' × '+N(v.holdpct)+'% = '+M(H,4)+' per unit per year.']:[]).concat(['EOQ = √(2 × '+N(v.demand)+' × '+M(v.ordercost)+' ÷ '+M(H,4)+') = '+N(eoq,1)+'.'],q!==Math.round(eoq)||pack>1||moq?['Order quantity used = '+N(q)+(pack>1?' (full packs of '+N(pack)+')':'')+(moq&&q>=moq&&eoq<moq?' (raised to the supplier minimum)':'')+'.']:[],['Total = ordering '+M(v.demand/q*v.ordercost)+' + holding '+M(q/2*H)+' = '+M(cost(q))+'. The price of the goods is not included.'])};
};
C['safety-stock']=v=>{
  const pd=(PERIOD[v.per]||PERIOD.day)[0], d=v.avgdemand/pd, sd=v.sd/Math.sqrt(pd), z=parseFloat(v.z), LT=v.lt;let ss,how;
  if(v.method==='maxavg'){const mx=v.maxdemand/pd;ss=mx*v.maxlt-d*LT;if(ss<0)throw new Error('Maximum demand × maximum lead time must be higher than the average.');how='Safety stock = '+N(mx,2)+' × '+N(v.maxlt)+' − '+N(d,2)+' × '+N(LT)+' = '+N(ss,1)+'.';}
  else if(v.method==='both'){ss=z*Math.sqrt(LT*sd*sd+d*d*v.sdlt*v.sdlt);how='Safety stock = '+z+' × √('+N(LT)+' × '+N(sd,2)+'² + '+N(d,2)+'² × '+N(v.sdlt,2)+'²) = '+N(ss,1)+'.';}
  else{ss=z*sd*Math.sqrt(LT);how='Safety stock = '+z+' × '+N(sd,2)+' × √'+N(LT)+' = '+N(ss,1)+'.';}
  const rop=d*LT+ss, rows=[['Reorder point',N(ce(rop))+' units','main'],['Safety stock',N(ce(ss))+' units'],['Demand during lead time',N(d*LT,1)+' units'],['Safety stock covers',N(ss/d,1)+' days of average demand']];
  if(has(v.unitcost))rows.push(['Money held in safety stock',M(ce(ss)*v.unitcost)]);
  if(has(v.onhand)){const pos=v.onhand+o(v.onorder);rows.push(['Stock + on order',N(pos)+' units'],['Action now',pos<=rop?'Reorder now ('+N(ce(rop)-pos)+' below the point)':'No order yet; about '+N((pos-rop)/d,0)+' days to the reorder point']);}
  return {rows,steps:(pd!==1?['Per day: demand '+N(d,2)+', standard deviation '+N(sd,2)+'.']:[]).concat([how,'Reorder point = '+N(d,2)+' × '+N(LT)+' + '+N(ss,1)+' = '+N(rop,1)+'.'])};
};
C['inventory-turnover']=v=>{
  const inv=v.avgmode==='openclose'?(v.opening+v.closing)/2:v.invinv, days=Number(v.period)||365;if(!(inv>0))throw new Error('Average inventory must be greater than zero.');
  const t=v.cogs/inv, y=t*365/days, doh=t>0?days/t:NaN, rows=[['Turnover per year',N(y,2)+' times','main'],['Days of inventory',has(doh)?N(doh,1)+' days':'Not defined when COGS is zero'],['Average inventory',M(inv)]];
  if(days!==365)rows.splice(1,0,['Turnover in this period',N(t,2)+' times']);
  if(has(v.target)&&v.target>0){const need=v.cogs*365/days/v.target;rows.push(['Inventory at '+N(v.target,1)+' turns',M(need)],[inv>need?'Cash released':'Extra inventory allowed',M(Math.abs(inv-need))]);}
  return {rows,steps:(v.avgmode==='openclose'?['Average inventory = ('+M(v.opening)+' + '+M(v.closing)+') ÷ 2 = '+M(inv)+'.']:[]).concat(['Turnover = '+M(v.cogs)+' ÷ '+M(inv)+' = '+N(t,2)+(days!==365?' in '+days+' days, '+N(y,2)+' per year':'')+'.'],has(doh)?['Days of inventory = '+days+' ÷ '+N(t,2)+' = '+N(doh,1)+'.']:[])};
};
C['otif-fill-rate']=v=>{
  const ot=v.otif/v.orders*100, ln=v.filllines/v.lines*100, rows=[['OTIF',P(ot),'main'],['Line fill rate',P(ln)],['Orders that missed',N(v.orders-v.otif)]], steps=['OTIF = '+N(v.otif)+' ÷ '+N(v.orders)+' = '+P(ot)+'.','Line fill = '+N(v.filllines)+' ÷ '+N(v.lines)+' = '+P(ln)+'.'];
  if(has(v.ontime))rows.push(['On time',P(v.ontime/v.orders*100)]);if(has(v.infull))rows.push(['In full',P(v.infull/v.orders*100)]);
  if(has(v.unitsord)&&has(v.unitsship)&&v.unitsord>0)rows.push(['Unit fill rate',P(v.unitsship/v.unitsord*100)]);
  if(has(v.target)&&v.target>0){const gap=Math.max(0,ce(v.orders*v.target/100)-v.otif);rows.push(['Against '+N(v.target)+'% target',gap?plural(gap,'more order')+' needed':'Target met']);}
  return {rows,steps};
};
C['days-of-supply']=v=>{
  const use=perDay(v.usage,v.per), net=v.inventory-o(v.safety), all=v.inventory+o(v.incoming), d=v.inventory/use, start=today(), on=n=>longDate(new Date(+start+Math.floor(n)*DAY));
  const rows=[['Days of supply',N(d,1)+' days','main'],['Runs out about',d<36500?on(d):'More than 100 years']];
  if(o(v.safety))rows.push(['Days until safety stock is reached',N(Math.max(0,net/use),1)+' days']);
  if(o(v.incoming))rows.push(['Including incoming stock',N(all/use,1)+' days']);
  if(has(v.lt)&&v.lt>0){const left=net/use-v.lt;rows.push(['Latest order date',left>=0?(left<36500?on(left):'Not needed soon'):'Already passed: order now']);}
  return {rows,steps:[(v.per&&v.per!=='day'?'Daily usage = '+N(v.usage)+' per '+v.per+' = '+N(use,2)+' per day. ':'')+'Days = '+N(v.inventory)+' ÷ '+N(use,2)+' = '+N(d,1)+'.','Dates are counted from today, '+ymd(start)+', using calendar days.']};
};
C['min-max']=v=>{
  const d=perDay(v.avgdemand,v.per), min=d*v.lt+v.safety, max=min+d*v.review, rows=[['Min (reorder point)',N(ce(min))+' units','main'],['Max (order up to)',N(ce(max))+' units','main'],['Average stock, roughly',N(v.safety+d*v.review/2,0)+' units']];
  const steps=(v.per&&v.per!=='day'?['Daily demand = '+N(d,2)+'.']:[]).concat(['Min = '+N(d,2)+' × '+N(v.lt)+' + '+N(v.safety)+' = '+N(min,1)+'.','Max = '+N(min,1)+' + '+N(d,2)+' × '+N(v.review)+' = '+N(max,1)+'.']);
  if(has(v.onhand)){const pos=v.onhand+o(v.onorder);let q=pos<=min?Math.max(0,ce(max)-pos):0;if(q&&o(v.pack)>1)q=ce(q/v.pack)*v.pack;rows.push(['Stock + on order',N(pos)+' units'],['Order now',q?N(q)+' units'+(o(v.pack)>1?' ('+N(q/v.pack)+' packs)':''):'Nothing: stock is above min']);}
  return {rows,steps};
};
C['carrying-cost']=v=>{
  const parts=[['Capital',v.capital],['Storage',v.storage],['Insurance and tax',v.insur],['Damage, loss, obsolescence',v.risk]], rate=v.ratemode==='parts'?parts.reduce((s,p)=>s+o(p[1]),0):v.rate, y=v.avginv*rate/100;
  const rows=[['Cost per year',M(y),'main'],['Cost per month',M(y/12)],['Cost per day',M(y/365)],['Rate used',P(rate,2)]];
  if(o(v.days))rows.push(['Cost of holding it '+N(v.days)+' days',M(y*v.days/365)]);
  if(o(v.cut))rows.push(['Saving if stock falls '+N(v.cut)+'%',M(y*v.cut/100)+' per year']);
  return {rows,steps:(v.ratemode==='parts'?['Rate = '+parts.map(p=>N(o(p[1]),2)).join(' + ')+' = '+P(rate,2)+'.']:[]).concat(['Per year = '+M(v.avginv)+' × '+P(rate,2)+' = '+M(y)+'.']),table:v.ratemode==='parts'?{title:'By cost type',head:['Part','Rate','Per year'],rows:parts.map(p=>[p[0],P(o(p[1]),2),M(v.avginv*o(p[1])/100)])}:null};
};
C['demand-forecast']=v=>{
  const list=(t,label)=>{const a=String(t||'').split(/[\s,;]+/).filter(Boolean).map(Number);if(a.some(x=>!Number.isFinite(x)||x<0))throw new Error(label+': use numbers of zero or more, separated by commas.');return a;};
  const h=list(v.history,'Demand history');if(h.length<2)throw new Error('Enter at least two demand values.');
  const w=list(v.weights,'Weights'), n=Math.min(v.periods,h.length), season=o(v.season), ahead=Math.min(12,o(v.ahead,1)||1);
  if(w.length&&!(w.reduce((a,b)=>a+b,0)>0))throw new Error('Weights must add up to more than zero.');
  if(w.length>h.length)throw new Error('There are more weights than demand values.');
  if(season&&season>h.length)throw new Error('Season length cannot be longer than the history.');
  const avg=a=>a.reduce((s,x)=>s+x,0)/a.length, W=w.length?w:Array.from({length:n},(_,i)=>i+1);
  const F=[['Moving average ('+n+')',x=>()=>avg(x.slice(-n))],['Weighted average ('+W.join(', ')+')',x=>()=>{const s=x.slice(-W.length);return s.reduce((a,y,i)=>a+y*W[i],0)/W.reduce((a,b)=>a+b,0);}],
    ['Exponential smoothing (α '+v.alpha+')',x=>{let f=x[0];for(let i=1;i<x.length;i++)f=v.alpha*x[i]+(1-v.alpha)*f;return()=>f;}],
    ['Straight-line trend',x=>{const m=x.length,mx=(m-1)/2,my=avg(x);let a=0,b=0;x.forEach((y,i)=>{a+=(i-mx)*(y-my);b+=(i-mx)**2;});const s=b?a/b:0;return k=>Math.max(0,my+s*(m-1+k-mx));}]];
  if(season)F.push(['Same period last season ('+season+')',x=>k=>x[x.length-season+(k-1)%season]]);
  const start=Math.max(2,n,W.length,season), tests=h.length-start;
  const res=F.map(([name,make])=>{const f=make(h);let e=0,s=0;for(let t=start;t<h.length;t++){e+=Math.abs(make(h.slice(0,t))(1)-h[t]);s+=h[t];}return {name,out:Array.from({length:ahead},(_,k)=>f(k+1)),mae:tests>0?e/tests:NaN,pct:tests>0&&s>0?e/s*100:NaN};});
  const ok=tests>=2, best=ok?res.reduce((a,b)=>b.mae<a.mae-1e-9?b:a):res[0];
  return {rows:[['Forecast for next period',N(best.out[0],1),'main'],[ok?'Method with the smallest past error':'Method shown',best.name],ok?['Average miss on your history',N(best.mae,1)+(has(best.pct)?' ('+P(best.pct)+')':'')]:['Accuracy check','Needs at least '+(start+2)+' values with these settings'],['Average of all history',N(avg(h),1)]],
    steps:['Each method was tested on your last '+Math.max(0,tests)+' value(s): forecast one period ahead from the earlier values, then compare with what happened.','Moving average = average of the last '+n+' values = '+N(avg(h.slice(-n)),1)+'.','Exponential smoothing starts with the first value: new = α × actual + (1 − α) × old forecast.'],
    table:{title:'All methods',head:['Method'].concat(Array.from({length:ahead},(_,k)=>'+'+(k+1)),['Average miss']),rows:res.map(r=>[r.name+(ok&&r===best?' ✓':'')].concat(r.out.map(x=>N(x,1)),[has(r.mae)?N(r.mae,1):'—']))}};
};

/* ==================== Procurement ==================== */
C['supplier-scorecard']=v=>{
  const n=Number(v.count)||1, K=[['q','Quality','wq'],['d','Delivery','wd'],['p','Price','wp'],['s','Service','ws']], grade=x=>x>=90?'A':x>=80?'B':x>=70?'C':'D';
  const S=Array.from({length:n},(_,i)=>{const s=i?String(i+1):'';const score=K.reduce((t,k)=>t+v[k[0]+s]*v[k[2]]/100,0);const loss=K.map(k=>[k[1],(100-v[k[0]+s])*v[k[2]]/100]).sort((a,b)=>b[1]-a[1])[0];return {name:(v['name'+(i+1)]||'').trim()||'Supplier '+(i+1),s,score,loss};});
  const best=S.reduce((a,b)=>b.score>a.score+1e-9?b:a), rows=n>1?[['Highest score',best.name+' ('+N(best.score,1)+')','main']]:[['Score',N(S[0].score,1)+' out of 100','main'],['Grade',grade(S[0].score)]];
  if(n===1)rows.push(['Biggest gap',S[0].loss[1]>0?S[0].loss[0]+' (costs '+N(S[0].loss[1],1)+' points)':'None']);
  return {rows,steps:S.map(x=>x.name+' = '+K.map(k=>N(v[k[0]+x.s])+' × '+N(v[k[2]])+'%').join(' + ')+' = '+N(x.score,1)+'.').concat(['Grades: A from 90, B from 80, C from 70, D below 70.']),
    table:n>1?{title:'Comparison',head:['Supplier'].concat(K.map(k=>k[1]),['Score','Grade']),rows:S.slice().sort((a,b)=>b.score-a.score).map(x=>[x.name].concat(K.map(k=>N(v[k[0]+x.s])),[N(x.score,1),grade(x.score)]))}:null};
};
C['rfq-comparison']=v=>{
  const n=Number(v.count)||2, Q=[];
  for(let i=1;i<=n;i++){const p=v['p'+i],f=v['f'+i],buy=Math.max(v.qty,o(v['moq'+i])),duty=(v.dutyon==='cf'?p*buy+f:p*buy)*o(v['du'+i])/100,total=p*buy+f+duty+o(v['ot'+i]);Q.push({name:(v['name'+i]||'').trim()||'Quote '+i,buy,total,duty,lead:v['lt'+i]});}
  const leads=Q.map(q=>q.lead).filter(has), first=leads.length===n?Math.min(...leads):NaN;
  Q.forEach(q=>{q.wait=has(first)?(q.lead-first)*o(v.dayvalue):0;q.unit=q.total/q.buy;q.cmp=(q.total+q.wait)/q.buy;});
  const best=Q.reduce((a,b)=>b.cmp<a.cmp?b:a), tie=Q.filter(q=>Math.abs(q.cmp-best.cmp)<0.00005).length>1, next=Q.filter(q=>q!==best).sort((a,b)=>a.cmp-b.cmp)[0];
  const over=Q.filter(q=>q.buy>v.qty).map(q=>q.name);
  return {rows:[['Lowest cost per unit',tie?'Equal':best.name,'main'],['Cost per unit',M(best.cmp,4)],['Next best',next.name+' at '+M(next.cmp,4)],['Difference on '+N(v.qty)+' units',M((next.cmp-best.cmp)*v.qty)]],
    warn:over.length?over.join(', ')+': the minimum order is above your quantity, so the cost is for the minimum order and you would hold extra stock.':'',
    steps:Q.map(q=>q.name+': total '+M(q.total)+(q.wait?' + waiting '+M(q.wait):'')+' ÷ '+N(q.buy)+' units = '+M(q.cmp,4)+'.').concat(['Total = price × quantity + freight + duty + other costs.']),
    table:{title:'Side by side',head:['Quote','Order qty','Total cost','Cost per unit','Lead time'],rows:Q.slice().sort((a,b)=>a.cmp-b.cmp).map(q=>[q.name,N(q.buy),M(q.total),M(q.unit,4),has(q.lead)?N(q.lead)+' days':'—'])}};
};
C['tco']=v=>{
  const n=Number(v.count)||1, r=o(v.disc)/100, g=o(v.infl)/100;
  const T=Array.from({length:n},(_,i)=>{const s=i?'2':'', yr=v['annual'+s]+v['maintenance'+s]+o(v['downtime'+s]);let run=0;for(let t=1;t<=v.years;t++)run+=yr*Math.pow(1+g,t-1)/Math.pow(1+r,t);const buy=v['purchase'+s]+o(v['setup'+s]), back=v['resale'+s]/Math.pow(1+r,v.years);return {name:(v['name'+(i+1)]||'').trim()||'Option '+(i?'B':'A'),buy,run,back,total:buy+run-back,yr};});
  const a=T[0], rows=n>1?[['Lower total cost',Math.abs(T[0].total-T[1].total)<0.005?'Equal':(T[0].total<T[1].total?T[0].name:T[1].name),'main'],['Difference over '+plural(v.years,'year'),M(Math.abs(T[0].total-T[1].total))]]:[['Total cost of ownership',M(a.total),'main'],['Average per year',M(a.total/v.years)],['Running cost share',a.total>0?P(a.run/a.total*100):'—']];
  if(n>1){const dBuy=T[1].buy-T[0].buy,dYr=T[0].yr-T[1].yr;if(!r&&!g&&dBuy*dYr>0)rows.push(['Extra purchase cost is paid back in',N(dBuy/dYr,1)+' years']);}
  return {rows,steps:T.map(x=>x.name+': buying '+M(x.buy)+' + running '+M(x.run)+' − resale '+M(x.back)+' = '+M(x.total)+'.').concat(r||g?['Running costs rise '+N(o(v.infl))+'% a year and future money is discounted at '+N(o(v.disc))+'% a year.']:['No price rise or discount rate is applied.']),
    table:{title:'Breakdown',head:['Part'].concat(T.map(x=>x.name)),rows:[['Purchase and set-up'].concat(T.map(x=>M(x.buy))),['Running costs, '+plural(v.years,'year')].concat(T.map(x=>M(x.run))),['Resale'].concat(T.map(x=>M(-x.back))),['Total'].concat(T.map(x=>M(x.total)))]}};
};
C['make-vs-buy']=v=>{
  const bp=v.buyprice+o(v.buyextra), bf=o(v.buyfixed), diff=bp-v.varmake, make=v.fixed+v.varmake*v.qty, buy=bf+bp*v.qty, x=diff!==0?(v.fixed-bf)/diff:NaN;
  const cross=has(x)&&x>0?N(ce(x))+' units':'None: one option is lower at every quantity', same=Math.abs(make-buy)<0.005;
  return {rows:[['Lower cost at '+N(v.qty)+' units',same?'Equal':(make<buy?'Make':'Buy'),'main'],['Difference',M(Math.abs(make-buy))],['Total to make',M(make)],['Total to buy',M(buy)],['Cost per unit to make',M(make/v.qty,4)],['Cost per unit to buy',M(buy/v.qty,4)],['Break-even quantity',cross]],
    steps:['Make = '+M(v.fixed)+' + '+M(v.varmake,4)+' × '+N(v.qty)+' = '+M(make)+'.','Buy = '+(bf?M(bf)+' + ':'')+M(bp,4)+' × '+N(v.qty)+' = '+M(buy)+'.'].concat(has(x)&&x>0?['Break-even = ('+M(v.fixed)+' − '+M(bf)+') ÷ ('+M(bp,4)+' − '+M(v.varmake,4)+') = '+N(x,1)+' units. '+(diff>0?'Above it, making is lower.':'Above it, buying is lower.')]:[])};
};
C['moq-planner']=v=>{
  const plan=(m,c)=>{const orders=v.demand/m, hold=m/2*c*v.holdingrate/100, ord=orders*o(v.ordercost);return {m,c,orders,hold,ord,goods:v.demand*c,total:v.demand*c+hold+ord,months:m/v.demand*12};};
  const a=plan(v.moq,v.cost), rows=[['One order covers',N(a.months,1)+' months of demand','main'],['Cash tied up per order',M(v.moq*v.cost)],['Orders per year',N(a.orders,2)],['Whole orders to cover the year',N(ce(a.orders))],['Average stock from ordering',N(v.moq/2)+' units'],['Holding cost per year',M(a.hold)]];
  if(o(v.ordercost))rows.push(['Ordering cost per year',M(a.ord)]);
  if(o(v.shelf))rows.push(['Shelf life check',a.months>v.shelf?'Risk: stock lasts '+N(a.months-v.shelf,1)+' months past shelf life':'Fine: used before '+N(v.shelf)+' months']);
  let table=null;const steps=['Months covered = '+N(v.moq)+' ÷ '+N(v.demand)+' × 12 = '+N(a.months,1)+'.','Holding = '+N(v.moq/2)+' units × '+M(v.cost)+' × '+N(v.holdingrate)+'% = '+M(a.hold)+'.'];
  if(v.compare==='yes'){const b=plan(v.moq2,v.cost2), d=a.total-b.total;rows.push(['Lower yearly cost',Math.abs(d)<0.005?'Equal':(d>0?'Second offer':'First offer')+' by '+M(Math.abs(d))]);steps.push('Yearly cost = goods + holding'+(o(v.ordercost)?' + ordering':'')+'.');
    table={title:'Two offers',head:['','First offer','Second offer'],rows:[['MOQ',N(a.m),N(b.m)],['Unit cost',M(a.c,4),M(b.c,4)],['Goods per year',M(a.goods),M(b.goods)],['Holding per year',M(a.hold),M(b.hold)],['Ordering per year',M(a.ord),M(b.ord)],['Total per year',M(a.total),M(b.total)],['Months covered',N(a.months,1),N(b.months,1)]]};}
  return {rows,steps,table};
};
C['early-payment-discount']=v=>{
  const Y=Number(v.basis)||365, r=v.discount/(100-v.discount), days=v.netdays-v.discdays, simple=r*Y/days*100, eff=(Math.pow(1+r,Y/days)-1)*100, rows=[['Yearly return of paying early',P(simple),'main'],['With compounding',P(eff)],['Days you pay earlier',N(days)]];
  const steps=['Return for '+days+' days = '+N(v.discount,3)+' ÷ '+N(100-v.discount,3)+' = '+P(r*100,3)+'.','Per year = '+P(r*100,3)+' × '+Y+' ÷ '+days+' = '+P(simple)+'.'];
  if(has(v.amount)&&v.amount>0)rows.push(['Discount on this invoice',M(v.amount*v.discount/100)],['Pay early',M(v.amount*(1-v.discount/100))]);
  if(has(v.funds)&&v.funds>0){rows.push(['Compared with '+P(v.funds)+' cost of money',simple>v.funds?'Take the discount':'Keep the cash and pay on the due date']);if(has(v.amount)&&v.amount>0){const cost=v.amount*(1-v.discount/100)*v.funds/100*days/Y,net=v.amount*v.discount/100-cost;rows.push(['Net gain after cost of money',M(net)]);steps.push('Cost of money for '+days+' days = '+M(cost)+'; net gain = '+M(net)+'.');}}
  return {rows,steps};
};
C['cash-conversion-cycle']=v=>{
  let a=v.dio,b=v.dso,c=v.dpo,steps=[];const D=Number(v.period)||365, amt=v.mode==='amounts';
  if(amt){a=v.inv/v.cogs*D;b=v.rec/v.revenue*D;c=v.pay/v.cogs*D;steps=['DIO = '+M(v.inv)+' ÷ '+M(v.cogs)+' × '+D+' = '+N(a,1)+' days.','DSO = '+M(v.rec)+' ÷ '+M(v.revenue)+' × '+D+' = '+N(b,1)+' days.','DPO = '+M(v.pay)+' ÷ '+M(v.cogs)+' × '+D+' = '+N(c,1)+' days.'];}
  const ccc=a+b-c, rows=[['Cash conversion cycle',N(ccc,1)+' days','main'],['Operating cycle (DIO + DSO)',N(a+b,1)+' days']];
  if(amt)rows.push(['DIO / DSO / DPO',N(a,1)+' / '+N(b,1)+' / '+N(c,1)+' days'],['Cash released by one day less',M(v.cogs/D)]);
  rows.push(['Meaning',ccc<0?'You collect cash before you pay suppliers':'You fund about '+N(ccc,0)+' days of operations']);
  return {rows,steps:steps.concat(['Cycle = '+N(a,1)+' + '+N(b,1)+' − '+N(c,1)+' = '+N(ccc,1)+' days.'])};
};

/* ==================== Warehouse ==================== */
C['warehouse-cost-per-pallet']=v=>{
  const pos=v.monthlycost/v.positions, per=v.monthlycost/v.pallets+v.handling, rows=[['Cost per pallet handled',M(per),'main'],['Space cost per position per month',M(pos)],['Handling cost per pallet',M(v.handling)],['Pallets handled per position',N(v.pallets/v.positions,2)]];
  const steps=['Per position = '+M(v.monthlycost)+' ÷ '+N(v.positions)+' = '+M(pos)+'.','Per pallet handled = '+M(v.monthlycost)+' ÷ '+N(v.pallets)+' + '+M(v.handling)+' = '+M(per)+'.'];
  if(has(v.stored)&&v.stored>0){rows.push(['Occupancy',P(v.stored/v.positions*100)],['Cost per stored pallet per month',M(v.monthlycost/v.stored)],['Average stay',N(v.stored/v.pallets*30.4,0)+' days']);
    if(has(v.tplstore)){const own=v.monthlycost+v.handling*v.pallets, tpl=v.tplstore*v.stored+o(v.tplhandling)*v.pallets;rows.push(['Own warehouse per month',M(own)],['3PL per month',M(tpl)],['Lower cost',Math.abs(own-tpl)<0.005?'Equal':(own<tpl?'Own warehouse':'3PL')+' by '+M(Math.abs(own-tpl))]);steps.push('3PL = '+M(v.tplstore)+' × '+N(v.stored)+' stored + '+M(o(v.tplhandling))+' × '+N(v.pallets)+' handled = '+M(tpl)+'.');}}
  return {rows,warn:has(v.stored)&&v.stored>v.positions?'Average stored pallets is higher than the number of positions. Check the two numbers.':'',steps};
};
C['rack-capacity']=v=>{
  const lev=v.levels+(v.floor==='yes'?1:0), total=v.bays*lev*v.perlevel, use=fl(total*v.utilization/100), rows=[['Usable pallet positions',N(use),'main'],['Total positions',N(total)],['Positions per bay',N(lev*v.perlevel)]], steps=['Total = '+N(v.bays)+' bays × '+N(lev)+' levels × '+N(v.perlevel)+' = '+N(total)+'.','Usable = '+N(total)+' × '+N(v.utilization)+'% = '+N(use)+'.'];let warn='';
  if(has(v.need)&&v.need>0){const per=lev*v.perlevel*v.utilization/100, bays=per>0?ce(v.need/per):NaN;rows.push(['For '+N(v.need)+' pallets',use>=v.need?'Enough, '+N(use-v.need)+' spare':'Short by '+N(v.need-use)],['Bays needed',has(bays)?N(bays):'—']);}
  if(has(v.palletkg)&&has(v.beamkg)&&v.beamkg>0){const load=v.palletkg*v.perlevel;rows.push(['Load per level',N(load)+' of '+N(v.beamkg)+' kg ('+P(load/v.beamkg*100,0)+')']);if(load>v.beamkg)warn='The pallet weight is above the rated load for one beam level. Do not load it like this.';}
  return {rows,steps,warn};
};

/* ==================== Data & documents ==================== */
C['business-day-lead-time']=v=>{
  const start=isoDate(v.start,'Start date'), off={satsun:[6,0],frisat:[5,6],sun:[0],none:[]}[v.weekend]||[6,0];
  const hol=new Set(String(v.holidays||'').split(/[\s,;]+/).filter(Boolean).map(x=>ymd(isoDate(x,'Holiday "'+x+'"'))));
  const works=d=>!off.includes(d.getUTCDay())&&!hol.has(ymd(d)), names=off.length?'Days off: '+off.map(i=>DAYS[i]).join(' and '):'No weekly day off';let skipped=0;
  const note=names+(hol.size?', plus '+plural(hol.size,'holiday')+' you entered':'')+'.', d=new Date(start);
  if(v.mode==='count'){
    const end=isoDate(v.end,'End date');if(end<start)throw new Error('The end date is before the start date.');if((end-start)/DAY>36600)throw new Error('Choose dates less than 100 years apart.');
    let n=v.include==='yes'&&works(start)?1:0;while(d<end){d.setUTCDate(d.getUTCDate()+1);if(works(d))n++;}
    const cal=Math.round((end-start)/DAY);return {rows:[['Business days',N(n),'main'],['Calendar days',N(cal)],['From',longDate(start)],['To',longDate(end)]],steps:[note,(v.include==='yes'?'The start day is counted':'The start day is not counted')+'; the end day is counted if it is a working day.']};
  }
  const dir=v.mode==='sub'?-1:1;let left=v.days;if(left>20000)throw new Error('Use 20,000 business days or fewer.');
  if(v.include==='yes'&&left>0&&works(d))left--;
  while(left>0){d.setUTCDate(d.getUTCDate()+dir);if(works(d))left--;else skipped++;}
  return {rows:[[dir>0?'Due date':'Latest start date',longDate(d),'main'],['Business days',N(v.days)],['Calendar days',N(Math.abs(Math.round((d-start)/DAY)))],['Days off skipped',N(skipped)]],steps:[note,(v.include==='yes'?'The start day counts as day 1 when it is a working day':'Counting starts on the next day')+'.',(dir>0?'Moved forward ':'Moved back ')+plural(v.days,'business day')+' from '+longDate(start)+'.']};
};
const GTIN={8:'GTIN-8 (EAN-8)',12:'UPC-A (GTIN-12)',13:'EAN-13 (GTIN-13)',14:'GTIN-14 (carton code)',18:'SSCC-18 (pallet / logistic unit)'};
C['gtin-check-digit']=v=>{
  const s=String(v.digits||'').replace(/[\s-]/g,'');if(!/^\d+$/.test(s))throw new Error('Enter digits only.');
  const verify=v.mode==='verify', len=s.length+(verify?0:1);
  if(!GTIN[len])throw new Error(verify?'A full code has 8, 12, 13, 14 or 18 digits. You entered '+s.length+'.':'Without the check digit a code has 7, 11, 12, 13 or 17 digits. You entered '+s.length+'.'+(GTIN[s.length]?' If this is already a full code, choose "Check a full code".':''));
  const body=verify?s.slice(0,-1):s;let sum=0;body.split('').reverse().forEach((c,i)=>{sum+=Number(c)*(i%2?1:3);});const cd=(10-sum%10)%10, ok=Number(s.slice(-1))===cd;
  const steps=['From right to left, multiply the digits by 3, 1, 3, 1… and add them: '+sum+'.','Check digit = the number that brings '+sum+' up to the next multiple of 10 = '+cd+'.'];
  return verify?{rows:[['Result',ok?'Valid':'Not valid','main'],['Code type',GTIN[len]],['Check digit in the code',s.slice(-1)],['Check digit should be',String(cd)]].concat(ok?[]:[['Code with the right check digit',body+cd]]),steps}:{rows:[['Full code',body+cd,'main'],['Check digit',String(cd)],['Code type',GTIN[len]]],steps};
};
C['container-validator']=v=>{
  const vals={};let n=10;for(let i=0;i<26;i++){if(n%11===0)n++;vals[String.fromCharCode(65+i)]=n++;}
  const list=String(v.number||'').toUpperCase().split(/[\n,;]+/).map(s=>s.replace(/[\s\-./]/g,'')).filter(Boolean);if(!list.length)throw new Error('Enter a container number.');if(list.length>500)throw new Error('Check up to 500 numbers at a time.');
  const type={U:'freight container',J:'detachable equipment',Z:'trailer or chassis'};
  const R=list.map(s=>{const m=/^([A-Z]{3})([UJZ])(\d{6})(\d?)$/.exec(s);if(!m)return {s,res:'Wrong format',cd:'',why:'Needs 3 letters, then U, J or Z, then 6 digits and 1 check digit.'};let sum=0;for(let i=0;i<10;i++)sum+=(/\d/.test(s[i])?Number(s[i]):vals[s[i]])*2**i;const cd=sum%11%10;return {s,m,sum,cd,res:m[4]===''?'Check digit missing':(Number(m[4])===cd?'Valid':'Check digit is wrong')};});
  if(R.length===1){const r=R[0];if(!r.m)throw new Error('"'+r.s+'" is not a container number. '+r.why);
    return {rows:[['Result',r.res==='Valid'?'Valid':r.res,'main'],['Correct number',r.m[1]+r.m[2]+' '+r.m[3]+' '+r.cd],['Owner code',r.m[1]],['Type',type[r.m[2]]],['Check digit given',r.m[4]===''?'None':r.m[4]],['Check digit should be',String(r.cd)]],steps:['Letters become numbers (A=10, B=12 … Z=38), and each position is multiplied by 1, 2, 4, 8 … 512.','Sum = '+N(r.sum)+'. Remainder after dividing by 11 = '+(r.sum%11)+(r.sum%11===10?', which is written as 0':'')+'.']};}
  const ok=R.filter(r=>r.res==='Valid').length;
  return {rows:[['Valid numbers',ok+' of '+R.length,'main'],['To check',N(R.length-ok)]],steps:['Every number is checked for format and for the ISO 6346 check digit.'],table:{title:'Results',head:['Number','Result','Correct check digit'],rows:R.map(r=>[r.s,r.res,String(r.cd)])}};
};

window.CALC=C;
window.FK_CALC={CURRENCIES,money:M,num:N,setCurrency:c=>{cur=CURRENCIES[c]||CURRENCIES.USD;},familyOf};
})();
