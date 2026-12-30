/* Site base URL, derived from this script's own location so links work at a domain root or inside a subfolder. */
const FK_BASE=(()=>{try{const src=document.currentScript&&document.currentScript.src;if(src)return new URL('../../',src).href;}catch(_){}return '/';})();
/* Formulas: calc.js. Fields of each page: scripts/calculators.py. */
const CALC=window.CALC||{},FK_CALC=window.FK_CALC;
function esc(value){return String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function safeStorageGet(key,fallback){try{const value=localStorage.getItem(key);return value?JSON.parse(value):fallback;}catch(_){return fallback;}}
function readForm(form){const values={};form.querySelectorAll('input,select,textarea').forEach(el=>{if(el.type==='file')return;values[el.id]=el.type==='number'?(el.value.trim()===''?NaN:Number(el.value)):el.value;});return values;}
const RESULT_GUIDANCE={
 'volumetric-weight':'Confirm the divisor, rounding rule, and chargeable-weight minimum with the carrier before booking.',
 'cbm-calculator':'Measure the packed outer dimensions and confirm whether the carrier bills by volume, actual weight, or chargeable weight.',
 'container-load':'Treat this as a geometric estimate; verify door clearance, payload, packing pattern, and axle limits before loading.',
 'cartons-per-pallet':'Check pallet footprint, overhang, safe stack height, and warehouse handling rules before confirming the count.',
 'freight-class':'Density gives an estimate only. Confirm the commodity, packaging, handling characteristics, and carrier classification rules.',
 'demurrage-detention':'Check the carrier contract, terminal free time, local holidays, and whether charges accrue per container or day.',
 'freight-cost-per-kg':'Use the same shipment scope and currency when comparing lanes, carriers, or reporting periods.',
 'air-vs-sea':'Compare like-for-like service scope, cut-off dates, surcharges, inventory carrying cost, and disruption risk.',
 'lcl-vs-fcl':'Check minimum charges, origin/destination handling, free time, cargo dimensions, and the actual sailing schedule.',
 'cargo-insurance':'Confirm the insured value basis, exclusions, deductible, and policy wording with the insurer.',
 'landed-cost':'Confirm the duty base, tariff classification, origin, tax treatment, and destination charges with a qualified broker.',
 'customs-duty-estimator':'Rates and tax bases vary by product, origin, destination, and date; verify the current tariff and customs guidance.',
 'eoq':'The result assumes stable demand and costs. Revisit it when demand, order cost, or holding rate changes.',
 'safety-stock':'Compare the result with your real stock-outs over the last months, and adjust the service level for critical items.',
 'inventory-turnover':'Compare periods and accounting treatment consistently; a high or low ratio needs business context.',
 'days-of-supply':'Use a representative demand rate and account for open orders, allocations, and seasonality.',
 'min-max':'Review the policy when demand, supplier lead time, review cadence, or pack sizes change.',
 'carrying-cost':'Use a complete annual carrying-cost rate and average inventory value for the same period.',
 'demand-forecast':'Compare the forecast with actual demand each period, and adjust for promotions, new customers and one-off orders.',
 'supplier-scorecard':'Use the same period, KPI definitions, and evidence for every supplier; document improvement actions.',
 'rfq-comparison':'Confirm that quotes include the same scope, accessorials, currency, validity, transit time, and service level.',
 'tco':'Include all material lifecycle costs and a consistent time horizon before choosing an option.',
 'make-vs-buy':'Check capacity, quality, lead time, working capital, and risk before acting on the break-even point.',
 'moq-planner':'Confirm case-pack rules, shelf life, storage capacity, cash impact, and supplier flexibility.',
 'otif-fill-rate':'Keep order and line definitions consistent; agree treatment of partials, cancellations, and promised dates.',
 'early-payment-discount':'Compare the annualized return with borrowing cost, cash needs, and the supplier’s actual payment terms.',
 'cash-conversion-cycle':'Use consistent inventory, receivables, and payables periods; investigate the underlying drivers.',
 'unit-converter':'Check that the source and destination units refer to the same physical quantity and precision.',
 'business-day-lead-time':'Add the holidays of both the origin and the destination if they affect the date.',
 'gtin-check-digit':'A valid check digit confirms the number structure, not that the GTIN is assigned to the correct product.',
 'container-validator':'The check digit only proves the number is well formed. Track the container on the carrier’s website to confirm it.',
 'shipment-co2':'Use carrier data or the current GLEC Framework before you report emissions outside the company.',
 'shipment-consolidation':'Include added handling, storage, inventory, service-level, and damage risks in the comparison.',
 'transport-cost-per-delivery':'Keep fixed and variable cost periods aligned and use completed deliveries as the denominator.',
 'warehouse-cost-per-pallet':'Check usable capacity, occupancy, handling, and storage billing rules for the same period.',
 'rack-capacity':'Confirm rated load, beam configuration, aisle clearances, and safety inspection requirements with the rack supplier.'
};
/* ---------- calculator form behaviour ----------
   data-show="mode=a,b;unit=cm|other=x"  show the field only when the condition is met (; = and, | = or)
   data-u="id" / "id:cm|in"              unit text that follows a unit choice
   data-cur="/kg"                        currency code plus this text
   data-fill='{"choice":{"field":1}}'    choosing an option fills other fields
   data-rule="pos int any opt min:0 max:100 under:100" */
const CUR_NAMES={USD:'USD ($)',INR:'INR (₹)',EUR:'EUR (€)',GBP:'GBP (£)',AED:'AED',SAR:'SAR',CNY:'CNY (CN¥)',JPY:'JPY (¥)',SGD:'SGD (S$)',CAD:'CAD (CA$)',AUD:'AUD (A$)',MXN:'MXN (MX$)',OTHER:'Other (no symbol)'};
function addCurrencyControl(form){if(!form.querySelector('[data-cur]')||form.querySelector('#currency'))return;const field=document.createElement('div');field.className='field currency-control';field.innerHTML='<label for="currency">Currency</label><select id="currency">'+Object.entries(CUR_NAMES).map(([k,n])=>'<option value="'+k+'">'+n+'</option>').join('')+'</select><small class="hint">Changes the symbol only; amounts are not converted.</small>';const grid=form.querySelector('.fgrid')||form;grid.insertBefore(field,grid.firstChild);let c=null;try{c=localStorage.getItem('fk_currency');}catch(_){}if(c&&CUR_NAMES[c])field.querySelector('select').value=c;}
const fieldValueOf=(form,id)=>form.querySelector('#'+CSS.escape(id))?.value??'';
function conditionMet(form,rule){return rule.split('|').some(all=>all.split(';').every(one=>{const [id,vals]=one.split('=');return vals.split(',').includes(fieldValueOf(form,id));}));}
function refreshForm(form){
 form.querySelectorAll('[data-show]').forEach(el=>{el.hidden=!conditionMet(form,el.dataset.show);});
 form.querySelectorAll('[data-u]').forEach(el=>{const [id,names]=el.dataset.u.split(':'),src=form.querySelector('#'+CSS.escape(id));if(!src)return;el.textContent='('+(names?names.split('|')[src.selectedIndex]||'':src.value)+')';});
 const cur=fieldValueOf(form,'currency');form.querySelectorAll('[data-cur]').forEach(el=>{const t=(cur==='OTHER'?'':cur)+el.dataset.cur;el.textContent=t?'('+t+')':'';});
 const from=form.querySelector('#from'),to=form.querySelector('#to');
 if(from&&to&&FK_CALC){const fam=FK_CALC.familyOf(from.value);[...to.options].forEach(op=>{op.disabled=FK_CALC.familyOf(op.value)!==fam;});to.querySelectorAll('optgroup').forEach(g=>{g.hidden=[...g.children].every(op=>op.disabled);});if(to.selectedOptions[0]?.disabled){const next=[...to.options].find(op=>!op.disabled&&op.value!==from.value);if(next)to.value=next.value;}}
}
function fillFrom(form,select){if(!select.dataset.fill)return;let set;try{set=JSON.parse(select.dataset.fill)[select.value];}catch(_){return;}if(!set)return;const unit=fieldValueOf(form,'dimunit'),per={mm:0.1,cm:1,m:100,in:2.54,ft:30.48}[unit]||1;Object.entries(set).forEach(([id,val])=>{const el=form.querySelector('#'+CSS.escape(id));if(el)el.value=select.id==='ppreset'?Number((val/per).toFixed(3)):val;});}
function setFormValues(form,values){Object.entries(values||{}).forEach(([k,v])=>{const el=form.querySelector('#'+CSS.escape(k));if(!el||el.type==='file'||v===null||v===undefined||Number.isNaN(v))return;const old=el.value;el.value=v;if(el.tagName==='SELECT'&&el.selectedIndex<0)el.value=old;const box=el.closest('details');if(box&&String(v))box.open=true;});refreshForm(form);}
function resetForm(form){const cur=fieldValueOf(form,'currency');form.reset();const c=form.querySelector('#currency');if(c&&cur)c.value=cur;refreshForm(form);}
const isShown=el=>!el.closest('[hidden]');
const fieldName=el=>{const l=el.labels?.[0];return (l?[...l.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' '):el.id||'Field').replace(/\s+/g,' ').trim();};
function initForm(form){
 addCurrencyControl(form);refreshForm(form);
 let started=false,timer;const again=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(started&&CALC[form.dataset.slug])render(form.dataset.slug,form);},250);};
 form.addEventListener('submit',()=>{started=true;});form.addEventListener('fk-done',()=>{started=true;});
 form.addEventListener('change',e=>{if(e.target.id==='currency'){try{localStorage.setItem('fk_currency',e.target.value);}catch(_){}}
  if(e.target.tagName==='SELECT'){fillFrom(form,e.target);if(e.target.id==='dimunit'){const p=form.querySelector('#ppreset');if(p)fillFrom(form,p);}}else{const p=form.querySelector('#ppreset');if(p&&['pl','pw'].includes(e.target.id))p.value='custom';}
  refreshForm(form);again();});
 form.addEventListener('click',e=>{const swap=e.target.closest('[data-swap]');if(swap){const [a,b]=swap.dataset.swap.split(',').map(id=>form.querySelector('#'+id)),t=a.value,u=b.value;a.value=u;refreshForm(form);b.value=t;refreshForm(form);if(started)again();else render(form.dataset.slug,form);}
  if(e.target.closest('[data-reset]')){started=false;resetForm(form);['result','steps','result-actions'].forEach(id=>{const el=document.getElementById(id);if(el)el.style.display='none';});}});
}
function validateForm(form){
 const errors=[],slug=form.dataset.slug||'';
 for(const el of form.querySelectorAll('input,select,textarea')){
  if(el.type==='file'||!isShown(el))continue;
  const rule=(el.dataset.rule||'').split(' '),name=fieldName(el),lim=k=>{const r=rule.find(x=>x.startsWith(k+':'));return r?Number(r.slice(k.length+1)):null;};
  if(el.validity?.badInput){errors.push(name+' must be a number.');continue;}
  if(el.value.trim()===''){if(!rule.includes('opt'))errors.push(name+' is required.');continue;}
  if(el.type!=='number')continue;
  const n=Number(el.value);if(!Number.isFinite(n)){errors.push(name+' must be a number.');continue;}
  if(rule.includes('pos')){if(n<=0)errors.push(name+' must be greater than zero.');}else if(n<0&&!rule.includes('any'))errors.push(name+' cannot be negative.');
  if(rule.includes('int')&&!Number.isInteger(n))errors.push(name+' must be a whole number.');
  if(lim('max')!==null&&n>lim('max'))errors.push(name+' cannot be more than '+lim('max')+'.');
  if(lim('under')!==null&&n>=lim('under'))errors.push(name+' must be less than '+lim('under')+'.');
 }
 const v=readForm(form),more=(a,b,text)=>{if(Number.isFinite(v[a])&&Number.isFinite(v[b])&&v[a]>v[b])errors.push(text);};
 if(slug==='supplier-scorecard'){const sum=v.wq+v.wd+v.wp+v.ws;if(Number.isFinite(sum)&&Math.abs(sum-100)>0.01)errors.push('Weights must add up to 100%. They add up to '+Number(sum.toFixed(2))+'% now.');}
 if(slug==='otif-fill-rate'){more('otif','orders','Orders on time and in full cannot be more than all orders.');more('filllines','lines','Complete lines cannot be more than all lines.');more('ontime','orders','Orders on time cannot be more than all orders.');more('infull','orders','Orders in full cannot be more than all orders.');more('unitsship','unitsord','Units delivered cannot be more than units ordered.');more('otif','ontime','Orders on time and in full cannot be more than orders on time.');more('otif','infull','Orders on time and in full cannot be more than orders in full.');}
 if(slug==='early-payment-discount'&&v.netdays<=v.discdays)errors.push('The normal due date must be later than the discount date.');
 if(slug==='cartons-per-pallet'&&v.palletheight>=v.maxh)errors.push('Maximum loaded height must be more than the pallet height.');
 if(slug==='abc-analysis'&&v.bcut<=v.acut)errors.push('The class B limit must be higher than the class A limit.');
 return [...new Set(errors)];
}
function showError(message){const out=document.getElementById('result');const steps=document.getElementById('steps');const actionBar=document.getElementById('result-actions');if(actionBar)actionBar.style.display='none';if(out){out.innerHTML='<div class="error-box" role="alert"><strong>Please check the following:</strong><ul>'+message.map(m=>'<li>'+esc(m)+'</li>').join('')+'</ul></div>';out.style.display='block';}if(steps)steps.style.display='none';}
function csvEscape(value){let s=String(value??'');if(/^[=+@\-]/.test(s)&&!/^-?[\d.,]+%?$/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
function downloadText(filename,text,type='text/csv;charset=utf-8'){const blob=new Blob(['\ufeff',text],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
function attachResultActions(out,rows,slug,headers=['Metric','Result']){let bar=document.getElementById('result-actions');if(!bar){bar=document.createElement('div');bar.id='result-actions';bar.className='result-actions no-print';out.insertAdjacentElement('afterend',bar);}bar.style.display='flex';const form=document.querySelector('form.calc');const shareable=form&&!form.querySelector('input[type="file"]');bar.innerHTML='<button class="btn secondary" type="button" id="export-result">Download result CSV</button><button class="btn secondary" type="button" id="copy-result">Copy result</button>'+(shareable?'<button class="btn secondary" type="button" id="share-result">Copy share link</button>':'')+'<button class="btn secondary" type="button" id="print-result">Print result</button>';document.getElementById('copy-result').onclick=e=>copyText(rows.map(r=>r.length>2?r.join(' | '):r.join(': ')).join('\n')+'\n'+pageUrl(),e.currentTarget);if(shareable)document.getElementById('share-result').onclick=e=>copyText(shareUrl(form),e.currentTarget);document.getElementById('export-result').onclick=()=>downloadText('freightkit-'+slug+'-result.csv',[[...headers],...rows].map(r=>r.map(csvEscape).join(',')).join('\r\n'));document.getElementById('print-result').onclick=()=>window.print();}
function pageUrl(){return location.href.split(/[?#]/)[0];}
/* Share links store the calculator inputs in the query string, e.g. ?length=120&width=80 */
function shareUrl(form){const params=new URLSearchParams();form.querySelectorAll('input,select,textarea').forEach(el=>{if(!el.id||el.type==='file'||el.value.trim()===''||!isShown(el))return;params.set(el.id,el.value.trim());});const q=params.toString();return pageUrl()+(q?'?'+q:'');}
function applyQueryInputs(form){let params;try{params=new URLSearchParams(location.search);}catch(_){return false;}const values={};params.forEach((val,key)=>{const el=form.querySelector('#'+CSS.escape(key));if(el&&el.type!=='file'&&val.length<=4000)values[key]=val;});if(!Object.keys(values).length)return false;setFormValues(form,values);return true;}
function copyText(text,btn){const done=ok=>{if(!btn)return;const label=btn.dataset.label||btn.textContent;btn.dataset.label=label;btn.textContent=ok?'Copied ✓':'Copy failed';setTimeout(()=>{btn.textContent=label;},1800);};if(navigator.clipboard&&window.isSecureContext){navigator.clipboard.writeText(text).then(()=>done(true),()=>done(fallbackCopy(text)));}else done(fallbackCopy(text));}
function fallbackCopy(text){const ta=document.createElement('textarea');ta.value=text;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand('copy');}catch(_){}ta.remove();return ok;}
let showResult=false; // true after the user presses Calculate: bring the result into view
function tableHtml(t){if(!t||!t.rows.length)return '';return '<h3 class="result-sub">'+esc(t.title)+'</h3><div class="table-scroll"><table class="calc-table"><thead><tr>'+t.head.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+t.rows.map(r=>'<tr>'+r.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';}
function render(slug,form){const out=document.getElementById('result'),stepsEl=document.getElementById('steps');if(!out)return;
 const errors=validateForm(form);if(errors.length){showError(errors);return;}
 try{if(!CALC[slug])throw new Error('This calculator did not load. Refresh the page and try again.');
  FK_CALC.setCurrency(fieldValueOf(form,'currency')||'USD');
  const r=CALC[slug](readForm(form)),rows=r.rows.map(x=>[String(x[0]),String(x[1])]),steps=r.steps||[];
  const all=[...rows.flat(),...steps,...(r.table?r.table.rows.flat():[])];if(all.some(x=>/\b(?:NaN|undefined)\b|Infinity|∞/.test(String(x))))throw new Error('These numbers cannot be calculated. Check for very large or very small values.');
  let html='<table><tbody>';r.rows.forEach(row=>{html+='<tr'+(row[2]==='main'?' class="main"':'')+'><td>'+esc(row[0])+'</td><td>'+esc(row[1])+'</td></tr>';});html+='</tbody></table>';
  if(r.warn)html='<div class="result-warn" role="alert">'+esc(r.warn)+'</div>'+html;
  html+=tableHtml(r.table);if(RESULT_GUIDANCE[slug])html+='<p class="result-guidance"><strong>Next step:</strong> '+esc(RESULT_GUIDANCE[slug])+'</p>';out.setAttribute('aria-live','polite');out.innerHTML=html;out.style.display='block';
  if(stepsEl){if(steps.length){stepsEl.innerHTML='<strong>How it was worked out</strong><ol>'+steps.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>';stepsEl.style.display='block';}else stepsEl.style.display='none';}
  const sheet=rows.concat(r.table&&r.table.rows.length?[[''],[r.table.title],r.table.head,...r.table.rows]:[]);
  attachResultActions(out,sheet,slug);form.dispatchEvent(new Event('fk-done'));
  if(showResult){showResult=false;const top=out.getBoundingClientRect().top;if(top<70||top>window.innerHeight-160)out.scrollIntoView({behavior:'smooth',block:'start'});}
 }catch(e){showError([e.message||'The calculation failed.']);}}
document.addEventListener('submit',e=>{if(!e.target.matches('form.calc'))return;e.preventDefault();const form=e.target;const slug=form.dataset.slug;if(slug==='abc-analysis'||slug==='csv-duplicate-finder'){const file=form.querySelector('input[type="file"]')?.files?.[0];if(!file){showError(['Choose a CSV file first.']);return;}if(file.size>10*1024*1024){showError(['Please use a CSV smaller than 10 MB.']);return;}if(slug==='abc-analysis')handleABC(file);else handleDup(file);return;}showResult=true;render(slug,form);showResult=false;});
document.addEventListener('click',e=>{const btn=e.target.closest('.example-btn');if(!btn)return;const form=btn.closest('form');if(!form)return;const slug=form.dataset.slug;if(slug==='abc-analysis'||slug==='csv-duplicate-finder'){const sample=slug==='abc-analysis'?'sku,annual_value\nSKU-001,12000\nSKU-002,7600\nSKU-003,2500\nSKU-004,900\nSKU-005,250\n':'sku,description\nA100,Widget\nA101,Gadget\nA100,Widget duplicate\nA102,Box\n';const sf=new File([sample],slug==='abc-analysis'?'freightkit-abc-sample.csv':'freightkit-duplicates-sample.csv',{type:'text/csv'});if(slug==='abc-analysis')handleABC(sf);else{const col=form.querySelector('#column');if(col&&!col.value.trim())col.value='sku';handleDup(sf);}return;}
 let ex={};try{ex=JSON.parse(form.dataset.example||'{}');}catch(_){showError(['The example data on this page is invalid.']);return;}resetForm(form);setFormValues(form,ex);render(slug,form);});
function parseCSV(text,sep=','){text=String(text||'').replace(/^\uFEFF/,'');const rows=[];let cur='',row=[],quoted=false,closedQuote=false;for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){cur+='"';i++;}else{quoted=false;closedQuote=true;}}else cur+=c;continue;}if(closedQuote&&c!==sep&&c!=='\n'&&c!=='\r'&&c!==' '&&c!=='\t')throw new Error('CSV has unexpected text after a closing quote.');if(closedQuote&&c!==sep&&(c===' '||c==='\t'))continue;if(c==='"'){if(cur!=='')throw new Error('CSV contains a quote inside an unquoted field.');quoted=true;}else if(c===sep){row.push(cur);cur='';closedQuote=false;}else if(c==='\n'||c==='\r'){if(cur!==''||row.length||closedQuote){row.push(cur);rows.push(row);row=[];cur='';closedQuote=false;}if(c==='\r'&&text[i+1]==='\n')i++;}else cur+=c;}if(quoted)throw new Error('CSV contains an unclosed quoted field.');if(cur!==''||row.length||closedQuote){row.push(cur);rows.push(row);}return rows;}
function showCsvError(message){const out=document.getElementById('result');const actionBar=document.getElementById('result-actions');if(actionBar)actionBar.style.display='none';if(out){out.innerHTML='<div class="error-box" role="alert">'+esc(message)+'</div>';out.style.display='block';}}
/* Read a CSV, text or Excel file into rows of text. SheetJS is loaded only when an Excel file is chosen. */
function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('The Excel reader could not be loaded. Save the file as CSV and try again.'));document.head.appendChild(s);});}
async function readTable(file){
 if(/\.xlsx?$/i.test(file.name)){if(!window.XLSX)await loadScript(FK_BASE+'assets/vendor/sheetjs/xlsx.full.min.js');let book;try{book=XLSX.read(await file.arrayBuffer(),{type:'array'});}catch(_){throw new Error('This Excel file could not be read. Save it as CSV and try again.');}return XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]],{header:1,raw:true,defval:''}).map(r=>r.map(c=>String(c??'')));}
 const text=(await file.text()).replace(/^\uFEFF/,''),first=text.split(/\r?\n/)[0]||'',count=c=>first.split(c).length-1,sep=[',',';','\t'].sort((a,b)=>count(b)-count(a))[0];
 return parseCSV(text,sep);
}
function tableHead(rows){while(rows.length&&!rows[0].some(x=>x.trim()))rows.shift();if(rows.length<2)throw new Error('The file needs a header row and at least one data row.');const hdr=rows[0].map(h=>h.trim());while(hdr.length&&!hdr[hdr.length-1])hdr.pop();const low=hdr.map(h=>h.toLowerCase()).filter(Boolean);if(new Set(low).size!==low.length)throw new Error('Two columns have the same name. Rename one and try again.');return hdr;}
const colKey=x=>String(x).toLowerCase().replace(/[^a-z0-9]/g,'');
function findColumn(hdr,wanted,names){if(wanted){const i=hdr.findIndex(h=>colKey(h)===colKey(wanted));if(i<0)throw new Error('Column "'+wanted+'" was not found. The file has: '+hdr.filter(Boolean).join(', ')+'.');return i;}for(const n of names){const i=hdr.findIndex(h=>colKey(h)===n);if(i>=0)return i;}return -1;}
/* "1,250.50", "$1,250.50", "₹ 1,25,000" */
const toNumber=t=>{const x=String(t).trim().replace(/^[^\d.\-(]+/,'').replace(/[,\s]/g,'');return x===''?NaN:Number(x);};
async function handleABC(file){const out=document.getElementById('result'),form=document.querySelector('form.calc');try{
 const v=readForm(form),errors=validateForm(form);if(errors.length)throw new Error(errors.join(' '));
 const rows=await readTable(file),hdr=tableHead(rows),si=findColumn(hdr,v.skucol,['sku','item','itemcode','itemno','itemnumber','partnumber','partno','part','productcode','product','material','code']),vi=findColumn(hdr,v.valcol,['annualvalue','yearlyvalue','usagevalue','consumptionvalue','annualconsumptionvalue','value','amount','sales','revenue','totalvalue','total']);
 const qi=findColumn(hdr,'',['annualqty','annualquantity','annualdemand','annualusage','yearlydemand','qty','quantity','demand','usage']),ci=findColumn(hdr,'',['unitcost','cost','unitprice','price','rate']);
 if(si<0)throw new Error('No item column was found. Write its name in "Item column". The file has: '+hdr.filter(Boolean).join(', ')+'.');
 if(vi<0&&(qi<0||ci<0))throw new Error('No yearly value column was found, and no quantity and unit cost columns. Write the name in "Yearly value column". The file has: '+hdr.filter(Boolean).join(', ')+'.');
 const map=new Map();let count=0;rows.slice(1).forEach((r,i)=>{if(!r.some(x=>String(x||'').trim()))return;const sku=(r[si]||'').trim(),val=vi>=0?toNumber(r[vi]):toNumber(r[qi])*toNumber(r[ci]);if(!sku)throw new Error('Row '+(i+2)+' has no item.');if(!Number.isFinite(val)||val<0)throw new Error('Row '+(i+2)+' ('+sku+'): the value must be a number of zero or more.');map.set(sku,(map.get(sku)||0)+val);count++;});
 const items=[...map].map(([sku,val])=>({sku,val})),total=items.reduce((a,b)=>a+b.val,0);if(!(total>0)||!Number.isFinite(total))throw new Error('The total value must be more than zero.');
 items.sort((a,b)=>b.val-a.val);let cum=0;const A=v.acut/100,B=v.bcut/100,num=(n,d=2)=>n.toLocaleString('en-US',{maximumFractionDigits:d});
 items.forEach(it=>{const before=cum/total;it.cls=before<A-1e-12?'A':before<B-1e-12?'B':'C';cum+=it.val;it.share=it.val/total*100;it.cum=cum/total*100;});
 let html='<table class="calc-table"><thead><tr><th>Class</th><th>Items</th><th>Share of items</th><th>Share of value</th></tr></thead><tbody>';['A','B','C'].forEach(c=>{const g=items.filter(i=>i.cls===c);html+='<tr><td>'+c+'</td><td>'+g.length+'</td><td>'+(g.length/items.length*100).toFixed(1)+'%</td><td>'+(g.reduce((a,b)=>a+b.val,0)/total*100).toFixed(1)+'%</td></tr>';});
 html+='</tbody></table><p class="muted-small">'+items.length+' items, total yearly value '+num(total)+'. '+(vi>=0?'Value from column "'+esc(hdr[vi])+'".':'Value = "'+esc(hdr[qi])+'" × "'+esc(hdr[ci])+'".')+(count>items.length?' '+(count-items.length)+' repeated row(s) were added to the same item.':'')+' The item that crosses a limit stays in the higher class.</p>'+tableHtml({title:'By item',head:['Item','Yearly value','Share','Running share','Class'],rows:items.slice(0,500).map(it=>[it.sku,num(it.val),it.share.toFixed(2)+'%',it.cum.toFixed(2)+'%',it.cls])});
 if(items.length>500)html+='<p class="muted-small">The first 500 items are shown; the download has all '+items.length+'.</p>';
 out.innerHTML=html;out.style.display='block';attachResultActions(out,items.map(it=>[it.sku,it.val.toFixed(2),it.share.toFixed(4),it.cum.toFixed(4),it.cls]),'abc-analysis',['Item','Yearly value','Share of value (%)','Running share (%)','Class']);
}catch(e){showCsvError(e.message||'The file could not be read.');}}
async function handleDup(file){const out=document.getElementById('result'),form=document.querySelector('form.calc');try{
 const v=readForm(form),rows=await readTable(file),hdr=tableHead(rows),names=String(v.column||'').split(',').map(x=>x.trim()).filter(Boolean),cols=names.map(n=>findColumn(hdr,n,[])),data=rows.slice(1).map((r,i)=>({r:hdr.map((_,k)=>String(r[k]??'')),no:i+2,extra:r.slice(hdr.length).some(x=>String(x||'').trim())})).filter(x=>x.r.some(c=>c.trim()));
 const bad=data.find(x=>x.extra);if(bad)throw new Error('Row '+bad.no+' has more values than the header. Check for a comma inside a value without quotes.');
 const norm=c=>{let x=c.trim();if(v.ignorecase==='yes')x=x.toLowerCase();if(v.ignorespace==='yes')x=x.replace(/[\s\-_./]/g,'');return x;};
 const groups=new Map();let blank=0;data.forEach(x=>{const key=(cols.length?cols:hdr.map((_,k)=>k)).map(k=>norm(x.r[k]));if(!key.some(Boolean)){blank++;return;}const id=JSON.stringify(key);if(!groups.has(id))groups.set(id,[]);groups.get(id).push(x);});
 const drop=new Set(),dups=[];groups.forEach(g=>{if(g.length<2)return;const kept=v.keep==='last'?g[g.length-1]:g[0];g.forEach(x=>{if(x!==kept){drop.add(x);dups.push([x.no,kept.no,(cols.length?cols.map(k=>x.r[k].trim()):x.r.map(c=>c.trim())).join(' | ')]);}});});
 dups.sort((a,b)=>a[0]-b[0]);const cleaned=data.filter(x=>!drop.has(x));
 let html='<table><tbody><tr class="main"><td>Duplicate rows</td><td>'+dups.length+'</td></tr><tr><td>Rows checked</td><td>'+data.length+'</td></tr><tr><td>Rows after cleaning</td><td>'+cleaned.length+'</td></tr><tr><td>Compared</td><td>'+esc(cols.length?cols.map(k=>hdr[k]).join(', '):'Whole row')+'</td></tr></tbody></table>'+(blank?'<p class="muted-small">'+blank+' row(s) with nothing in the compared column(s) were left alone.</p>':'')+(dups.length?tableHtml({title:'Duplicate rows',head:['Row','Same as row','Value'],rows:dups.slice(0,500).map(d=>[d[0],d[1],d[2].slice(0,160)])}):'<p>No duplicates were found.</p>');
 if(dups.length>500)html+='<p class="muted-small">The first 500 are shown; the download has all '+dups.length+'.</p>';if(dups.length)html+='<p><button class="btn green" type="button" id="export-clean">Download cleaned file (CSV)</button></p>';
 out.innerHTML=html;out.style.display='block';attachResultActions(out,dups,'csv-duplicate-finder',['Row','Same as row','Value']);
 const btn=document.getElementById('export-clean');if(btn)btn.onclick=()=>downloadText(file.name.replace(/\.\w+$/,'')+'-cleaned.csv',[hdr,...cleaned.map(x=>x.r)].map(r=>r.map(csvEscape).join(',')).join('\r\n'));
}catch(e){showCsvError(e.message||'The file could not be read.');}}

function downloadBatchSample(){const sample='length_cm,width_cm,height_cm,qty,actual_kg,divisor\r\n50,40,30,10,120,6000\r\n60,40,35,5,85,6000\r\n30,25,20,20,,5000\r\n';downloadText('freightkit-batch-weight-sample.csv',sample);}
function batchCalc(){
 const file=document.getElementById('batchfile')?.files?.[0];const out=document.getElementById('batchresult');if(!out)return;out.style.display='block';
 const error=message=>{out.innerHTML='<div class="error-box" role="alert">'+esc(message)+'</div>';};
 if(!file){error('Choose a CSV file first.');return;}if(file.size>10*1024*1024){error('Please use a CSV smaller than 10 MB.');return;}
 const reader=new FileReader();reader.onerror=()=>error('Could not read this file. Save it as UTF-8 CSV and try again.');reader.onload=()=>{try{
  const rows=parseCSV(reader.result);if(rows.length<2)throw Error('CSV needs a header row and at least one data row.');const hdr=rows[0].map(h=>h.trim().toLowerCase().replace(/^\uFEFF/,''));if(new Set(hdr).size!==hdr.length)throw Error('CSV contains duplicate column names. Rename duplicate headers and try again.');const need=['length_cm','width_cm','height_cm','qty'];const missing=need.filter(k=>!hdr.includes(k));if(missing.length)throw Error('Required columns missing: '+missing.join(', ')+'.');
  const defaultDivisor=Number(document.getElementById('batch-default-divisor')?.value??6000);if(!Number.isFinite(defaultDivisor)||defaultDivisor<=0)throw Error('Default divisor must be a positive number.');const precision=Number(document.getElementById('batch-precision')?.value??2);if(!Number.isInteger(precision)||precision<0||precision>4)throw Error('Choose a display precision from 0 to 4.');const fmt=(n,d=precision)=>Number(n).toFixed(d);const idx={};['length_cm','width_cm','height_cm','qty','actual_kg','divisor'].forEach(k=>idx[k]=hdr.indexOf(k));const output=[['row','cbm','volumetric_kg','actual_kg','chargeable_kg','divisor']];let totalCbm=0,totalChargeable=0,validRows=0;const issues=[];
  rows.slice(1).forEach((r,i)=>{const rowNo=i+2;if(!r.some(x=>String(x||'').trim()))return;if(r.length!==hdr.length){issues.push('Row '+rowNo+': expected '+hdr.length+' columns but found '+r.length+'.');return;}const val=k=>idx[k]>=0?String(r[idx[k]]??'').trim():'';const L=Number(val('length_cm')),W=Number(val('width_cm')),H=Number(val('height_cm')),Q=Number(val('qty'));
   if(![L,W,H,Q].every(Number.isFinite)||L<=0||W<=0||H<=0||Q<=0||!Number.isInteger(Q)){issues.push('Row '+rowNo+': dimensions must be positive numbers and qty must be a positive whole number.');return;}
   const actualText=val('actual_kg');let actual=null;if(actualText!==''){actual=Number(actualText);if(!Number.isFinite(actual)||actual<0){issues.push('Row '+rowNo+': actual_kg must be blank or a non-negative number.');return;}}
   const divText=val('divisor');const divisor=divText===''?defaultDivisor:Number(divText);if(!Number.isFinite(divisor)||divisor<=0){issues.push('Row '+rowNo+': divisor must be a positive number (use 6000 when unsure).');return;}
   const cbm=L*W*H*Q/1000000;const volumetric=L*W*H*Q/divisor;const chargeable=Math.max(actual??0,volumetric);if(![cbm,volumetric,chargeable].every(Number.isFinite)){issues.push('Row '+rowNo+': values are too large to calculate safely.');return;}totalCbm+=cbm;totalChargeable+=chargeable;validRows++;output.push([rowNo,fmt(cbm),fmt(volumetric),actual===null?'':fmt(actual),fmt(chargeable),divisor]);
  });
  if(issues.length)throw Error('Fix these CSV rows and upload again:\n'+issues.slice(0,12).join('\n')+(issues.length>12?'\n…and '+(issues.length-12)+' more issue(s).':''));if(!validRows)throw Error('No valid data rows found.');if(!Number.isFinite(totalCbm)||!Number.isFinite(totalChargeable))throw Error('The totals are too large to calculate safely. Split the file into smaller batches.');
  out.innerHTML='<div class="batch-summary"><div><span class="muted-small">Rows calculated</span><strong>'+validRows+'</strong></div><div><span class="muted-small">Total volume</span><strong>'+fmt(totalCbm)+' CBM</strong></div><div><span class="muted-small">Total chargeable weight</span><strong>'+fmt(totalChargeable)+' kg</strong></div></div><p class="muted-small">Dimensions are in centimetres. If actual_kg is blank, chargeable weight is assumed to equal volumetric weight for that row. Divisor defaults to the value selected above unless a divisor column is supplied. Display precision affects rounding only.</p><button class="btn green" type="button" id="batch-export">Download results CSV</button>';
  document.getElementById('batch-export').onclick=()=>downloadText('freightkit-batch-chargeable-weight.csv',output.map(r=>r.map(csvEscape).join(',')).join('\r\n'));
 }catch(e){error(e.message||'Could not process CSV.');}};reader.readAsText(file);
}
function saveCalc(){const form=document.querySelector('form.calc');if(!form)return;const slug=form.dataset.slug;if(slug==='abc-analysis'||slug==='csv-duplicate-finder'){showError(['CSV files are not saved in browser history.']);return;}const errors=validateForm(form);if(errors.length){showError(errors);return;}const saved=safeStorageGet('fk_saved',[]);const data={slug,title:document.querySelector('h1')?.textContent||slug,values:readForm(form),when:new Date().toISOString()};try{saved.unshift(data);localStorage.setItem('fk_saved',JSON.stringify(saved.slice(0,50)));renderSaved();}catch(_){showError(['Could not save locally. Your browser storage may be full or disabled.']);}}
function renderSaved(){const el=document.getElementById('savedlist');if(!el)return;const saved=safeStorageGet('fk_saved',[]);el.innerHTML=saved.length?'<div class="saved-head"><h3>Saved calculations</h3><button class="btn secondary" type="button" id="clear-saved">Clear all</button></div>'+saved.map((s,i)=>'<div class="card saved-card"><strong>'+esc(s.title||s.slug.replace(/-/g,' '))+'</strong><br><small>'+esc(new Date(s.when).toLocaleString())+'</small><br><button class="btn secondary" style="margin-top:8px" type="button" data-load-saved="'+i+'">Load</button> <button class="btn secondary" style="margin-top:8px" type="button" data-delete-saved="'+i+'">Delete</button></div>').join(''):'<p class="lead">No saved calculations on this browser.</p>';}
document.addEventListener('click',e=>{const load=e.target.closest('[data-load-saved]');if(load){const saved=safeStorageGet('fk_saved',[])[Number(load.dataset.loadSaved)];if(!saved)return;try{sessionStorage.setItem('fk_load',JSON.stringify(saved));location.href=FK_BASE+'tools/'+encodeURIComponent(saved.slug)+'/';}catch(_){showError(['This browser blocks session storage, so saved inputs cannot be loaded in this context.']);}return;}const del=e.target.closest('[data-delete-saved]');if(del){const saved=safeStorageGet('fk_saved',[]);saved.splice(Number(del.dataset.deleteSaved),1);localStorage.setItem('fk_saved',JSON.stringify(saved));renderSaved();return;}if(e.target.id==='clear-saved'){if(confirm('Delete all saved calculations from this browser?')){localStorage.removeItem('fk_saved');renderSaved();}}});
document.addEventListener('DOMContentLoaded',()=>{setupMobileNav();let load=null;try{load=sessionStorage.getItem('fk_load');}catch(_){}const form=document.querySelector('form.calc');if(form)initForm(form);if(load){try{const s=JSON.parse(load);if(form&&form.dataset.slug===s.slug){setFormValues(form,s.values);render(s.slug,form);}sessionStorage.removeItem('fk_load');}catch(_){sessionStorage.removeItem('fk_load');}}else if(form&&!form.querySelector('input[type="file"]')&&location.search&&applyQueryInputs(form))render(form.dataset.slug,form);renderSaved();});
/* Press "/" to jump to the calculator search box on the tools directory. */
document.addEventListener('keydown',e=>{if(e.key!=='/'||e.ctrlKey||e.metaKey||e.altKey||e.target.closest('input,textarea,select,[contenteditable]'))return;const search=document.getElementById('tool-search');if(search){e.preventDefault();search.focus();}});

function setupMobileNav(){const btn=document.getElementById('mobile-menu-toggle'),nav=document.getElementById('primary-navigation');if(!btn||!nav)return;btn.addEventListener('click',()=>{const open=nav.classList.toggle('mobile-open');btn.setAttribute('aria-expanded',String(open));btn.innerHTML=open?'✕ <span>Close</span>':'☰ <span>Menu</span>';});nav.addEventListener('click',e=>{if(e.target.closest('a')&&window.matchMedia('(max-width: 860px)').matches){nav.classList.remove('mobile-open');btn.setAttribute('aria-expanded','false');btn.innerHTML='☰ <span>Menu</span>';}});window.addEventListener('resize',()=>{if(!window.matchMedia('(max-width: 860px)').matches){nav.classList.remove('mobile-open');btn.setAttribute('aria-expanded','false');btn.innerHTML='☰ <span>Menu</span>';}});}
/* Site search and recently used tools live in site-search.js. */
window.FK_BASE_URL=FK_BASE;
(()=>{const s=document.createElement('script');s.src=FK_BASE+'assets/js/site-search.js?v=20261231';document.head.appendChild(s);})();
