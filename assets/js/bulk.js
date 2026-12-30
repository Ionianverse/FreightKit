/* Bulk Calculator: one row of an Excel/CSV file = one calculation.
   It reads the form of the chosen calculator page (tools/<slug>/) and runs the same checks and
   formulas (validateForm and CALC), so bulk and single answers cannot differ. Uses helpers from app.js. */
(()=>{
'use strict';
const $=id=>document.getElementById(id), MAX_ROWS=20000, MAX_MB=20, SHOW=200;

/* ---------- settings per calculator ----------
   same: fields that are normally equal for every row    skip: fields not offered    sum: results that can be added up
   group: rows of one shipment can be joined             span: one field read from several columns
   label: fixed names for results whose name changes      inner: use the number in brackets */
const CFG={
 'volumetric-weight':{same:['customdiv'],skip:['more'],group:true,sum:['Chargeable weight','Volumetric weight','Actual weight','Total volume','Cartons']},
 'cbm-calculator':{skip:['more'],group:true,sum:['Total volume','In cubic feet','Total cartons','Total weight']},
 'container-load':{same:['maxh','bl','bw','bh','payload']},
 'cartons-per-pallet':{same:['pl','pw','maxh','palletheight','overhang','maxload','palletwt']},
 'freight-class':{sum:['Total volume','Total weight'],label:[[/^To reach class.*/,'To reach the next lower class']]},
 'demurrage-detention':{same:['free','dem','demtiers','detfree','det','dettiers'],sum:['Total charge','Demurrage','Detention']},
 'freight-cost-per-kg':{},
 'air-vs-sea':{sum:['Air freight total','Sea freight total']},
 'lcl-vs-fcl':{same:['lclrate','lclmin','lclfixed','fclrate','fclfixed','usable'],sum:['LCL total','FCL total']},
 'cargo-insurance':{same:['rate','addpct','minprem','taxrate'],sum:['Premium','Insured value']},
 'parcel-dim-weight':{same:['customdiv'],label:[[/^Total for .*/,'Billable weight, all parcels']],sum:['Billable weight, all parcels']},
 'shipment-consolidation':{sum:['Saving','Separate shipments','Consolidated total']},
 'transport-cost-per-delivery':{same:['fuelprice','kmperl'],sum:['Total monthly cost']},
 'shipment-co2':{same:['factor','factor2','factor3'],inner:['Estimated CO₂'],sum:['Estimated CO₂']},
 'landed-cost':{same:['taxrate','margin'],sum:['Total landed cost','Duty']},
 'customs-duty-estimator':{same:['vatrate','clearance'],sum:['Duty, tax and fees to pay','Customs value','Duty','Import VAT / GST','Clearance fee']},
 'unit-converter':{label:[[/.*/,'Converted value']]},
 'eoq':{same:['ordercost','holdpct'],sum:['Ordering cost per year','Holding cost per year','Total per year']},
 'carrying-cost':{same:['rate','capital','storage','insur','risk'],sum:['Cost per year','Cost per month','Cost per day']},
 'demand-forecast':{same:['periods','alpha','ahead','season','weights'],span:'history'},
 'supplier-scorecard':{same:['wq','wd','wp','ws']},
 'tco':{same:['years','infl','disc'],sum:['Total cost of ownership']},
 'make-vs-buy':{label:[[/^Lower cost at .*/,'Lower cost']],sum:['Total to make','Total to buy']},
 'rfq-comparison':{same:['dayvalue'],label:[[/^Difference on .*/,'Difference on the quantity']]},
 'moq-planner':{same:['holdingrate','ordercost'],sum:['Cash tied up per order','Holding cost per year']},
 'min-max':{same:['review']},
 'early-payment-discount':{same:['funds']},
 'warehouse-cost-per-pallet':{},
 'rack-capacity':{same:['utilization'],sum:['Usable pallet positions','Total positions']},
 'business-day-lead-time':{same:['holidays']},
 'otif-fill-rate':{same:['target'],sum:['Orders that missed']}
};
const cfg=slug=>CFG[slug]||{};

/* Other names people use for a column (after units and signs are removed). */
const ALIAS={
 length:['l','len','cartonlength','boxlength'],width:['w','breadth','cartonwidth','boxwidth'],height:['h','cartonheight','boxheight'],
 cl:['l','len','length'],cw:['w','breadth','width'],ch:['h','height'],
 qty:['quantity','cartons','ctns','ctn','boxes','pcs','pieces','noofcartons','noofpackages','packages','orderqty','parcels'],
 actual:['actualweight','grossweight','grosswt','gw','weight','wt','totalweight'],weight:['grossweight','grosswt','gw','wt','chargeableweight'],wteach:['weightpercarton','cartonweight','unitweight'],
 cost:['freight','freightcost','unitcost','price','unitprice'],value:['cargovalue','goodsvalue','invoicevalue','amount'],product:['productcost','goodsvalue','invoicevalue','value'],units:['qty','quantity','pcs'],
 freight:['freightcost'],insurance:['insurancecost'],dutyrate:['duty','bcd','basicduty'],cbm:['volume','totalcbm'],
 demand:['annualdemand','yearlydemand','annualqty','annualusage'],avgdemand:['demand','averagedemand','usage','dailydemand'],lt:['leadtime','leadtimedays','lead'],sd:['stddev','stdev','standarddeviation','demandstddev'],
 onhand:['stock','stockonhand','onhandqty','currentstock','qtyonhand'],onorder:['openpo','openpoqty','onorderqty','incoming'],inventory:['stock','onhand','stockonhand'],usage:['demand','dailyusage'],safety:['safetystock','ss'],
 moq:['minimumorder','minimumorderquantity'],pack:['packsize','casepack'],used:['days','daysused'],containers:['noofcontainers'],
 digits:['gtin','ean','upc','barcode','code','sscc'],number:['container','containerno','containernumber','containers'],start:['startdate','orderdate','date','from'],end:['enddate','to'],
 orders:['totalorders'],lines:['totallines'],q:['quality'],d:['delivery'],p:['price'],s:['service'],distance:['km','distancekm']
};
const UNIT_WORDS={cm:'cm',cms:'cm',mm:'mm',m:'m',mtr:'m',in:'in',inch:'in',inches:'in',ft:'ft',feet:'ft',kg:'kg',kgs:'kg',lb:'lb',lbs:'lb',t:'t',tonnes:'t',tons:'t',km:'km',mi:'mi'};
const key=x=>String(x??'').toLowerCase().replace(/[^a-z0-9]/g,'');
const words=x=>String(x??'').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
/* "Length (cm)" and "length_cm" → {name:"length", unit:"cm"} */
function headerParts(h){const w=words(h);let unit='';if(w.length>1){const last=UNIT_WORDS[w[w.length-1]];if(last){unit=last;w.pop();}}return {name:w.join(''),unit};}

/* ---------- calculator form as a field list ---------- */
const cache={};
async function load(slug){
 if(cache[slug])return cache[slug];
 const res=await fetch(FK_BASE+'tools/'+slug+'/');if(!res.ok)throw new Error('The calculator could not be loaded. Check your connection and try again.');
 const form=new DOMParser().parseFromString(await res.text(),'text/html').querySelector('form.calc');if(!form||!CALC[slug])throw new Error('This calculator is not available in bulk.');
 addCurrencyControl(form);refreshForm(form);
 const c=cfg(slug),els=[...form.querySelectorAll('input,select,textarea')].filter(e=>e.id&&e.type!=='file'&&!(c.skip||[]).includes(e.id)),names={};
 els.forEach(e=>{const n=fieldName(e);names[n]=(names[n]||0)+1;});
 let heading='';const headOf=new Map();form.querySelectorAll('.fhead,input,select,textarea').forEach(e=>{if(e.matches('.fhead'))heading=e.textContent.trim();else headOf.set(e,heading);});
 const fields=els.map(e=>{
  const label=e.labels?.[0],n=fieldName(e),rules=[];for(let p=e.parentElement;p&&p!==form;p=p.parentElement)if(p.dataset.show)rules.push(p.dataset.show);
  return {id:e.id,el:e,kind:e.tagName==='SELECT'?'select':e.type==='number'?'number':e.type==='date'?'date':'text',label:names[n]>1&&headOf.get(e)?headOf.get(e)+': '+n:n,
   unitEl:label?.querySelector('small:not(.opt)')||null,unitOf:label?.querySelector('[data-u]')?.dataset.u.split(':')[0]||'',opt:/\bopt\b/.test(e.dataset.rule||''),
   hint:e.closest('.field')?.querySelector('.hint')?.textContent||'',rules,needs:[...new Set(rules.join(';').split(/[;|]/).filter(Boolean).map(x=>x.split('=')[0]))],
   options:e.tagName==='SELECT'?[...e.options].map(o=>[o.value,o.textContent.trim()]):null,def:e.value};});
 /* form.reset() does nothing in a document that is not shown, so the start values are kept here. */
 const start=[...form.querySelectorAll('input,select,textarea')].map(e=>[e,e.value]);
 return cache[slug]={slug,form,fields,clear(){start.forEach(([e,v])=>{e.value=v;});},byId:Object.fromEntries(fields.map(f=>[f.id,f])),example:JSON.parse(form.dataset.example||'{}')};
}
const unitText=f=>f.unitEl?f.unitEl.textContent.replace(/^\s*\(|\)\s*$/g,'').trim():'';

/* ---------- reading cells ----------
   A cell is a string, a number, or {v,pct} / {v,date} from Excel. */
const plain=c=>c!==null&&typeof c==='object'?c.v:c, blank=c=>c===undefined||c===null||String(plain(c)).trim()==='';
/* currency in front of a number: "Rs. 500", "USD 45", "₹1,250" */
const MONEY=new RegExp('^(?:rs\\.?|'+Object.keys(FK_CALC.CURRENCIES).filter(c=>c!=='OTHER').join('|')+'|(?:us|ca|a|s|mx)?\\$|cn¥|[₹€£¥])\\s*(?=[-\\d]|\\.\\d)','i');
function numberFrom(cell,f,comma){
 if(cell!==null&&typeof cell==='object'){if(cell.date)throw new Error(f.label+' has a date ('+cell.v+') where a number is needed.');return cell.pct&&/%/.test(f.label+unitText(f))?Number((cell.v*100).toPrecision(12)):cell.v;}
 if(typeof cell==='number')return cell;
 const raw=String(cell).trim(),neg=/^\(.*\)$/.test(raw);let t=raw.replace(/^\(|\)$/g,'').replace(MONEY,'').replace(/\s*%$/,'').replace(/[\s\u00a0'](?=\d{3}\b)/g,'');
 if(comma){if(!/^-?(\d+|\d{1,3}(\.\d{3})+)(,\d+)?$/.test(t))throw new Error(f.label+': "'+raw+'" is not a number.');t=t.replace(/\./g,'').replace(',','.');}
 else{
  if(/^-?\d+,\d{1,2}$|^-?\d+,\d{4,}$/.test(t))throw new Error(f.label+': "'+raw+'" is not clear. If the comma is the decimal sign, change "Numbers are written" to 1.250,50.');
  if(!/^-?(\d+|\d{1,3}(,\d{2,3})*,\d{3})?(\.\d+)?(e[+-]?\d+)?$/i.test(t)||!/\d/.test(t))throw new Error(f.label+': "'+raw+'" is not a number.');t=t.replace(/,/g,'');}
 const n=Number(t);if(!Number.isFinite(n))throw new Error(f.label+': "'+raw+'" is not a number.');return neg?-n:n;
}
const MON=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
function dateFrom(cell,f,order){
 const raw=String(plain(cell)).trim(),z=(y,m,d)=>String(y).padStart(4,'20')+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');let m;
 const ok=t=>{const d=new Date(t+'T00:00:00Z');if(isNaN(d)||d.toISOString().slice(0,10)!==t)throw new Error(f.label+': "'+raw+'" is not a valid date.');return t;};
 if((m=/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T].*)?$/.exec(raw)))return ok(z(m[1],m[2],m[3]));
 if((m=/^(\d{1,2})[-\s/.]([A-Za-z]{3})[a-z]*[-\s/.,]+(\d{4}|\d{2})$/.exec(raw))&&MON.includes(m[2].toLowerCase()))return ok(z(m[3],MON.indexOf(m[2].toLowerCase())+1,m[1]));
 if((m=/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})$/.exec(raw))){if(order==='ymd')throw new Error(f.label+': "'+raw+'" can be read two ways. Choose how dates are written.');return ok(order==='mdy'?z(m[3],m[1],m[2]):z(m[3],m[2],m[1]));}
 throw new Error(f.label+': "'+raw+'" is not a valid date. Use YYYY-MM-DD.');
}
function optionFrom(cell,f){
 const raw=String(plain(cell)).trim(),low=raw.toLowerCase(),L=f.options,find=t=>{const m=L.filter(t);return m.length===1?m[0]:null;};
 const hit=L.find(o=>o[0]===raw)||find(o=>o[0].toLowerCase()===low||o[1].toLowerCase()===low)||(key(raw)?find(o=>key(o[0])===key(raw)||key(o[1])===key(raw)):null)||(key(raw).length>1?find(o=>words(o[1])[0]===low||words(o[1]).includes(low)):null);
 if(!hit)throw new Error(f.label+': "'+raw+'" is not one of the choices ('+L.slice(0,8).map(o=>o[0]).join(', ')+(L.length>8?'…':'')+').');
 return hit[0];
}
function textFrom(cell,f){
 const v=plain(cell);if(typeof v==='number'){if(Math.abs(v)>=1e15)throw new Error(f.label+': Excel keeps only 15 digits of a number, so this code is no longer complete. Format the column as Text and enter it again.');return Number.isInteger(v)?v.toFixed(0):String(v);}
 const t=String(v).trim();if(/^\d(\.\d+)?e\+\d+$/i.test(t))throw new Error(f.label+': "'+t+'" was shortened by Excel. Format the column as Text and enter it again.');return t;
}
/* several columns, oldest first: empty cells before the first value are skipped */
function spanFrom(cells,f,o){const out=[];cells.forEach(c=>{if(blank(c)){if(out.length)out.push(null);}else out.push(numberFrom(c,f,o.comma));});while(out.length&&out[out.length-1]===null)out.pop();if(out.includes(null))throw new Error(f.label+': there is an empty cell between two values. Enter 0 if there was no demand.');return out.join(', ');}

