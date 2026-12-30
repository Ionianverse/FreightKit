/* Calculator builder page: ready templates, inputs, formula, live preview, save and share. */
(()=>{
 'use strict';
 const B=window.FK_BUILD,$=id=>document.getElementById(id),esc=B.esc,KEY='fk_custom_calculators';
 /* c = group, v = inputs [short name, label, start value, unit, min, max, choices], x = extra results [name, unit, formula] */
 const T=[
  {c:'Shipping',t:'CBM of cartons',u:'CBM',d:'Volume of a shipment from carton size.',f:'length * width * height * cartons / 1000000',v:[['length','Length',60,'cm',0],['width','Width',40,'cm',0],['height','Height',40,'cm',0],['cartons','Cartons',120,'cartons',0]],x:[['Volume in cubic feet','ft³','length * width * height * cartons / 1000000 * 35.3147']]},
  {c:'Shipping',t:'Chargeable weight',u:'kg',d:'The higher of real weight and volumetric weight.',f:'max(weight * cartons, length * width * height * cartons / divisor)',v:[['length','Length',50,'cm',0],['width','Width',40,'cm',0],['height','Height',30,'cm',0],['weight','Weight per carton',8,'kg',0],['cartons','Cartons',10,'cartons',0],['divisor','Service',6000,'',1,null,[['Air freight (6000)',6000],['Courier (5000)',5000]]]],x:[['Real weight','kg','weight * cartons'],['Volumetric weight','kg','length * width * height * cartons / divisor']]},
  {c:'Shipping',t:'Trucks needed',u:'trucks',d:'Checks weight and volume, and takes the higher need.',f:'roundup(max(weight / truck_weight, volume / truck_volume))',v:[['weight','Total weight',32000,'kg',0],['volume','Total volume',95,'CBM',0],['truck_weight','Weight one truck can take',15000,'kg',1],['truck_volume','Volume one truck can take',55,'CBM',1]],x:[['Trucks needed by weight','trucks','weight / truck_weight'],['Trucks needed by volume','trucks','volume / truck_volume']]},
  {c:'Shipping',t:'Freight with fuel surcharge',u:'USD',d:'Base freight plus the fuel percent and fixed fees.',f:'base * (1 + fuel / 100) + fees',v:[['base','Base freight',1450,'USD',0],['fuel','Fuel surcharge',18,'%',0],['fees','Fixed fees',75,'USD',0]],x:[['Fuel amount','USD','base * fuel / 100']]},
  {c:'Shipping',t:'Late container charge',u:'USD',d:'Days after the free time multiplied by the daily rate.',f:'max(0, days - free_days) * rate * containers',v:[['days','Days used',12,'days',0],['free_days','Free days',7,'days',0],['rate','Rate per day',90,'USD',0],['containers','Containers',2,'',0]],x:[['Days to pay','days','max(0, days - free_days)']]},
  {c:'Shipping',t:'Delivery trip cost',u:'USD',d:'Fuel, driver and tolls for one trip.',f:'distance / km_per_litre * fuel_price + hours * driver + tolls',v:[['distance','Round trip',240,'km',0],['km_per_litre','Distance per litre',5,'km',0.1],['fuel_price','Fuel price per litre',1.1,'USD',0],['hours','Driver time',7,'hours',0],['driver','Driver cost per hour',14,'USD',0],['tolls','Tolls and parking',18,'USD',0],['orders','Orders delivered',12,'orders',1]],x:[['Cost per order','USD','(distance / km_per_litre * fuel_price + hours * driver + tolls) / orders']]},
  {c:'Buying',t:'Landed cost',u:'USD',d:'Full cost of an import, with duty on goods, freight and insurance.',f:'(goods + freight + insurance) * (1 + duty / 100) + other',v:[['goods','Cost of goods',8000,'USD',0],['freight','Freight',1800,'USD',0],['insurance','Insurance',95,'USD',0],['duty','Duty',6.5,'%',0],['other','Local charges',450,'USD',0],['units','Units',2000,'units',1]],x:[['Cost per unit','USD','((goods + freight + insurance) * (1 + duty / 100) + other) / units'],['Duty amount','USD','(goods + freight + insurance) * duty / 100']]},
  {c:'Buying',t:'First order with a minimum quantity',u:'USD',d:'What you pay when the supplier has a minimum order.',f:'max(need, minimum) * price + tooling',v:[['need','Units you need',600,'units',0],['minimum','Supplier minimum',1000,'units',0],['price','Price per unit',2.4,'USD',0],['tooling','Tooling or setup',350,'USD',0]],x:[['Extra units you must buy','units','max(0, minimum - need)'],['Cost per needed unit','USD','(max(need, minimum) * price + tooling) / need']]},
  {c:'Buying',t:'Price in your currency',u:'INR',d:'Converts a foreign price and adds the bank fee.',f:'price * rate * (1 + fee / 100)',v:[['price','Foreign price',2500,'USD',0],['rate','Exchange rate',90,'INR',0],['fee','Bank fee',1.5,'%',0]],x:[['Bank fee amount','INR','price * rate * fee / 100']]},
  {c:'Buying',t:'Late payment interest',u:'USD',d:'Interest for paying after the due date.',f:'amount * rate / 100 * days / 365',v:[['amount','Invoice amount',12000,'USD',0],['rate','Interest per year',18,'%',0],['days','Days late',25,'days',0]],x:[['Total to pay','USD','amount + amount * rate / 100 * days / 365']]},
  {c:'Price and profit',t:'Selling price from margin',u:'USD',d:'The price you need for the margin you want.',f:'cost / (1 - margin / 100)',v:[['cost','Cost per unit',24,'USD',0],['margin','Wanted margin',35,'%',0,99]],x:[['Profit per unit','USD','cost / (1 - margin / 100) - cost'],['Markup on cost','%','(1 / (1 - margin / 100) - 1) * 100']]},
  {c:'Price and profit',t:'Profit on an online sale',u:'USD',d:'What is left after fees and shipping.',f:'price - cost - shipping - price * fee / 100',v:[['price','Selling price',49,'USD',0.01],['cost','Product cost',18,'USD',0],['shipping','Shipping and packing',6.5,'USD',0],['fee','Marketplace fee',15,'%',0,100]],x:[['Margin','%','(price - cost - shipping - price * fee / 100) / price * 100']]},
  {c:'Price and profit',t:'Break-even units',u:'units',d:'How many units pay back the fixed cost.',f:'roundup(fixed / (price - cost))',v:[['fixed','Fixed cost',9000,'USD',0],['price','Selling price',35,'USD',0],['cost','Cost per unit',20,'USD',0]],x:[['Profit per unit','USD','price - cost'],['Sales at break-even','USD','roundup(fixed / (price - cost)) * price']]},
  {c:'Price and profit',t:'Extra sales needed after a discount',u:'%',d:'How much more you must sell to keep the same profit.',f:'(margin / (margin - discount) - 1) * 100',v:[['margin','Margin today',30,'%',0,100],['discount','Discount',10,'%',0,100]],x:[['Margin after the discount','%','(margin - discount) / (100 - discount) * 100']]},
  {c:'Stock',t:'Reorder point',u:'units',d:'Order again when stock falls to this level.',f:'roundup(daily * lead_time + safety)',v:[['daily','Used per day',42,'units',0],['lead_time','Lead time',21,'days',0],['safety','Safety stock',250,'units',0],['stock','Stock now',1400,'units',0]],x:[['Days until you must order','days','if(daily > 0, max(0, (stock - daily * lead_time - safety) / daily), 0)']]},
  {c:'Stock',t:'Days of stock left',u:'days',d:'How long the stock lasts at today’s use.',f:'(stock + incoming) / daily',v:[['stock','Stock now',3600,'units',0],['incoming','Confirmed incoming',900,'units',0],['daily','Used per day',150,'units',0.001]],x:[['Weeks','weeks','(stock + incoming) / daily / 7']]},
  {c:'Stock',t:'Cost of holding stock',u:'USD',d:'Money, space and loss for the stock you keep.',f:'value * (capital + storage + loss) / 100',v:[['value','Average stock value',85000,'USD',0],['capital','Cost of money',9,'%',0],['storage','Storage',6,'%',0],['loss','Damage and old stock',4,'%',0]],x:[['Per month','USD','value * (capital + storage + loss) / 100 / 12']]},
  {c:'Warehouse',t:'Pallets needed',u:'pallets',d:'From units to cartons to pallets.',f:'roundup(roundup(units / per_carton) / per_pallet)',v:[['units','Units',5000,'units',0],['per_carton','Units per carton',24,'units',1],['per_pallet','Cartons per pallet',40,'cartons',1]],x:[['Cartons','cartons','roundup(units / per_carton)']]},
  {c:'Warehouse',t:'People needed for picking',u:'people',d:'From order lines and seconds per line.',f:'roundup(orders * lines * seconds / 3600 / (hours * efficiency / 100))',v:[['orders','Orders per day',450,'orders',0],['lines','Lines per order',3.2,'lines',0],['seconds','Time per line',50,'seconds',0],['hours','Shift',8,'hours',0.5],['efficiency','Productive time',80,'%',1,100]],x:[['Picking hours','hours','orders * lines * seconds / 3600']]},
  {c:'Warehouse',t:'Packing cost per order',u:'USD',d:'Box, filler, tape and packing time.',f:'box + filler + tape + minutes / 60 * wage',v:[['box','Box',0.85,'USD',0],['filler','Filler',0.2,'USD',0],['tape','Tape and label',0.12,'USD',0],['minutes','Packing time',3,'minutes',0],['wage','Pay per hour',12,'USD',0],['orders','Orders per month',3000,'orders',0]],x:[['Cost per month','USD','(box + filler + tape + minutes / 60 * wage) * orders']]},
  {c:'Warehouse',t:'Pallet storage bill',u:'USD',d:'Monthly storage with handling in and out.',f:'pallets * rate * months + pallets * handling * 2',v:[['pallets','Pallets',80,'pallets',0],['rate','Rate per pallet per month',11,'USD',0],['months','Months',3,'months',0],['handling','Handling per pallet move',4,'USD',0]],x:[['Cost per pallet','USD','rate * months + handling * 2']]},
  {c:'Production',t:'Machine time for an order',u:'hours',d:'Setup plus running time, with lost time included.',f:'(setup + quantity * cycle / 60) / 60 / (efficiency / 100)',v:[['quantity','Pieces',2400,'pcs',0],['cycle','Time per piece',35,'seconds',0],['setup','Setup',90,'minutes',0],['efficiency','Efficiency',85,'%',1,100],['shift','Hours per day',16,'hours',1]],x:[['Days','days','(setup + quantity * cycle / 60) / 60 / (efficiency / 100) / shift']]},
  {c:'Production',t:'Pieces to start with scrap',u:'pcs',d:'How many to start so enough good pieces are left.',f:'roundup(good / (1 - scrap / 100))',v:[['good','Good pieces needed',1000,'pcs',0],['scrap','Scrap',4,'%',0,99]],x:[['Expected scrap','pcs','roundup(good / (1 - scrap / 100)) - good']]},
  {c:'Production',t:'Plate weight',u:'kg',d:'Weight of metal plates from size and material.',f:'length * width * thickness * density / 1000000 * pieces',v:[['length','Length',1200,'mm',0],['width','Width',800,'mm',0],['thickness','Thickness',10,'mm',0],['density','Material',7.85,'',0,null,[['Steel (7.85 g/cm³)',7.85],['Aluminium (2.70 g/cm³)',2.7],['Copper (8.96 g/cm³)',8.96]]],['pieces','Pieces',4,'pcs',0]],x:[['Weight of one piece','kg','length * width * thickness * density / 1000000']]}
 ];
 const toConfig=t=>({title:t.t,unit:t.u,description:t.d,formula:t.f,variables:t.v.map(v=>({name:v[0],label:v[1],defaultValue:v[2],unit:v[3],min:v[4]??null,max:v[5]??null,step:1,options:v[6]})),extra:(t.x||[]).map(x=>({label:x[0],unit:x[1],formula:x[2]}))});
 let vars=[],extra=[],active=null,vals=null,group='All';

 /* ---------- 1. templates ---------- */
 const groups=['All',...new Set(T.map(t=>t.c))];
 function gallery(){
  $('b-groups').innerHTML=groups.map(g=>'<button type="button" data-group="'+esc(g)+'" aria-pressed="'+(g===group)+'">'+esc(g)+'</button>').join('');
  const q=$('b-find').value.trim().toLowerCase(),list=T.map((t,i)=>[t,i]).filter(([t])=>(group==='All'||t.c===group)&&(!q||(t.t+' '+t.d+' '+t.c).toLowerCase().includes(q)));
  $('b-templates').innerHTML=list.map(([t,i])=>'<button type="button" class="ex-card" data-template="'+i+'" aria-pressed="'+(active?.title===t.t)+'"><strong>'+esc(t.t)+'</strong><span>'+esc(t.d)+'</span></button>').join('')||'<p class="muted-small">Nothing found. Start with an empty calculator and write your own.</p>';
 }
 $('b-groups').addEventListener('click',e=>{const b=e.target.closest('[data-group]');if(b){group=b.dataset.group;gallery();}});
 $('b-find').addEventListener('input',gallery);
 $('b-templates').addEventListener('click',e=>{const b=e.target.closest('[data-template]');if(b){load(toConfig(T[b.dataset.template]));gallery();$('b-build').scrollIntoView({behavior:'smooth',block:'start'});}});
 $('b-empty').addEventListener('click',()=>{load({title:'My calculator',unit:'',description:'',formula:'value_1 * value_2',variables:[{name:'value_1',label:'Value 1',defaultValue:10,unit:'',step:1},{name:'value_2',label:'Value 2',defaultValue:5,unit:'',step:1}]});gallery();$('b-title').focus();$('b-title').select();});

 /* ---------- 2. inputs ---------- */
 const optText=o=>(o||[]).map(x=>x[0]+' = '+x[1]).join('\n');
 function drawInputs(open){
  $('b-inputs').innerHTML=vars.map((v,i)=>{const id='b'+i+'-';return '<div class="b-input" data-i="'+i+'"><div class="b-row"><div class="field"><label for="'+id+'label">Name</label><input id="'+id+'label" data-k="label" maxlength="60" value="'+esc(v.label)+'"></div><div class="field"><label for="'+id+'def">Start value</label><input id="'+id+'def" data-k="defaultValue" type="number" step="any" value="'+esc(Number.isFinite(v.defaultValue)?v.defaultValue:'')+'"></div><div class="field"><label for="'+id+'unit">Unit</label><input id="'+id+'unit" data-k="unit" maxlength="20" placeholder="kg, %" value="'+esc(v.unit)+'"></div><button type="button" class="b-x" data-remove aria-label="Remove '+esc(v.label)+'">✕</button></div><details'+(open===i?' open':'')+'><summary>In the formula: <code>'+esc(v.name)+'</code> · limits and choices</summary><div class="b-row b-adv"><div class="field"><label for="'+id+'name">Short name</label><input id="'+id+'name" data-k="name" maxlength="32" spellcheck="false" value="'+esc(v.name)+'"></div><div class="field"><label for="'+id+'min">Smallest value</label><input id="'+id+'min" data-k="min" type="number" step="any" value="'+esc(v.min??'')+'"></div><div class="field"><label for="'+id+'max">Largest value</label><input id="'+id+'max" data-k="max" type="number" step="any" value="'+esc(v.max??'')+'"></div></div><div class="field"><label for="'+id+'opt">Choices instead of typing (one per line: name = number)</label><textarea id="'+id+'opt" data-k="options" rows="2" placeholder="Air freight = 6000&#10;Courier = 5000">'+esc(optText(v.options))+'</textarea></div></details></div>';}).join('');
  $('b-count').textContent=vars.length+' of '+B.MAX;$('b-add').disabled=vars.length>=B.MAX;chips();
 }
 const slugName=(label,skip)=>{let n=label.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,28);if(!n||/^\d/.test(n))n='value_'+n;n=n.replace(/_+$/,'');if(!B.validName(n))n+='_value';let out=n,k=2;while(vars.some((v,i)=>i!==skip&&v.name===out))out=n+'_'+k++;return out;};
 /* A new short name is also changed inside every formula */
 function rename(i,name){
  const old=vars[i].name;if(name===old)return;const swap=f=>f.replace(/[A-Za-z_][A-Za-z0-9_]*/g,w=>w===old?name:w);
  vars[i].name=name;$('b-formula').value=swap($('b-formula').value);extra.forEach(x=>x.formula=swap(x.formula));drawExtra();
 }
 $('b-inputs').addEventListener('input',e=>{
  const row=e.target.closest('[data-i]'),k=e.target.dataset.k;if(!row||!k||k==='name')return;const v=vars[row.dataset.i],x=e.target.value;
  if(k==='defaultValue')v[k]=x.trim()===''?NaN:Number(x);
  else if(k==='min'||k==='max')v[k]=x.trim()===''?null:Number(x);
  else if(k==='options')v.options=x.split('\n').filter(l=>l.trim()).map(l=>{const at=l.lastIndexOf('=');return at<0?[l,'']:[l.slice(0,at).trim(),l.slice(at+1).trim()===''?'':Number(l.slice(at+1))];}).map(o=>o[1]===''?[o[0],NaN]:o);
  else v[k]=x;
  refresh();
 });
 $('b-inputs').addEventListener('change',e=>{
  const row=e.target.closest('[data-i]'),k=e.target.dataset.k;if(!row)return;const i=+row.dataset.i;
  if(k==='label'&&vars[i].fresh){rename(i,slugName(e.target.value,i));vars[i].fresh=false;drawInputs();refresh();}
  if(k==='name'){const n=e.target.value.trim().replace(/\s+/g,'_');if(!B.validName(n)||vars.some((v,j)=>j!==i&&v.name===n)){e.target.value=vars[i].name;say('Use letters, numbers and _ for a short name, and use each name once.');return;}rename(i,n);drawInputs(i);refresh();}
 });
 $('b-inputs').addEventListener('click',e=>{const b=e.target.closest('[data-remove]');if(!b)return;if(vars.length<2){say('Keep at least one input.');return;}vars.splice(b.closest('[data-i]').dataset.i,1);drawInputs();refresh();});
 $('b-add').addEventListener('click',()=>{const label='Value '+(vars.length+1);vars.push({name:slugName(label,-1),label,defaultValue:1,unit:'',min:null,max:null,step:1,fresh:true});drawInputs();refresh();const el=$('b'+(vars.length-1)+'-label');el.focus();el.select();});

 /* ---------- 3. formula ---------- */
 let target=$('b-formula');
 document.addEventListener('focusin',e=>{if(e.target.matches('#b-formula,[data-x=formula]'))target=e.target;});
 function chips(){
  $('b-chips').innerHTML='<span>Inputs</span>'+vars.map(v=>'<button type="button" data-put="'+esc(v.name)+'" title="'+esc(v.label)+'">'+esc(v.name)+'</button>').join('')+'<span>Signs</span>'+['+','-','*','/','(',')'].map(s=>'<button type="button" data-put="'+s+'">'+({'*':'×','/':'÷','-':'−'}[s]||s)+'</button>').join('')+'<span>Functions</span>'+['max(','min(','round(','roundup(','if('].map(s=>'<button type="button" data-put="'+s+'">'+s+')</button>').join('');
 }
 $('b-chips').addEventListener('click',e=>{const b=e.target.closest('[data-put]');if(!b)return;if(!document.contains(target))target=$('b-formula');const a=target.selectionStart??target.value.length,z=target.selectionEnd??a,put=/^[-+*/]$/.test(b.dataset.put)?' '+b.dataset.put+' ':b.dataset.put;target.setRangeText(put,a,z,'end');target.focus();target.dispatchEvent(new Event('input',{bubbles:true}));});
 function drawExtra(){$('b-extra').innerHTML=extra.map((x,i)=>'<div class="b-input" data-e="'+i+'"><div class="b-row"><div class="field"><label for="x'+i+'l">Extra result</label><input id="x'+i+'l" data-x="label" maxlength="60" value="'+esc(x.label)+'"></div><div class="field"><label for="x'+i+'u">Unit</label><input id="x'+i+'u" data-x="unit" maxlength="24" value="'+esc(x.unit)+'"></div><button type="button" class="b-x" data-drop aria-label="Remove this result">✕</button></div><div class="field"><label for="x'+i+'f">Formula</label><input id="x'+i+'f" data-x="formula" maxlength="240" spellcheck="false" value="'+esc(x.formula)+'"></div></div>').join('');$('b-add-extra').disabled=extra.length>=3;}
 $('b-extra').addEventListener('input',e=>{const row=e.target.closest('[data-e]');if(row&&e.target.dataset.x){extra[row.dataset.e][e.target.dataset.x]=e.target.value;refresh();}});
 $('b-extra').addEventListener('click',e=>{const b=e.target.closest('[data-drop]');if(b){extra.splice(b.closest('[data-e]').dataset.e,1);drawExtra();refresh();}});
 $('b-add-extra').addEventListener('click',()=>{extra.push({label:'Extra result',unit:'',formula:$('b-formula').value});drawExtra();refresh();$('x'+(extra.length-1)+'l').select();});

 /* ---------- live preview ---------- */
 const say=m=>{const el=$('b-status');el.textContent=m;el.className='formula-status '+(m?'invalid':'valid');};
 function read(){return B.normalize({title:$('b-title').value,unit:$('b-unit').value,description:$('b-desc').value,formula:$('b-formula').value,variables:vars,extra});}
 function refresh(){
  try{
   const cfg=read(),start=B.defaults(cfg);B.results(cfg,start);
   const seen=new Set();[cfg.formula,...(cfg.extra||[]).map(x=>x.formula)].forEach(f=>B.used(f).forEach(n=>seen.add(n)));
   const idle=cfg.variables.filter(v=>!seen.has(v.name)).map(v=>v.label);
   active=cfg;$('b-status').className='formula-status valid';$('b-status').textContent='✓ The formula works.'+(idle.length?' Not used yet: '+idle.join(', ')+'.':'');
   $('b-prev-title').textContent=cfg.title;$('b-prev-desc').textContent=cfg.description;$('b-form').innerHTML=B.fields(cfg,'p_');calc();share();$('b-share').hidden=false;
  }catch(e){say(e.message);$('b-share').hidden=true;$('b-out').innerHTML='<p class="muted-small">The result is shown again when the setup is complete.</p>';}
 }
 function calc(){try{vals=B.values(active,$('b-form'));$('b-out').innerHTML=B.resultHtml(active,vals);$('b-csv').disabled=false;}catch(e){$('b-out').innerHTML='<p class="plain-warn">'+esc(e.message)+'</p>';$('b-csv').disabled=true;}}
 $('b-form').addEventListener('input',calc);$('b-form').addEventListener('submit',e=>e.preventDefault());
 ['b-title','b-unit','b-desc','b-formula'].forEach(id=>$(id).addEventListener('input',refresh));
 function load(cfg){cfg=B.normalize(cfg);$('b-title').value=cfg.title;$('b-unit').value=cfg.unit;$('b-desc').value=cfg.description;$('b-formula').value=cfg.formula;vars=cfg.variables.map(v=>({...v}));extra=(cfg.extra||[]).map(x=>({...x}));drawInputs();drawExtra();refresh();}

 /* ---------- save and share ---------- */
 function share(){
  const code=B.encode(active),link=new URL(location.href);link.hash=code;$('b-link').value=link.href;
  const embed=new URL('../embed/',location.href);embed.hash=code;$('b-embed').value='<iframe src="'+esc(embed.href)+'" title="'+esc(active.title)+'" loading="lazy" style="width:100%;min-height:560px;border:0;border-radius:12px" sandbox="allow-scripts allow-forms allow-downloads allow-popups allow-popups-to-escape-sandbox"></iframe>';
 }
 const saved=()=>{try{const a=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(a)?a.filter(x=>x&&typeof x==='object'&&Array.isArray(x.variables)):[];}catch(_){return [];}};
 function drawSaved(){const all=saved();$('b-saved').innerHTML=all.length?all.map((c,i)=>'<div class="saved-config"><div><strong>'+esc(c.title)+'</strong><p>'+esc(c.description||c.formula)+'</p></div><div class="saved-config-actions"><button type="button" class="btn secondary" data-open="'+i+'">Open</button><button type="button" class="text-button danger-text" data-del="'+i+'">Delete</button></div></div>').join(''):'<p class="muted-small">Nothing saved yet. Press Save under the preview to keep a calculator here.</p>';}
 const flash=(b,t)=>{const o=b.dataset.label||b.textContent;b.dataset.label=o;b.textContent=t;setTimeout(()=>b.textContent=o,1600);};
 $('b-save').addEventListener('click',e=>{try{const all=saved().filter(c=>c.title!==active.title);all.unshift({...active,savedAt:new Date().toISOString()});localStorage.setItem(KEY,JSON.stringify(all.slice(0,30)));drawSaved();flash(e.currentTarget,'Saved ✓');}catch(_){flash(e.currentTarget,'Not saved');}});
 $('b-saved').addEventListener('click',e=>{const o=e.target.closest('[data-open]'),d=e.target.closest('[data-del]');if(o){try{load(saved()[o.dataset.open]);gallery();$('b-build').scrollIntoView({behavior:'smooth'});}catch(err){say(err.message);}}if(d){const all=saved();if(!confirm('Delete “'+all[d.dataset.del].title+'” from this browser?'))return;all.splice(d.dataset.del,1);localStorage.setItem(KEY,JSON.stringify(all));drawSaved();}});
 $('b-csv').addEventListener('click',()=>B.csv(B.slug(active.title)+'-result.csv',active,vals));
 $('b-copy-link').addEventListener('click',e=>copyText($('b-link').value,e.currentTarget));
 $('b-copy-embed').addEventListener('click',e=>copyText($('b-embed').value,e.currentTarget));
 $('b-export').addEventListener('click',()=>B.save(B.slug(active.title)+'.json',new Blob([JSON.stringify(active,null,2)],{type:'application/json'})));
 $('b-import').addEventListener('change',async e=>{const f=e.target.files?.[0];if(!f)return;try{if(f.size>100000)throw Error('it is too large');load(JSON.parse(await f.text()));gallery();}catch(err){say('This file could not be opened: '+err.message);}e.target.value='';});

 $('b-functions').innerHTML=Object.entries({if:[0,0,0,'Choose between two values','if(qty > 1000, price_low, price_high)'],...B.FUNCS}).filter(([k])=>!['ceil','floor','log','exp'].includes(k)).map(([k,f])=>'<tr><td><code>'+k+'()</code></td><td>'+esc(f[3])+'</td><td><code>'+esc(f[4])+'</code></td></tr>').join('');
 let opened=false;
 if(location.hash.length>1)try{load(B.decode(location.hash.slice(1)));opened=true;}catch(e){load(toConfig(T[1]));say('The shared calculator could not be opened: '+e.message);opened=true;}
 if(!opened)load(toConfig(T[1]));
 gallery();drawSaved();window.FK_TEMPLATES=T.map(toConfig);
})();
