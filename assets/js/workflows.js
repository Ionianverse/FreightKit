/* Late orders report. Files are read in the browser and never uploaded. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const safeCsv=value=>{let s=String(value??'');const numeric=typeof value==='number'&&Number.isFinite(value);if(!numeric&&/^[=+@\-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
 function download(name,rows){const blob=new Blob(['\ufeff',rows.map(row=>row.map(safeCsv).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
 function parseCsv(text){text=String(text||'').replace(/^\uFEFF/,'');const rows=[];let row=[],cell='',quoted=false,closed=false;for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;continue;}if(closed&&c!==','&&c!=='\r'&&c!=='\n'&&c!==' '&&c!=='\t')throw Error('Unexpected character after a quoted field near character '+(i+1)+'.');if(c==='"'){if(cell.length)throw Error('A quote appears inside an unquoted field near character '+(i+1)+'.');quoted=true;closed=false;}else if(c===','){row.push(cell.trim());cell='';closed=false;}else if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell.trim());if(row.some(v=>v!==''))rows.push(row);row=[];cell='';closed=false;}else{cell+=c;if(c!==' '&&c!=='\t')closed=false;}}if(quoted)throw Error('A quoted field is not closed.');if(cell!==''||row.length){row.push(cell.trim());if(row.some(v=>v!==''))rows.push(row);}if(rows.length<2)throw Error('The CSV needs a header row and at least one data row.');const headers=rows[0].map(x=>x.replace(/^\uFEFF/,'').trim());if(headers.some(x=>!x))throw Error('Every CSV column needs a header.');const normalized=headers.map(x=>x.toLowerCase());if(new Set(normalized).size!==normalized.length)throw Error('The CSV has duplicate column names. Rename the duplicate headers and upload it again.');const bad=rows.slice(1).findIndex(r=>r.length!==headers.length);if(bad>=0)throw Error('Row '+(bad+2)+' has '+rows[bad+1].length+' columns; expected '+headers.length+'.');return {headers,rows:rows.slice(1)};} async function readCsv(file){if(!file)throw Error('Choose a file first.');if(file.size>10*1024*1024)throw Error('Please use a file smaller than 10 MB.');if(/\.xlsx?$/i.test(file.name))return parseCsv(await excelToCsv(file));const text=await file.text(),first=text.split(/\r?\n/)[0],count=c=>first.split(c).length-1;const sep=[',',';','\t'].sort((a,b)=>count(b)-count(a))[0];return parseCsv(sep===','?text:toCsv(text.split(/\r?\n/).filter(l=>l.trim()).map(l=>l.split(sep).map(c=>c.trim().replace(/^"(.*)"$/,'$1').replace(/""/g,'"')))));}
 const toCsv=rows=>rows.map(r=>r.map(c=>'"'+String(c??'').replace(/"/g,'""')+'"').join(',')).join('\n');
 /* First sheet of an Excel file; dates become YYYY-MM-DD. SheetJS is loaded only when needed. */
 async function excelToCsv(file){if(!window.XLSX)await new Promise((ok,no)=>{const s=document.createElement('script');s.src=(window.FK_BASE_URL||'/')+'assets/vendor/sheetjs/xlsx.full.min.js';s.onload=ok;s.onerror=()=>no(Error('The Excel reader could not be loaded. Save the file as CSV and try again.'));document.head.appendChild(s);});
  let book;try{book=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:true});}catch(_){throw Error('This Excel file could not be read. Save it as CSV and try again.');}
  const day=d=>{const x=new Date(+d+60000);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');};
  const rows=XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]],{header:1,raw:true,defval:''}).map(r=>r.map(c=>c instanceof Date?day(c):c)).filter(r=>r.some(c=>String(c).trim()));if(!rows.length)throw Error('The first sheet is empty.');
  let n=rows[0].length;while(n&&!String(rows[0][n-1]).trim())n--;return toCsv(rows.map(r=>Array.from({length:n},(_,i)=>r[i]??'')));}
 function normalize(s){return String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');}
 function mapUI(host,headers,fields){const available=headers.map((h,i)=>({h,i,key:normalize(h)}));host.innerHTML=fields.map(f=>{const aliases=f.aliases.map(normalize);let best=available.find(x=>aliases.includes(x.key));if(!best)best=available.find(x=>aliases.some(a=>a.length>3&&(x.key.includes(a)||a.includes(x.key))));return '<div class="field"><label for="map-'+host.id+'-'+f.key+'">'+esc(f.label)+(f.required?' <span aria-hidden="true">*</span>':' <span class="muted-small">(optional)</span>')+'</label><select id="map-'+host.id+'-'+f.key+'" data-map="'+f.key+'"><option value="">Choose a column</option>'+headers.map((h,i)=>'<option value="'+i+'" '+(best?.i===i?'selected':'')+'>'+esc(h)+'</option>').join('')+'</select></div>';}).join('');}
 function selectedMap(host,fields){const out={};for(const f of fields){const el=host.querySelector('[data-map="'+f.key+'"]');out[f.key]=el&&el.value!==''?Number(el.value):null;if(f.required&&out[f.key]===null)throw Error('Choose a column for “'+f.label+'”.');}return out;}
 function fieldValue(row,map,key){const index=map[key];return index===null||index===undefined?'':String(row[index]??'').trim();}
 function numberValue(value,label,rowNo){if(value==='')throw Error('Row '+rowNo+': '+label+' is blank.');const n=Number(value.replace(/,/g,''));if(!Number.isFinite(n))throw Error('Row '+rowNo+': '+label+' must be a number.');return n;}
 function dateText(ms){return ms===null?'':new Date(ms).toISOString().slice(0,10);}
 function showError(out,message){if(!out)return;out.innerHTML='<div class="error-box" role="alert"><strong>Check the file or column mapping:</strong><p>'+esc(message)+'</p></div>';out.hidden=false;}
 const poFields=[{key:'po',label:'PO number / reference',required:true,aliases:['po_number','po','purchase_order','purchase_order_number','order_number']},{key:'supplier',label:'Supplier',required:false,aliases:['supplier','vendor','supplier_name']},{key:'sku',label:'SKU / item',required:false,aliases:['sku','item','item_number','product_code']},{key:'ordered',label:'Quantity ordered',required:true,aliases:['qty_ordered','quantity_ordered','ordered_qty','order_qty']},{key:'received',label:'Quantity received',required:true,aliases:['qty_received','quantity_received','received_qty']},{key:'promised',label:'Promised date',required:true,aliases:['promised_date','due_date','expected_date','need_by_date','delivery_date','required_date']},{key:'eta',label:'Latest ETA',required:false,aliases:['eta','latest_eta','arrival_date']},{key:'status',label:'PO status',required:false,aliases:['status','po_status']},{key:'owner',label:'Buyer / owner',required:false,aliases:['buyer','owner','action_owner']}];
 const shipmentFields=[{key:'po',label:'PO number / reference',required:true,aliases:['po_number','po','purchase_order','purchase_order_number','order_number']},{key:'eta',label:'Latest ETA',required:false,aliases:['eta','latest_eta','arrival_date']},{key:'milestone',label:'Current milestone',required:false,aliases:['current_milestone','milestone','status']},{key:'exception',label:'Exception note',required:false,aliases:['exception','exception_note','issue']},{key:'notes',label:'Notes',required:false,aliases:['notes','comment']}];
 /* 2026-05-12, 12/05/2026, 12.5.26 or 12-May-2026. The order of day and month is worked out from the whole column. */
 const MONTHS=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
 function dateReader(values,order){
  if(order==='auto'){let day=false,month=false;values.forEach(v=>{const m=String(v).trim().match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-]\d{2,4}/);if(m){if(+m[1]>12)day=true;if(+m[2]>12)month=true;}});order=day&&!month?'dmy':month&&!day?'mdy':'';}
  let guessed=false;
  const read=(value,label,rowNo)=>{
   const v=String(value||'').trim();if(!v)return null;let y,m,d,x;
   if((x=v.match(/^(\d{4})[\-\/.](\d{1,2})[\-\/.](\d{1,2})(?:[T ].*)?$/))){y=+x[1];m=+x[2];d=+x[3];}
   else if((x=v.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})(?:[T ].*)?$/))){if(!order)guessed=true;const us=order==='mdy';m=+x[us?1:2];d=+x[us?2:1];y=+x[3];}
   else if((x=v.match(/^(\d{1,2})[\s\-]([A-Za-z]{3})[a-z]*[\s\-,]+(\d{2,4})$/))){d=+x[1];m=MONTHS.indexOf(x[2].toLowerCase())+1;y=+x[3];}
   else if((x=v.match(/^([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})$/))){d=+x[2];m=MONTHS.indexOf(x[1].toLowerCase())+1;y=+x[3];}
   if(y<100)y+=2000;const t=Date.UTC(y,m-1,d),c=new Date(t);
   if(!y||c.getUTCMonth()!==m-1||c.getUTCDate()!==d)throw Error('Row '+rowNo+': “'+v+'” is not a date we can read ('+label+'). Use a form like 2026-05-31.');
   return t;
  };
  return {read,guessed:()=>guessed};
 }
 const DAY=86400000,loaded={po:null,shipment:null};
 /* Order of importance; the first match gives the line its group */
 const GROUPS=[
  ['Overdue','risk','The date has passed and the goods are not here.'],
  ['Shipment problem','risk','The shipment file has a problem note for this order.'],
  ['Late against promise','review','A new date is given, but it is after the promised date.'],
  ['No ETA','review','The order is open and nobody gave an arrival date.'],
  ['Check quantity','risk','More was received than ordered, or a closed order still has open pieces.'],
  ['On track','ok','The expected date is on time.'],
  ['Received','ok','Everything was received.']
 ];
 const RANK=Object.fromEntries(GROUPS.map((g,i)=>[g[0],i])),TONE=Object.fromEntries(GROUPS.map(g=>[g[0],g[1]]));
 const count=(n,one,many)=>n+' '+(n===1?one:many||one+'s');

 function build(){
  if(!loaded.po)throw Error('Add your order file first.');
  const pm=selectedMap($('po-mapping'),poFields),sm=loaded.shipment?selectedMap($('shipment-mapping'),shipmentFields):null,order=$('date-order').value;
  const all=[];loaded.po.rows.forEach(r=>all.push(fieldValue(r,pm,'promised'),fieldValue(r,pm,'eta')));
  const poDate=dateReader(all,order),shDate=dateReader(sm?loaded.shipment.rows.map(r=>fieldValue(r,sm,'eta')):[],order);
  const asOf=dateReader([],'dmy').read($('as-of-date').value,'review date',1);if(asOf===null)throw Error('Choose a review date.');
  const ships=new Map();
  if(sm)loaded.shipment.rows.forEach((row,i)=>{const key=normalize(fieldValue(row,sm,'po'));if(!key)return;const list=ships.get(key)||[];list.push({eta:shDate.read(fieldValue(row,sm,'eta'),'shipment ETA',i+2),milestone:fieldValue(row,sm,'milestone'),problem:fieldValue(row,sm,'exception'),notes:fieldValue(row,sm,'notes')});ships.set(key,list);});
  const recs=[];
  loaded.po.rows.forEach((row,i)=>{
   if(!row.some(x=>String(x).trim()))return;const n=i+2,po=fieldValue(row,pm,'po');if(!po)throw Error('Row '+n+': the PO number is empty.');
   const ordered=numberValue(fieldValue(row,pm,'ordered'),'quantity ordered',n),got=fieldValue(row,pm,'received'),received=got===''?0:numberValue(got,'quantity received',n);
   if(ordered<0||received<0)throw Error('Row '+n+': a quantity cannot be negative.');
   const promised=poDate.read(fieldValue(row,pm,'promised'),'promised date',n);if(promised===null)throw Error('Row '+n+': the promised date is empty.');
   const match=ships.get(normalize(po))||[],bad=match.find(x=>x.problem&&!/^(none|no|false|n\/a|-)$/i.test(x.problem)),sh=bad||match[0]||{};
   const etas=match.map(x=>x.eta).filter(x=>x!==null&&x!==undefined),eta=etas.length?Math.max(...etas):poDate.read(fieldValue(row,pm,'eta'),'ETA',n);
   const open=Math.max(0,ordered-received),closed=/^(closed|cancel)/i.test(fieldValue(row,pm,'status'));
   const group=received>ordered||(open&&closed)?'Check quantity':!open?'Received':bad?'Shipment problem':(eta===null?promised:eta)<asOf?'Overdue':eta===null?'No ETA':eta>promised?'Late against promise':'On track';
   const live=open>0&&!closed,late=live?Math.max(0,Math.round(((eta===null?asOf:Math.max(eta,asOf))-promised)/DAY)):0;
   const next=group==='Overdue'?(eta===null?'Ask for a new date today':'The ETA has passed. Ask where the goods are'):group==='No ETA'?'Ask for a confirmed ETA':group==='Late against promise'?'Accept the new date or ask to speed up, and tell the people waiting':group==='Shipment problem'?'Call the forwarder about: '+bad.problem:group==='Check quantity'?(received>ordered?'Received more than ordered. Check the receipt':'Closed with open pieces. Reopen or confirm short'):group==='On track'?'Nothing now':'Close the line';
   recs.push({po,supplier:fieldValue(row,pm,'supplier'),sku:fieldValue(row,pm,'sku'),ordered,received,open,live,promised,eta,late,milestone:sh.milestone||'',problem:bad?bad.problem:'',notes:sh.notes||'',owner:fieldValue(row,pm,'owner'),group,next,many:match.length>1});
  });
  if(!recs.length)throw Error('No order lines were found.');
  recs.sort((a,b)=>RANK[a.group]-RANK[b.group]||b.late-a.late||a.promised-b.promised);
  return {recs,asOf,guessed:poDate.guessed()||shDate.guessed(),noMatch:sm?[...ships.keys()].filter(k=>!recs.some(r=>normalize(r.po)===k)).length:0};
 }
 const bars=(title,rows,tone)=>{const top=Math.max(...rows.map(r=>r[1]),1);return '<div class="card viz"><h3>'+esc(title)+'</h3><div class="vbars">'+rows.map(r=>'<div class="vbar"><span class="vlab">'+esc(r[0])+'</span><span class="vtrack"><i style="width:'+Math.max(1,r[1]/top*100).toFixed(1)+'%;background:'+(r[3]||tone)+'"></i></span><span class="vval">'+esc(r[2])+'</span></div>').join('')+'</div></div>';};
 function report(out){
  const {recs,asOf,guessed,noMatch}=build(),act=recs.filter(r=>RANK[r.group]<5),by=g=>recs.filter(r=>r.group===g).length,live=recs.filter(r=>r.live),lateRecs=live.filter(r=>r.late>0);
  const parts=GROUPS.slice(0,5).map((g,i)=>[by(g[0]),['overdue','with a shipment problem','late against the promise','without an ETA','with a wrong quantity'][i]]).filter(x=>x[0]).map(x=>x[0]+' '+x[1]);
  const suppliers=[...lateRecs.reduce((m,r)=>{const k=r.supplier||'No supplier name',v=m.get(k)||[0,0];v[0]++;v[1]=Math.max(v[1],r.late);return m.set(k,v);},new Map())].sort((a,b)=>b[1][0]-a[1][0]||b[1][1]-a[1][1]).slice(0,6);
  const color={risk:'#f47230',review:'#f2a600',ok:'#00b894'},chips=[['act','Needs action',act.length],['all','All',recs.length],...GROUPS.map(g=>[g[0],g[0],by(g[0])]).filter(x=>x[2])];
  const show={act:r=>RANK[r.group]<5,all:()=>true},first=act.length?'act':'all';
  const names=[...new Set(act.filter(r=>r.live).map(r=>r.supplier))];
  out.innerHTML='<div class="dr-bar"><h2 class="tool-h"><span>3</span>Result</h2><div class="button-row"><button class="btn secondary" type="button" id="export-exceptions">Download CSV</button></div></div>'
   +'<div class="dr-verdict '+(act.length?'up':'same')+'"><strong>'+(act.length?count(act.length,'order line needs','order lines need')+' action.':'Nothing needs action today.')+'</strong><p>'+esc(parts.length?parts.join(', ')+'.':'All open lines are on time.')+' '+esc(count(live.length,'line'))+' still open on '+dateText(asOf)+'.</p></div>'
   +'<div class="workflow-kpis">'+[['Order lines',recs.length],['Open pieces',live.reduce((s,r)=>s+r.open,0).toLocaleString()],['Lines after the promised date',lateRecs.length],['Longest delay',lateRecs.length?count(Math.max(...lateRecs.map(r=>r.late)),'day'):'none']].map(k=>'<div class="card"><span class="muted-small">'+esc(k[0])+'</span><strong>'+esc(k[1])+'</strong></div>').join('')+'</div>'
   +(guessed?'<p class="plain-warn">⚠ Dates like 05/06/2026 can be read two ways. They were read as day/month. Change “Dates in the file” above if that is wrong.</p>':'')
   +(noMatch?'<p class="plain-warn">⚠ '+esc(count(noMatch,'shipment order number is','shipment order numbers are'))+' not in the order file.</p>':'')
   +'<div class="workflow-files">'+bars('Lines by status',GROUPS.map(g=>[g[0],by(g[0]),String(by(g[0])),color[g[1]]]).filter(x=>x[1]))+(suppliers.length?bars('Late lines by supplier',suppliers.map(([k,v])=>[k,v[0],count(v[0],'line')+', up to '+count(v[1],'day')]),'#257de0'):'')+'</div>'
   +'<div class="dr-findings"><h3>Order by order</h3><div class="b-bar"><div class="dr-chips" role="group" aria-label="Show">'+chips.map(c=>'<button type="button" data-chip="'+esc(c[0])+'">'+esc(c[1])+' <b>'+c[2]+'</b></button>').join('')+'</div><input id="exception-search" type="search" placeholder="PO, supplier, item, buyer" aria-label="Find an order"></div><div class="table-scroll"><table class="dr-table"><thead><tr><th>Order</th><th>Supplier</th><th class="n">Open</th><th>Promised</th><th>Expected</th><th class="n">Days late</th><th>Status</th></tr></thead><tbody id="exception-rows">'
   +recs.map((r,i)=>'<tr data-row="'+i+'"><td data-l="Order"><strong>'+esc(r.po)+'</strong><small>'+esc(r.sku)+'</small></td><td data-l="Supplier">'+esc(r.supplier||'—')+'<small>'+esc(r.owner?'Buyer: '+r.owner:'')+'</small></td><td class="n" data-l="Open">'+r.open.toLocaleString()+'</td><td data-l="Promised">'+dateText(r.promised)+'</td><td data-l="Expected">'+(r.eta===null?(r.live?'No ETA':'—'):dateText(r.eta))+'</td><td class="n" data-l="Days late">'+(r.late||'—')+'</td><td data-l="Status"><span class="status-pill status-'+TONE[r.group]+'">'+esc(r.group)+'</span><small>'+esc(r.next)+'</small>'+(r.milestone||r.notes||r.many?'<small>'+esc([r.milestone,r.notes,r.many?'more than one shipment, the latest ETA is used':''].filter(Boolean).join(' · '))+'</small>':'')+'</td></tr>').join('')+'</tbody></table></div></div>'
   +(names.length?'<div class="card dr-dispute"><h3>Message to a supplier</h3><p class="muted-small">All lines of this supplier that need an answer. Check the text before you send it.</p><div class="field"><label for="po-supplier">Supplier</label><select id="po-supplier">'+names.map(n=>'<option value="'+esc(n)+'">'+esc(n||'No supplier name')+'</option>').join('')+'</select></div><label for="po-message">Message</label><textarea id="po-message" rows="11" spellcheck="false"></textarea><div class="button-row"><button class="btn" type="button" id="po-copy">Copy message</button></div></div>':'')
   +'<p class="muted-small">Made from your files only. It is not connected to your ERP or to a carrier.</p>';
  let chip=first;const search=$('exception-search');
  const filter=()=>{const q=search.value.trim().toLowerCase();out.querySelectorAll('[data-chip]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.chip===chip)));out.querySelectorAll('[data-row]').forEach(tr=>{const r=recs[tr.dataset.row];tr.hidden=!(show[chip]||(x=>x.group===chip))(r)||!(r.po+' '+r.supplier+' '+r.sku+' '+r.owner).toLowerCase().includes(q);});};
  out.querySelectorAll('[data-chip]').forEach(b=>b.addEventListener('click',()=>{chip=b.dataset.chip;filter();}));search.addEventListener('input',filter);filter();
  if(names.length){const write=()=>{const list=act.filter(r=>r.live&&r.supplier===$('po-supplier').value);$('po-message').value='Subject: Open orders, please confirm dates\n\nHello,\n\nPlease check '+(list.length===1?'this open order':'these '+list.length+' open orders')+' and send us the current delivery date for each line:\n\n'+list.map((r,i)=>(i+1)+'. '+r.po+(r.sku?', '+r.sku:'')+': '+r.open.toLocaleString()+' open, promised '+dateText(r.promised)+(r.eta===null?', no ETA yet':', ETA '+dateText(r.eta))+(r.problem?' (note: '+r.problem+')':'')).join('\n')+'\n\nIf a date will change, please tell us the reason and the quantity you can send first.\n\nThank you,\n[Your name]';};write();$('po-supplier').addEventListener('change',write);$('po-copy').onclick=e=>copyText($('po-message').value,e.currentTarget);}
  $('export-exceptions').onclick=()=>download('freightkit-open-orders.csv',[['PO','Supplier','Item','Ordered','Received','Open','Promised','Expected','Days late','Status','Next step','Milestone','Problem','Buyer'],...recs.map(r=>[r.po,r.supplier,r.sku,r.ordered,r.received,r.open,dateText(r.promised),dateText(r.eta),r.late,r.group,r.next,r.milestone,r.problem,r.owner])]);
 }

 const day=n=>{const d=new Date(),x=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()+n));return x.toISOString().slice(0,10);};
 const HEAD=['po_number','supplier','sku','qty_ordered','qty_received','promised_date','eta','status','buyer'],SHIP=['po_number','eta','current_milestone','exception_note'];
 const DEMO={
  mixed:{po:[HEAD,['PO-1001','Northline Castings','SKU-110',500,0,day(-12),day(3),'Open','Asha'],['PO-1002','Northline Castings','SKU-114',200,200,day(-20),'','Received','Asha'],['PO-1003','Bayside Fasteners','SKU-208',1000,400,day(-5),'','Open','Ravi'],['PO-1004','Bayside Fasteners','SKU-210',300,0,day(4),day(4),'Open','Ravi'],['PO-1005','Delta Packaging','SKU-330',2500,0,day(18),'','Open','Meera'],['PO-1006','Delta Packaging','SKU-331',800,0,day(-2),day(9),'Open','Meera'],['PO-1007','Northline Castings','SKU-118',650,0,day(-16),day(-3),'Open','Asha'],['PO-1008','Bayside Fasteners','SKU-215',120,150,day(-8),'','Received','Ravi']],ship:[SHIP,['PO-1001',day(3),'Left the origin port',''],['PO-1006',day(9),'Waiting for vessel','Moved to the next sailing']]},
  noeta:{po:[HEAD,['PO-2101','Harbor Tools','DRILL-8',240,0,day(12),'','Open','Lena'],['PO-2102','Harbor Tools','DRILL-10',240,0,day(20),'','Open','Lena'],['PO-2103','Orchid Textiles','BAG-S',5000,2000,day(6),'','Open','Omar'],['PO-2104','Orchid Textiles','BAG-L',3000,0,day(-1),'','Open','Omar'],['PO-2105','Peak Paper','BOX-40',1200,0,day(9),day(8),'Open','Lena']]},
  good:{po:[HEAD,['PO-3001','Harbor Tools','BIT-6',900,900,day(-6),'','Received','Lena'],['PO-3002','Peak Paper','BOX-20',1500,0,day(10),day(9),'Open','Lena'],['PO-3003','Orchid Textiles','BAG-M',4000,0,day(15),day(15),'Open','Omar']]}
 };
 function init(){
  const form=$('exception-form');if(!form)return;const out=$('exception-result');$('as-of-date').value=day(0);
  const status=()=>{const one=(key,name,host,fields)=>{if(!loaded[key])return '';const missing=fields.filter(f=>f.required&&!host.querySelector('[data-map="'+f.key+'"]').value).map(f=>f.label);if(missing.length)$('po-columns').open=true;return '<p class="'+(missing.length?'plain-warn':'')+'">'+(missing.length?'⚠ '+name+': please choose the column for '+esc(missing.join(', '))+'.':'✓ '+name+': '+loaded[key].rows.length+' rows read, columns found.')+'</p>';};$('po-columns-status').innerHTML=one('po','Orders',$('po-mapping'),poFields)+one('shipment','Shipments',$('shipment-mapping'),shipmentFields);$('po-columns').hidden=!loaded.po&&!loaded.shipment;$('shipment-columns').hidden=!loaded.shipment;};
  const put=(key,data)=>{loaded[key]=data;const host=$(key+'-mapping');host.innerHTML='';if(data)mapUI(host,data.headers,key==='po'?poFields:shipmentFields);status();};
  const run=()=>{try{report(out);}catch(e){showError(out,e.message||'The report could not be made.');}out.hidden=false;out.scrollIntoView({behavior:'smooth',block:'start'});};
  [['po-file','po'],['shipment-file','shipment']].forEach(([id,key])=>$(id).addEventListener('change',async e=>{if(form.dataset.demo){form.dataset.demo='';put('po',null);put('shipment',null);document.querySelectorAll('[data-demo]').forEach(b=>b.setAttribute('aria-pressed','false'));}out.hidden=true;const f=e.target.files?.[0];if(!f){put(key,null);return;}try{const data=await readCsv(f);if(e.target.files?.[0]===f)put(key,data);}catch(err){put(key,null);showError(out,err.message||'This file could not be read.');}}));
  $('po-columns').addEventListener('change',status);
  form.addEventListener('submit',e=>{e.preventDefault();run();});
  document.querySelectorAll('.ex-row [data-demo]').forEach(b=>b.addEventListener('click',()=>{const d=DEMO[b.dataset.demo],parse=rows=>parseCsv(toCsv(rows));$('po-file').value='';$('shipment-file').value='';form.dataset.demo=b.dataset.demo;$('as-of-date').value=day(0);$('date-order').value='auto';put('po',parse(d.po));put('shipment',d.ship?parse(d.ship):null);document.querySelectorAll('[data-demo]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));run();}));
 }
 init();
})();