/* ---------- one calculation ----------
   plan: { map:{id: column index | 'same' | 'none' | 'span'}, same:{id:value}, span:[from,to], comma, dates } */
function fillRow(T,row,plan){
 const {form,fields}=T,cellOf=f=>{const m=plan.map[f.id];return typeof m==='number'?row[m]:undefined;},want={},filled=new Set();
 T.clear();
 for(const f of fields)if(f.kind==='select'){const c=cellOf(f);want[f.id]=blank(c)?(plan.same[f.id]??f.def):optionFrom(c,f);f.el.value=want[f.id];}
 for(const f of fields)if(f.el.dataset.fill&&!blank(cellOf(f))){const before=fields.map(x=>x.el.value);fillFrom(form,f.el);let set={};try{set=JSON.parse(f.el.dataset.fill)[f.el.value]||{};}catch(_){}
  Object.keys(set).forEach(id=>filled.add(id));fields.forEach((x,i)=>{if(x.kind==='select'&&x.el.value!==before[i]){if(blank(cellOf(x)))want[x.id]=x.el.value;else x.el.value=want[x.id];}});}
 refreshForm(form);
 for(const f of fields)if(f.kind==='select'&&f.el.value!==want[f.id])throw new Error(f.label+': "'+want[f.id]+'" cannot be used with the other choices in this row.');
 for(const f of fields){if(f.kind==='select'||!isShown(f.el))continue;const m=plan.map[f.id],c=cellOf(f);let v;
  if(m==='span')v=spanFrom(row.slice(plan.span[0],plan.span[1]+1),f,plan);
  else if(blank(c)){if(filled.has(f.id))continue;v=m==='none'?'':String(plan.same[f.id]??'');}
  else v=f.kind==='number'?String(numberFrom(c,f,plan.comma)):f.kind==='date'?dateFrom(c,f,plan.dates):textFrom(c,f);
  f.el.value=v;}
}
function answer(T){const r=runCalc(T.slug,T.form);return {rows:r.rows.map(x=>[resultName(T.slug,x[0]),inner(T.slug,x)]),warn:r.warn||''};}
const resultName=(slug,name)=>{const hit=(cfg(slug).label||[]).find(([re])=>re.test(name));return hit?hit[1]:String(name);};
const inner=(slug,x)=>{const v=String(x[1]);if((cfg(slug).inner||[]).includes(x[0])){const m=/\(([^)]*)\)$/.exec(v);if(m)return m[1];}return v;};

/* Carton lines of one shipment: the first line fills the form, the others go to "More carton sizes". Sizes in cm, weights in kg. */
function groupAnswer(T,lines,plan){
 const {form,slug}=T,vol=slug==='volumetric-weight',CM={mm:0.1,cm:1,m:100,in:2.54,ft:30.48},KG={kg:1,lb:0.45359237},get=id=>form.querySelector('#'+id),num=x=>String(Number(x.toPrecision(14)));
 const L=[];let rule=null,anyWeight=false;
 lines.forEach(({row,no})=>{try{
  fillRow(T,row,plan);const each=vol&&get('acttype').value==='each';let empty=false;
  if(vol&&!each&&get('actual').value===''){empty=true;get('actual').value='0';}
  const errors=validateForm(form);if(errors.length)throw new Error(errors.join(' '));
  const v=readForm(form),c=CM[v.dimunit]||1,k=KG[v.wtunit]||1;if(!empty)anyWeight=true;
  const now=vol?v.divisor+'|'+(v.divisor==='custom'?v.customdiv:'')+'|'+v.round:'';if(rule===null)rule=now;else if(rule!==now)throw new Error('the divisor or rounding is different from the first row of this shipment.');
  L.push({s:[v.length*c,v.width*c,v.height*c].map(num).concat(String(v.qty)),kg:vol?v.actual*k*(each?v.qty:1):v.wteach*k});
 }catch(e){throw new Error('Row '+no+': '+e.message);}});
 if(vol&&!anyWeight)throw new Error('Actual gross weight is empty in every row of this shipment.');
 const set=(id,x)=>{get(id).value=x;},w=l=>Number.isFinite(l.kg)?num(l.kg):'';
 set('dimunit','cm');set('wtunit','kg');['length','width','height','qty'].forEach((id,i)=>set(id,L[0].s[i]));
 if(vol){set('acttype','total');set('actual',num(L.reduce((s,l)=>s+l.kg,0)));}else set('wteach',w(L[0]));
 set('more',L.slice(1).map(l=>l.s.concat(vol||!w(l)?[]:[w(l)]).join(', ')).join('\n'));
 return answer(T);
}

/* ---------- all rows ---------- */
async function run(T,table,plan,progress){
 const rows=[],out=[];table.rows.forEach((row,i)=>{if(row.some(c=>!blank(c)))rows.push({row,no:table.first+i});});
 FK_CALC.setCurrency(plan.same.currency||'USD');
 let jobs=rows.map(r=>({lines:[r]}));
 if(typeof plan.group==='number'){const m=new Map();jobs=[];rows.forEach(r=>{const c=r.row[plan.group],k=blank(c)?null:String(plain(c)).trim();if(k!==null&&m.has(k)){m.get(k).lines.push(r);return;}const j={lines:[r]};jobs.push(j);if(k!==null)m.set(k,j);});}
 let t=performance.now();
 for(let i=0;i<jobs.length;i++){const j=jobs[i],o={no:j.lines.map(l=>l.no),row:j.lines[0].row,rows:[],note:'',error:''};
  try{let a;if(j.lines.length>1)a=groupAnswer(T,j.lines,plan);else{fillRow(T,j.lines[0].row,plan);a=answer(T);}o.rows=a.rows;o.note=a.warn;}catch(e){o.error=(e.list?e.list.join(' '):e.message)||'The calculation failed.';}
  out.push(o);
  if(performance.now()-t>60){if(progress&&progress(i+1,jobs.length)===false)return null;await new Promise(r=>setTimeout(r));t=performance.now();}}
 T.clear();refreshForm(T.form);
 return collect(T.slug,out,rows.length);
}
/* "$1,250.00", "120 kg (264.55 lb)", "8 times" → number and unit */
function split(text){
 text=text.trim().replace(/ out of 100$/,'');const m=/^(-)?((?:[A-Z]{2,3}|[A-Z]{1,2}\$|[A-Z]{2}¥|[$₹€£¥])\s?)?(\d[\d,]*(?:\.\d+)?)(%|\s[^\d(]*)?(?:\([^)]*\))?$/.exec(text);if(!m)return null;
 return {n:Number(m[3].replace(/,/g,''))*(m[1]?-1:1),pre:(m[2]||'').trim(),unit:(m[4]||'').trim()};
}
const ONE=new Set(['unit','day','time','month','pallet','container','pack','carton','order','position','week','year']);
/* Results become columns. A column holds real numbers when every value has the same unit. */
function collect(slug,items,count){
 const cols=[],at=new Map();
 items.forEach(o=>{let last=-1;o.rows.forEach(([n])=>{if(!at.has(n)){cols.splice(last+1,0,n);cols.forEach((c,i)=>at.set(c,i));}last=at.get(n);});});
 const columns=cols.map(name=>{
  const vals=items.map(o=>{const r=o.rows.find(x=>x[0]===name);return r?r[1]:'';}),parts=vals.map(v=>v===''||v==='—'?null:split(v)||false),real=parts.filter(p=>p!==null);
  const unit=p=>ONE.has(p.unit)?p.unit+'s':p.unit,isNum=slug!=='gtin-check-digit'&&slug!=='container-validator'&&real.length>0&&real.every(p=>p&&p.pre===real[0].pre&&unit(p)===unit(real[0]));
  const u=isNum?(real[0].pre||unit(real[0])):'';
  const c={name,head:name+(u&&!(u==='%'&&/%/.test(name))?' ('+u+')':''),num:isNum,vals:isNum?parts.map(p=>p?p.n:''):vals};
  if(isNum&&(cfg(slug).sum||[]).includes(name))c.sum=Number(c.vals.reduce((s,x)=>s+(x===''?0:x),0).toFixed(6));
  return c;});
 return {columns,items,count,bad:items.filter(o=>o.error).length};
}

/* ---------- reading files ---------- */
async function needXlsx(){if(!window.XLSX)await loadScript(FK_BASE+'assets/vendor/sheetjs/xlsx.full.min.js');}
function sheetRows(book,name){
 const ws=book.Sheets[name];if(!ws||!ws['!ref'])return [];const R=XLSX.utils.decode_range(ws['!ref']),d1904=!!book.Workbook?.WBProps?.date1904,out=[];
 for(let r=R.s.r;r<=R.e.r;r++){const row=[];for(let c=R.s.c;c<=R.e.c;c++){const x=ws[XLSX.utils.encode_cell({r,c})];let v='';
   if(x&&x.t==='n'){const z=String(x.z||'');if(XLSX.SSF.is_date(z)){const d=XLSX.SSF.parse_date_code(x.v,{date1904:d1904});v=d?{v:[String(d.y).padStart(4,'0'),String(d.m).padStart(2,'0'),String(d.d).padStart(2,'0')].join('-'),date:true}:x.v;}else v=/%/.test(z)?{v:x.v,pct:true}:x.v;}
   else if(x&&x.t==='e')v=x.w||'#ERROR';else if(x&&x.v!==undefined)v=x.t==='b'?(x.v?'Yes':'No'):String(x.v);
   row.push(v);}out.push(row);}
 out.firstRow=R.s.r+1;return out;
}
function textRows(text){text=text.replace(/^\uFEFF/,'');const first=text.split(/\r?\n/).find(l=>l.trim())||'',n=c=>first.split(c).length-1,sep=['\t',';',','].sort((a,b)=>n(b)-n(a))[0];
 /* parseCSV drops empty lines, so row numbers are kept by filling them with a space */
 return parseCSV(text.replace(/\r\n?/g,'\n').replace(/\n(?=\n)/g,'\n '),sep);}
/* The header is the row, among the first 15, that names the most fields. */
function findHeader(T,all){
 let best=-1,score=0;all.slice(0,15).forEach((r,i)=>{const s=Object.values(guess(T,r).map).filter(m=>typeof m==='number').length;if(s>score){score=s;best=i;}});
 if(best>=0)return best;
 const i=all.findIndex(r=>r.filter(c=>!blank(c)).length>1);return i<0?all.findIndex(r=>r.some(c=>!blank(c))):i;
}
function guess(T,head){
 const H=head.map(h=>({k:key(plain(h)),...headerParts(plain(h))})),used=new Set(),map={},units={};
 const take=(f,test)=>{if(f.id in map)return;const i=H.findIndex((h,i)=>h.k&&!used.has(i)&&test(h));if(i>=0){map[f.id]=i;used.add(i);if(f.unitOf&&H[i].unit)(units[f.unitOf]=units[f.unitOf]||new Set()).add(H[i].unit);}};
 const F=T.fields.filter(f=>f.id!=='currency'),bare=f=>f.label.split(': ').pop();
 F.forEach(f=>take(f,h=>h.k===key(f.label)||h.k===key(f.label+unitText(f))));
 F.forEach(f=>take(f,h=>f.id.length>2&&(h.k===key(f.id)||h.name===key(f.id))));
 F.forEach(f=>take(f,h=>h.name===key(f.label)||h.k===key(bare(f))));
 F.forEach(f=>take(f,h=>(ALIAS[f.id]||[]).some(a=>a===h.name||a===h.k)));
 return {map,units,used};
}

/* ---------- page ---------- */
const S={T:null,file:'',book:null,sheet:'',all:null,head:0,table:null,map:{},same:{},span:[0,0],group:'',result:null,busy:0};
const store={get:s=>safeStorageGet('fk_bulk_'+s,null),set(s,v){try{localStorage.setItem('fk_bulk_'+s,JSON.stringify(v));}catch(_){}},del(s){try{localStorage.removeItem('fk_bulk_'+s);}catch(_){}}};
const colName=i=>{let s='';for(i++;i>0;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s;};
const headText=i=>String(plain(S.table.head[i])??'').trim()||'Column '+colName(i);
const say=(id,html,bad)=>{const e=$(id);e.innerHTML=html?'<div class="'+(bad?'error-box':'bulk-ok')+'"'+(bad?' role="alert"':'')+'>'+html+'</div>':'';};
const title=slug=>$('bulk-calc').querySelector('option[value="'+slug+'"]')?.textContent||slug;

function defaults(){
 const T=S.T,c=cfg(T.slug);S.map={};S.same={};S.span=[0,0];S.group='';
 T.fields.forEach(f=>{const same=f.kind==='select'||(c.same||[]).includes(f.id);S.map[f.id]=f.id===c.span?'span':same?'same':'column';if(same)S.same[f.id]=f.def;});
 try{const cur=localStorage.getItem('fk_currency');if(cur&&T.byId.currency)S.same.currency=cur;}catch(_){}
 const old=store.get(T.slug);if(old&&old.same){T.fields.forEach(f=>{if(typeof old.same[f.id]==='string'&&(!f.options||f.options.some(o=>o[0]===old.same[f.id]))){S.same[f.id]=old.same[f.id];if(S.map[f.id]==='column')S.map[f.id]='same';}});}
}
/* Remember only what the person changed, never what was read from a file. */
function remember(id){const T=S.T,old=store.get(T.slug)?.same||{};old[id]=S.same[id];T.fields.forEach(f=>{if(f.id!==id&&f.id in old&&S.map[f.id]==='same')old[f.id]=S.same[f.id];});store.set(T.slug,{same:old});}
/* Put the shared choices into the calculator form, so conditions and unit names follow them. */
function syncForm(){const {form,fields}=S.T;S.T.clear();fields.forEach(f=>{if(f.kind==='select')f.el.value=S.same[f.id]??f.def;});refreshForm(form);fields.forEach(f=>{if(f.kind==='select'&&S.map[f.id]==='same')S.same[f.id]=f.el.value;});}
const visible=f=>isShown(f.el)||f.needs.some(id=>S.map[id]!=='same');
async function choose(slug){
 say('bulk-file-msg','');$('bulk-map-card').hidden=true;$('bulk-result').hidden=true;S.busy++;S.T=null;S.all=S.table=S.book=S.result=null;$('bulk-file').value='';$('bulk-paste').value='';
 $('bulk-start').hidden=!slug;if(!slug)return;
 try{S.T=await load(slug);}catch(e){say('bulk-file-msg',esc(e.message),true);return;}
 defaults();syncForm();$('bulk-single').href=FK_BASE+'tools/'+slug+'/';drawNeeds();
 try{history.replaceState(null,'',location.pathname+'?calc='+slug);}catch(_){}
}
function templateFields(){return S.T.fields.filter(f=>visible(f)&&S.map[f.id]!=='same'&&S.map[f.id]!=='none');}
function drawNeeds(){
 const F=templateFields(),name=f=>'<li>'+esc(f.label)+(unitText(f)?' <small>('+esc(unitText(f))+')</small>':'')+(f.id===cfg(S.T.slug).span?' <small>one column per period, oldest first</small>':'')+'</li>',need=F.filter(f=>!f.opt),opt=F.filter(f=>f.opt),same=S.T.fields.filter(f=>visible(f)&&S.map[f.id]==='same');
 $('bulk-needs').innerHTML='<div><strong>Needed columns</strong><ul>'+need.map(name).join('')+'</ul></div>'+(opt.length?'<div><strong>Optional columns</strong><ul>'+opt.map(name).join('')+'</ul></div>':'')+(same.length?'<div><strong>Set once for all rows</strong><p class="muted-small">'+same.map(f=>esc(f.label)).join(', ')+'. You can also use a column for any of these.</p></div>':'');
}

/* example rows: the calculator's own example, plus small changes so the rows differ */
function exampleRows(){
 const T=S.T,F=templateFields(),val=f=>T.example[f.id]??f.def,grow=[1,1.2,0.8],whole=f=>/\bint\b/.test(f.el.dataset.rule||'');
 const base=[0,1,2].map(k=>['Example '+(k+1)].concat(F.flatMap(f=>{
  if(f.id===cfg(T.slug).span)return String(val(f)).split(/[\s,]+/).filter(Boolean).map(x=>Math.round(Number(x)*grow[k]));
  let v=val(f);if(f.kind==='number'&&v!==''){v=Number(v);if(k&&T.slug!=='otif-fill-rate'&&/^(qty|weight|actual|value|cost|demand|avgdemand|distance|units|cbm|inventory|days|product)$/.test(f.id))v=whole(f)?Math.max(1,Math.round(v*grow[k])):Number((v*grow[k]).toFixed(2));}return [v];})));
 const head=['Reference'].concat(F.flatMap(f=>f.id===cfg(T.slug).span?String(val(f)).split(/[\s,]+/).filter(Boolean).map((_,i)=>'Period '+(i+1)):[f.label+(unitText(f)?' ('+unitText(f)+')':'')]));
 return {head,rows:base,F};
}
async function template(){
 const btn=$('bulk-template');btn.disabled=true;
 try{await needXlsx();const T=S.T,{head,rows,F}=exampleRows(),wb=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet([head,...rows]);
  ws['!cols']=head.map(h=>({wch:Math.min(34,Math.max(12,h.length+2))}));XLSX.utils.book_append_sheet(wb,ws,'Data');
  const info=[['FreightKit bulk template: '+title(T.slug)],[],['1. Replace the example rows on the Data sheet with your own, one calculation per row.'],['2. Keep the first row with the column names. You can add your own columns; they are kept in the result.'],['3. Go to '+FK_BASE+'tools/bulk-calculator/?calc='+T.slug+' and choose this file.'],[],['Column','Needed?','Unit','What to enter'],['Reference','No','','Your own number or name, to recognise the row'],
   ...F.map(f=>[f.label,f.opt?'No':'Yes',unitText(f),[f.options?'One of: '+f.options.map(o=>o[0]===o[1]?o[0]:o[0]+' = '+o[1]).join('; '):f.kind==='date'?'A date (YYYY-MM-DD)':f.id===cfg(T.slug).span?'One column per period, oldest first':f.kind==='number'?'A number':'Text',f.id===cfg(T.slug).span?'':f.hint].filter(Boolean).join('. ')])];
  const w2=XLSX.utils.aoa_to_sheet(info);w2['!cols']=[{wch:34},{wch:10},{wch:12},{wch:90}];XLSX.utils.book_append_sheet(wb,w2,'How to fill');
  XLSX.writeFile(wb,'freightkit-bulk-'+T.slug+'.xlsx');
 }catch(e){say('bulk-file-msg',esc(e.message),true);}btn.disabled=false;
}

async function openFile(file){
 if(!file||!S.T)return;const run=++S.busy;say('bulk-file-msg','Reading '+esc(file.name)+'…');
 try{if(file.size>MAX_MB*1048576)throw new Error('Please use a file smaller than '+MAX_MB+' MB.');
  if(/\.(xlsx|xlsm|xls)$/i.test(file.name)){await needXlsx();let book;try{book=XLSX.read(await file.arrayBuffer(),{type:'array',cellNF:true});}catch(_){throw new Error('This Excel file could not be read. It may be protected. Save a copy, or save it as CSV, and try again.');}
   if(run!==S.busy)return;S.book=book;S.sheet=book.SheetNames.find(n=>sheetRows(book,n).length>1)||book.SheetNames[0];S.file=file.name;setRows(sheetRows(book,S.sheet));}
  else{const t=await file.text();if(run!==S.busy)return;S.book=null;S.file=file.name;setRows(textRows(t));}
 }catch(e){fail(e);}
}
function fail(e){$('bulk-map-card').hidden=true;$('bulk-result').hidden=true;S.all=S.table=null;say('bulk-file-msg',esc(e.message||'The file could not be read.'),true);}
function setRows(all){if(!all.some(r=>r.some(c=>!blank(c))))throw new Error('No data was found.');S.all=all;S.first=all.firstRow||1;S.head=findHeader(S.T,all);useHeader();}
function useHeader(){
 const all=S.all,h=S.head;let w=0;all.forEach(r=>{for(let i=r.length-1;i>=w;i--)if(!blank(r[i])){w=i+1;break;}});
 const head=Array.from({length:w},(_,i)=>all[h][i]??''),rows=all.slice(h+1).map(r=>Array.from({length:w},(_,i)=>r[i]??''));while(rows.length&&!rows[rows.length-1].some(c=>!blank(c)))rows.pop();
 if(!rows.length)throw new Error('There are column names but no rows under them. Row '+(S.first+h)+' was read as the column names.');
 if(rows.length>MAX_ROWS)throw new Error('This file has '+rows.length.toLocaleString('en-US')+' rows. The limit is '+MAX_ROWS.toLocaleString('en-US')+'; split it into smaller files.');
 S.table={head,rows,first:S.first+h+1};S.result=null;$('bulk-result').hidden=true;
 defaults();const g=guess(S.T,head),notes=[];S.used=g.used;
 S.T.fields.forEach(f=>{if(f.id in g.map&&S.map[f.id]!=='span')S.map[f.id]=g.map[f.id];else if(S.map[f.id]==='column'&&f.opt)S.map[f.id]='none';});
 /* units written in the column names, for example length_in */
 Object.entries(g.units).forEach(([id,set])=>{const f=S.T.byId[id],u=[...set];if(!f||S.map[id]!=='same'||!f.options)return;if(u.length>1){notes.push('Your column names have different units ('+u.join(', ')+'). Use one unit, or add a unit column.');return;}const hit=f.options.find(o=>o[0]===u[0]);if(hit&&S.same[id]!==u[0]){S.same[id]=u[0];notes.push(f.label+' was set to '+u[0]+', from your column names.');}});
 if(cfg(S.T.slug).span){const nums=head.map((_,i)=>!g.used.has(i)&&rows.slice(0,20).some(r=>!blank(r[i]))&&rows.slice(0,20).every(r=>blank(r[i])||(typeof plain(r[i])==='number'&&!r[i].date)||/^[\d.,\s]+$/.test(String(plain(r[i])))));let a=nums.lastIndexOf(true),b=a;while(a>0&&nums[a-1])a--;S.span=[Math.max(0,a),Math.max(0,b)];
  if(a===b&&a>=0)S.map[cfg(S.T.slug).span]=a;}
 if(cfg(S.T.slug).group){const i=head.findIndex((h,i)=>!g.used.has(i)&&/shipment|awb|hawb|bl no|bill|booking|reference|\bref|order|invoice|delivery/i.test(String(plain(h))));if(i>=0){const v=rows.map(r=>r[i]).filter(c=>!blank(c)).map(c=>String(plain(c)).trim());if(new Set(v).size<v.length){S.group=i;notes.push('Rows with the same "'+esc(headText(i))+'" are joined as one shipment. You can change this below.');}}}
 say('bulk-file-msg','<strong>'+esc(S.file)+'</strong>: '+rows.filter(r=>r.some(c=>!blank(c))).length.toLocaleString('en-US')+' rows found.'+notes.map(n=>'<br>'+n).join(''));
 syncForm();drawMap();$('bulk-map-card').hidden=false;
 if(!missing().length)calculate();else $('bulk-map-card').scrollIntoView({behavior:'smooth',block:'start'});
}
const missing=()=>S.T.fields.filter(f=>isShown(f.el)&&!f.opt&&(S.map[f.id]==='column'||(S.map[f.id]==='same'&&String(S.same[f.id]??'').trim()==='')));

function valueInput(f){
 const v=S.same[f.id]??'',a='data-same="'+f.id+'" aria-label="'+esc(f.label)+', value"';
 if(f.options)return '<select '+a+'>'+[...f.el.options].map(o=>'<option value="'+esc(o.value)+'"'+(o.value===v?' selected':'')+(o.disabled?' disabled':'')+'>'+esc(o.textContent)+'</option>').join('')+'</select>';
 return '<input '+a+' type="'+(f.kind==='number'?'number':f.kind==='date'?'date':'text')+'"'+(f.kind==='number'?' step="any" inputmode="decimal"':'')+' value="'+esc(v)+'">';
}
function drawMap(){
 const cols=S.table.head.map((_,i)=>[i,headText(i)]),span=cfg(S.T.slug).span,colOpts=sel=>cols.map(([i,n])=>'<option value="'+i+'"'+(sel===i?' selected':'')+'>'+colName(i)+': '+esc(n.slice(0,50))+'</option>').join(''),F=S.T.fields.filter(visible),miss=new Set(missing().map(f=>f.id));
 $('bulk-map').innerHTML=F.map(f=>{const m=S.map[f.id],col=typeof m==='number',eg=col?S.table.rows.map(r=>r[m]).find(c=>!blank(c)):undefined;
  return '<tr'+(miss.has(f.id)?' class="need"':'')+'><th scope="row">'+esc(f.label)+(unitText(f)?' <small>('+esc(unitText(f))+')</small>':'')+(f.opt?' <small>optional</small>':'')+'</th><td><select data-from="'+f.id+'" aria-label="'+esc(f.label)+', take from">'+
   (m==='column'?'<option value="column" selected>Choose a column…</option>':'')+(f.id===span?'<option value="span"'+(m==='span'?' selected':'')+'>Several columns, one per period</option>':'')+'<option value="same"'+(m==='same'?' selected':'')+'>Same for every row</option>'+(f.opt?'<option value="none"'+(m==='none'?' selected':'')+'>Not used</option>':'')+(f.id==='currency'?'':'<optgroup label="Column in your file">'+colOpts(m)+'</optgroup>')+'</select></td><td>'+
   (m==='same'?valueInput(f):m==='span'?'<div class="bulk-span"><select data-span="0" aria-label="First period column">'+colOpts(S.span[0])+'</select> to <select data-span="1" aria-label="Last period column">'+colOpts(S.span[1])+'</select></div>':col?'<span class="muted-small">First value: '+esc(String(plain(eg)??'empty').slice(0,40))+(f.options?'. Empty cells use: '+esc(f.options.find(o=>o[0]===(S.same[f.id]??f.def))?.[1]||''):String(S.same[f.id]??'')!==''?'. Empty cells use: '+esc(S.same[f.id]):'')+'</span>':'')+'</td></tr>';}).join('');
 const hasDate=F.some(f=>f.kind==='date'&&typeof S.map[f.id]==='number');$('bulk-dates-box').hidden=!hasDate;
 const g=!!cfg(S.T.slug).group;$('bulk-group-box').hidden=!g;if(g)$('bulk-group').innerHTML='<option value="">No, every row is one shipment</option>'+cols.map(([i,n])=>'<option value="'+i+'"'+(S.group===i?' selected':'')+'>Yes, rows with the same '+esc(n.slice(0,50))+'</option>').join('');
 $('bulk-sheet-box').hidden=!(S.book&&S.book.SheetNames.length>1);if(S.book)$('bulk-sheet').innerHTML=S.book.SheetNames.map(n=>'<option'+(n===S.sheet?' selected':'')+'>'+esc(n)+'</option>').join('');
 $('bulk-headrow').value=S.first+S.head;$('bulk-headrow').min=S.first;$('bulk-headrow').max=S.first+S.all.length-2;
 say('bulk-map-msg',miss.size?'Choose a column, or one value for every row, for: <strong>'+F.filter(f=>miss.has(f.id)).map(f=>esc(f.label)).join(', ')+'</strong>.':'',true);
}
function plan(){return {map:{...S.map},same:{...S.same},span:[Math.min(...S.span),Math.max(...S.span)],group:S.group,comma:$('bulk-comma').value==='comma',dates:$('bulk-dates').value};}
async function calculate(){
 if(!S.table)return;syncForm();drawMap();const out=$('bulk-result');if(missing().length){out.hidden=true;$('bulk-map-msg').scrollIntoView({behavior:'smooth',block:'center'});return;}
 const id=++S.busy;out.hidden=false;$('bulk-summary').innerHTML='<p>Calculating…</p>';$('bulk-table').innerHTML='';$('bulk-actions').hidden=true;
 const p=plan(),slug=S.T.slug;
 const r=await run(S.T,S.table,p,(n,all)=>{if(id!==S.busy)return false;$('bulk-summary').innerHTML='<p>Calculated '+n.toLocaleString('en-US')+' of '+all.toLocaleString('en-US')+'…</p>';});
 if(!r||id!==S.busy)return;syncForm();S.result=r;S.plan=p;$('bulk-filter').value='all';drawResult();out.scrollIntoView({behavior:'smooth',block:'start'});
}
const show=x=>typeof x==='number'?x.toLocaleString('en-US',{maximumFractionDigits:6}):String(x);
function drawResult(){
 const R=S.result,n=x=>x.toLocaleString('en-US'),joined=R.items.length!==R.count,card=(a,b,c='')=>'<div class="summary-card'+c+'"><span>'+esc(a)+'</span><strong>'+esc(b)+'</strong></div>';
 $('bulk-summary').innerHTML='<div class="bulk-cards">'+card('Rows read',n(R.count))+(joined?card('Shipments',n(R.items.length)):'')+card('Calculated',n(R.items.length-R.bad))+card('To correct',n(R.bad),R.bad?' bad':'')+R.columns.filter(c=>c.sum!==undefined).map(c=>card('Total '+c.name.replace(/^Total /,'').replace(/^./,x=>/^[A-Z]{2}/.test(c.name)?x:x.toLowerCase())+(c.head!==c.name?c.head.slice(c.name.length):''),show(Number(c.sum.toFixed(3))))).join('')+'</div>'+usedText()+(R.bad?'<p class="muted-small">Rows to correct are not in the totals. The reason is shown next to each one.</p>':'');
 $('bulk-actions').hidden=false;
 const f=$('bulk-filter').value,idx=R.items.map((_,i)=>i).filter(i=>f==='all'||(f==='bad')===!!R.items[i].error),ref=refColumns(),hasNote=R.items.some(o=>o.note);
 $('bulk-table').innerHTML='<div class="table-scroll bulk-scroll"><table class="bulk-table"><thead><tr><th>Row</th>'+ref.map(i=>'<th>'+esc(headText(i))+'</th>').join('')+R.columns.map(c=>'<th'+(c.num?' class="n"':'')+'>'+esc(c.head)+'</th>').join('')+(hasNote?'<th>Note</th>':'')+'</tr></thead><tbody>'+
  idx.slice(0,SHOW).map(i=>{const o=R.items[i],no=o.no.length>4?o.no.slice(0,3).join(', ')+'… ('+o.no.length+')':o.no.join(', ');return '<tr'+(o.error?' class="bad"':'')+'><td>'+no+'</td>'+ref.map(k=>'<td>'+esc(plain(o.row[k])??'')+'</td>').join('')+(o.error?'<td colspan="'+(R.columns.length+(hasNote?1:0)||1)+'">'+esc(o.error)+'</td>':R.columns.map(c=>'<td'+(c.num?' class="n"':'')+'>'+esc(show(c.vals[i]))+'</td>').join('')+(hasNote?'<td>'+esc(o.note)+'</td>':''))+'</tr>';}).join('')+'</tbody></table></div>'+
  (idx.length>SHOW?'<p class="muted-small">The first '+SHOW+' of '+n(idx.length)+' are shown. The download has all of them.</p>':'')+(!idx.length?'<p>No rows here.</p>':'');
}
/* "Used for every row: Size unit: cm · Divisor: 6000" */
function usedText(){const L=S.T.fields.filter(f=>visible(f)&&S.plan.map[f.id]==='same'&&String(S.plan.same[f.id]??'')!=='').map(f=>esc(f.label)+': <strong>'+esc(f.options?.find(o=>o[0]===S.plan.same[f.id])?.[1]??S.plan.same[f.id])+'</strong>');return L.length?'<p class="bulk-used">Used for every row: '+L.join(' · ')+'</p>':'';}
/* on screen: the shipment column or the first column that is not used as an input */
function refColumns(){if(typeof S.plan.group==='number')return [S.plan.group];const used=new Set(Object.values(S.plan.map).filter(m=>typeof m==='number'));if(S.plan.map[cfg(S.T.slug).span]==='span')for(let i=S.plan.span[0];i<=S.plan.span[1];i++)used.add(i);const i=S.table.head.findIndex((_,i)=>!used.has(i));return [i<0?0:i];}
/* your columns + results; joined shipments keep only the shipment column */
function outputRows(){
 const R=S.result,joined=typeof S.plan.group==='number',own=joined?[S.plan.group]:S.table.head.map((_,i)=>i),hasNote=R.items.some(o=>o.note);
 const head=[joined?'Rows in your file':'Row',...own.map(headText),...R.columns.map(c=>c.head),'Status',...(hasNote?['Note']:[])];
 const cell=c=>{if(c!==null&&typeof c==='object')return c.pct?Number((c.v*100).toPrecision(12))+'%':c.v;return c??'';};
 return {head,rows:R.items.map((o,i)=>[joined?o.no.join(', '):o.no[0],...own.map(k=>cell(o.row[k])),...R.columns.map(c=>c.vals[i]),o.error||'OK',...(hasNote?[o.note]:[])])};
}
function settingsRows(){
 const T=S.T,p=S.plan,from=f=>{const m=p.map[f.id];return m==='same'&&String(p.same[f.id]??'')===''?'Left empty':m==='same'?'Same for every row: '+(f.options?.find(o=>o[0]===p.same[f.id])?.[1]??p.same[f.id]??''):m==='none'?'Not used':m==='span'?'Columns '+headText(p.span[0])+' to '+headText(p.span[1]):'Column '+headText(m);};
 return [['Calculator',title(T.slug)],['File',S.file],['Calculated on',new Date().toLocaleString()],['Rows read',S.result.count],['Results',S.result.items.length-S.result.bad],['To correct',S.result.bad],...S.result.columns.filter(c=>c.sum!==undefined).map(c=>['Total: '+c.head,c.sum]),[],['Input','Taken from'],...T.fields.filter(visible).map(f=>[f.label+(unitText(f)?' ('+unitText(f)+')':''),from(f)]),...(typeof p.group==='number'?[['Rows joined by',headText(p.group)]]:[]),[],['Results are estimates, rounded as shown. Confirm rates and rules with your carrier, broker or supplier.']];
}
async function download(kind){
 const {head,rows}=outputRows(),name='freightkit-'+S.T.slug+'-results';
 if(kind==='csv'){downloadText(name+'.csv',[head,...rows].map(r=>r.map(csvEscape).join(',')).join('\r\n'));return;}
 try{await needXlsx();const wb=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet([head,...rows]);ws['!cols']=head.map((h,i)=>({wch:Math.min(45,Math.max(8,String(h).length+2,...rows.slice(0,200).map(r=>String(r[i]??'').length+1)))}));ws['!autofilter']={ref:XLSX.utils.encode_range({s:{r:0,c:0},e:{r:rows.length,c:head.length-1}})};
  XLSX.utils.book_append_sheet(wb,ws,'Results');const s2=XLSX.utils.aoa_to_sheet(settingsRows());s2['!cols']=[{wch:40},{wch:50}];XLSX.utils.book_append_sheet(wb,s2,'Summary and settings');XLSX.writeFile(wb,name+'.xlsx');
 }catch(e){say('bulk-map-msg',esc(e.message),true);}
}

function start(){
 if(!$('bulk-calc'))return;
 $('bulk-calc').addEventListener('change',e=>choose(e.target.value));
 $('bulk-template').addEventListener('click',template);
 $('bulk-file').addEventListener('change',e=>openFile(e.target.files[0]));
 const drop=$('bulk-drop');['dragover','dragleave','drop'].forEach(n=>drop.addEventListener(n,e=>{e.preventDefault();drop.classList.toggle('over',n==='dragover');if(n==='drop'&&e.dataTransfer.files[0])openFile(e.dataTransfer.files[0]);}));
 const text=(t,name)=>{S.busy++;S.book=null;S.file=name;try{setRows(textRows(t));}catch(e){fail(e);}};
 $('bulk-use-paste').addEventListener('click',()=>{const t=$('bulk-paste').value;if(!t.trim()){say('bulk-file-msg','Paste your rows first, with the column names in the first row.',true);return;}text(t,'Pasted rows');});
 $('bulk-example').addEventListener('click',()=>{const {head,rows}=exampleRows();text([head,...rows].map(r=>r.map(x=>'"'+String(x).replace(/"/g,'""')+'"').join(',')).join('\n'),'Example rows');});
 $('bulk-map').addEventListener('change',e=>{const d=e.target.dataset;
  if(d.from){const v=e.target.value;S.map[d.from]=/^\d+$/.test(v)?Number(v):v;if(v==='same'&&S.same[d.from]===undefined)S.same[d.from]=S.T.byId[d.from].opt?'':S.T.byId[d.from].def;}
  else if(d.span)S.span[Number(d.span)]=Number(e.target.value);
  else if(d.same){S.same[d.same]=e.target.value;const f=S.T.byId[d.same];if(d.same==='currency'){try{localStorage.setItem('fk_currency',e.target.value);}catch(_){}}
   if(f.el.dataset.fill){syncForm();const F=S.T.fields,b=F.map(x=>x.el.value);fillFrom(S.T.form,f.el);F.forEach((x,i)=>{if(x.el.value!==b[i]&&S.map[x.id]==='same'){S.same[x.id]=x.el.value;remember(x.id);}});}remember(d.same);}
  syncForm();drawMap();stale();});
 const stale=()=>{if(S.result&&!missing().length)calculateQuiet();else $('bulk-result').hidden=true;};
 let timer;const calculateQuiet=()=>{clearTimeout(timer);timer=setTimeout(async()=>{const id=++S.busy,p=plan(),r=await run(S.T,S.table,p,()=>id===S.busy);if(!r||id!==S.busy)return;syncForm();S.result=r;S.plan=p;$('bulk-result').hidden=false;drawResult();},200);};
 $('bulk-group').addEventListener('change',e=>{S.group=e.target.value===''?'':Number(e.target.value);stale();});
 ['bulk-comma','bulk-dates'].forEach(id=>$(id).addEventListener('change',stale));
 $('bulk-sheet').addEventListener('change',e=>{S.sheet=e.target.value;try{setRows(sheetRows(S.book,S.sheet));}catch(x){say('bulk-map-msg',esc(x.message),true);$('bulk-result').hidden=true;}});
 $('bulk-headrow').addEventListener('change',e=>{const h=Number(e.target.value)-S.first,old=S.head;if(!(h>=0&&h<S.all.length-1)){e.target.value=S.first+S.head;return;}S.head=h;try{useHeader();}catch(x){S.head=old;e.target.value=S.first+old;say('bulk-map-msg',esc(x.message),true);}});
 $('bulk-run').addEventListener('click',calculate);
 $('bulk-reset').addEventListener('click',()=>{store.del(S.T.slug);try{useHeader();}catch(e){fail(e);}});
 $('bulk-filter').addEventListener('change',drawResult);
 $('bulk-xlsx').addEventListener('click',()=>download('xlsx'));$('bulk-csv').addEventListener('click',()=>download('csv'));
 $('bulk-copy').addEventListener('click',e=>{const {head,rows}=outputRows(),safe=x=>typeof x==='number'?x:String(x).replace(/[\t\r\n]+/g,' ').replace(/^(?=[=+@])/,"'");copyText([head,...rows].map(r=>r.map(safe).join('\t')).join('\n'),e.target);});
 const q=new URLSearchParams(location.search).get('calc');if(q&&$('bulk-calc').querySelector('option[value="'+CSS.escape(q)+'"]'))$('bulk-calc').value=q;
 choose($('bulk-calc').value);
}
start();
window.FK_BULK={load,run,guess,textRows,sheetRows,numberFrom,dateFrom,optionFrom,split,choose,S,exampleRows,outputRows,template};
})();
