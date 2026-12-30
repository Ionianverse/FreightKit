/* The visual part of every calculator page: the answer in words, charts, "What if" and side-by-side comparison.
   app.js calls FK_VIEW.panel() for the result box and FK_VIEW.after() when a result is drawn.
   VIEW[slug]: say(v,g,n) = one plain sentence, chart(v,g,n,r) = picture, vary = first field of "What if", metric = row to follow. */
(()=>{
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COLORS=['#257de0','#f47230','#00b894','#f2a600','#ee7fac','#008a17','#6a4ce2'];
const F=window.FK_CALC||{},money=(x,d)=>F.money(x,d),num=(x,d=1)=>F.num(x,d);
/* First number in a result text: "$1,250.00" "120 kg (264 lb)" "-3 days" */
const toNum=t=>{const m=/(\d[\d,]*(?:\.\d+)?)/.exec(String(t??''));if(!m)return NaN;const x=Number(m[1].replace(/,/g,''));return /^\s*-/.test(t)?-x:x;};
const ok=Number.isFinite;

/* ---------- charts ---------- */
/* items: [label, value, text shown, highlight?] */
function bars(title,items,target){
 items=items.filter(x=>x&&ok(x[1]));if(items.length<2&&!target)return '';
 const max=Math.max(...items.map(x=>Math.abs(x[1])),target?target[1]:0);if(!(max>0))return '';
 const any=items.some(x=>x[3]);
 return '<div class="viz"><h3>'+esc(title)+'</h3><div class="vbars">'+items.map(x=>'<div class="vbar"><span class="vlab">'+esc(x[0])+'</span><span class="vtrack"><i class="'+(any&&!x[3]?'dim':'')+'" style="width:'+Math.max(0.6,Math.abs(x[1])/max*100).toFixed(1)+'%"></i>'+(target?'<b style="left:'+(target[1]/max*100).toFixed(1)+'%"></b>':'')+'</span><span class="vval">'+esc(x[2])+'</span></div>').join('')+'</div>'+(target?'<p class="vnote"><span class="vdash"></span>'+esc(target[0])+'</p>':'')+'</div>';
}
/* One bar split into its parts, with a legend that carries the numbers */
function parts(title,items){
 items=items.filter(x=>x&&x[1]>0);const sum=items.reduce((s,x)=>s+x[1],0);if(items.length<2||!(sum>0))return '';
 return '<div class="viz"><h3>'+esc(title)+'</h3><div class="vstack" aria-hidden="true">'+items.map((x,i)=>'<i style="flex:'+(x[1]/sum).toFixed(4)+' 1 0;background:'+COLORS[i%COLORS.length]+'" title="'+esc(x[0]+': '+x[2])+'"></i>').join('')+'</div><ul class="vlegend">'+items.map((x,i)=>'<li><i style="background:'+COLORS[i%COLORS.length]+'"></i><span>'+esc(x[0])+'</span><strong>'+esc(x[2])+'</strong><em>'+(x[1]/sum*100).toFixed(1)+'%</em></li>').join('')+'</ul></div>';
}
function ticks(lo,hi,n=4){const span=hi-lo||1,raw=span/n,p=10**Math.floor(Math.log10(raw)),step=[1,2,2.5,5,10].map(k=>k*p).find(k=>k>=raw)||raw,out=[];for(let t=Math.ceil(lo/step-1e-9)*step;t<=hi+step*1e-6;t+=step)out.push(Number(t.toPrecision(12)));return out;}
const short=x=>{const a=Math.abs(x);return a>=1e9?num(x/1e9,1)+'B':a>=1e6?num(x/1e6,1)+'M':a>=1e4?num(x/1e3,1)+'K':num(x,a<1?3:a<10?2:a<100?1:0);};
/* series: [{name, y:[...]}] over xs; mark = x value to point at; fmt formats y in the tooltip */
let plots=0;const PLOT={};
function lines(title,xs,series,opt={}){
 const W=440,H=210,L=46,R=14,T=12,B=34,all=series.flatMap(s=>s.y).filter(ok);if(xs.length<2||!all.length)return '';
 let lo=opt.zero===false?Math.min(...all):Math.min(0,...all),hi=Math.max(...all);if(hi===lo){hi=lo+Math.abs(lo||1)*0.2;lo-=Math.abs(lo||1)*0.2;}if(opt.zero===false){const pad=(hi-lo)*0.12;hi+=pad;lo=lo>=0?Math.max(0,lo-pad):lo-pad;}
 const X=x=>L+(x-xs[0])/(xs[xs.length-1]-xs[0])*(W-L-R),Y=y=>H-B-(y-lo)/(hi-lo)*(H-T-B),id='p'+(++plots);
 PLOT[id]={xs,series,X,Y,opt,L,R,W};const keys=Object.keys(PLOT);if(keys.length>8)delete PLOT[keys[0]];
 let s='<svg class="vplot" data-plot="'+id+'" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(title)+'">';
 ticks(lo,hi).forEach(t=>{s+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(t).toFixed(1)+'" y2="'+Y(t).toFixed(1)+'" class="vgrid"/><text x="'+(L-6)+'" y="'+(Y(t)+3.5).toFixed(1)+'" text-anchor="end">'+esc(short(t))+'</text>';});
 (opt.xt?opt.xt:ticks(xs[0],xs[xs.length-1],5).map(t=>[t,short(t)])).forEach(([t,l])=>{s+='<text x="'+X(t).toFixed(1)+'" y="'+(H-B+15)+'" text-anchor="middle">'+esc(l)+'</text>';});
 if(opt.x)s+='<text x="'+((L+W-R)/2)+'" y="'+(H-3)+'" text-anchor="middle" class="vax">'+esc(opt.x)+'</text>';
 if(ok(opt.mark)&&opt.mark>=xs[0]&&opt.mark<=xs[xs.length-1])s+='<line x1="'+X(opt.mark).toFixed(1)+'" x2="'+X(opt.mark).toFixed(1)+'" y1="'+T+'" y2="'+(H-B)+'" class="vmark"/>';
 series.forEach((q,i)=>{const c=COLORS[i%COLORS.length];let d='',pen=false;q.y.forEach((y,k)=>{if(!ok(y)){pen=false;return;}d+=(pen?'L':'M')+X(xs[k]).toFixed(1)+' '+Y(y).toFixed(1);pen=true;});s+='<path d="'+d+'" stroke="'+c+'"'+(q.dash?' stroke-dasharray="5 4"':'')+'/>';
  if(ok(opt.mark)&&!q.noDot){let k=0;xs.forEach((x,j)=>{if(ok(q.y[j])&&Math.abs(x-opt.mark)<Math.abs(xs[k]-opt.mark))k=j;});if(ok(q.y[k])&&Math.abs(xs[k]-opt.mark)<=(xs[xs.length-1]-xs[0])/xs.length)s+='<circle cx="'+X(xs[k]).toFixed(1)+'" cy="'+Y(q.y[k]).toFixed(1)+'" r="4.5" fill="'+c+'" stroke="#fff" stroke-width="2"/>';}});
 s+='<g class="vhover" hidden><line y1="'+T+'" y2="'+(H-B)+'"/></g></svg>';
 return '<div class="viz"><h3>'+esc(title)+'</h3>'+(series.length>1?'<p class="vkey">'+series.map((q,i)=>'<span><i style="background:'+COLORS[i%COLORS.length]+'"></i>'+esc(q.name)+'</span>').join('')+'</p>':'')+'<div class="vplot-box">'+s+'<div class="vtip" hidden></div></div>'+(opt.note?'<p class="vnote">'+esc(opt.note)+'</p>':'')+'</div>';
}
document.addEventListener('pointermove',e=>{const svg=e.target.closest?.('svg.vplot');document.querySelectorAll('.vtip:not([hidden])').forEach(t=>{if(!svg||!svg.parentNode.contains(t)){t.hidden=true;t.parentNode.querySelector('.vhover').setAttribute('hidden','');}});
 if(!svg)return;const p=PLOT[svg.dataset.plot];if(!p)return;const b=svg.getBoundingClientRect(),px=(e.clientX-b.left)/b.width*p.W;let k=0;p.xs.forEach((x,j)=>{if(Math.abs(p.X(x)-px)<Math.abs(p.X(p.xs[k])-px))k=j;});
 const g=svg.querySelector('.vhover'),x=p.X(p.xs[k]);g.removeAttribute('hidden');g.firstChild.setAttribute('x1',x);g.firstChild.setAttribute('x2',x);
 const tip=svg.parentNode.querySelector('.vtip');tip.innerHTML='<strong>'+esc((p.opt.x?p.opt.x+': ':'')+(p.opt.fx?p.opt.fx(p.xs[k]):num(p.xs[k],2)))+'</strong>'+p.series.filter(q=>ok(q.y[k])).map(q=>'<span>'+(p.series.length>1?esc(q.name)+': ':'')+esc((p.opt.fmt||(y=>num(y,2)))(q.y[k]))+'</span>').join('');tip.hidden=false;const left=x/p.W*b.width;tip.style.left=Math.max(0,Math.min(b.width-tip.offsetWidth,left+(left>b.width/2?-tip.offsetWidth-10:10)))+'px';},{passive:true});
/* One layer of cartons seen from above */
function plan(d,what){
 if(!d||!d.n||d.n>1500)return '';const W=440,k=(W-4)/d.L,H=d.W*k+4,out=[];
 const block=(x0,y0,w,h,a,b,cls)=>{const nx=Math.floor(w/a+1e-9),ny=Math.floor(h/b+1e-9);for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)out.push('<rect class="'+cls+'" x="'+(2+(x0+i*a)*k+0.7).toFixed(1)+'" y="'+(2+(y0+j*b)*k+0.7).toFixed(1)+'" width="'+Math.max(0.5,a*k-1.4).toFixed(1)+'" height="'+Math.max(0.5,b*k-1.4).toFixed(1)+'" rx="1.5"/>');};
 if(d.cut==='x'){const x=d.i*d.a;block(0,0,x,d.W,d.a,d.b,'cs');block(x,0,d.L-x,d.W,d.b,d.a,'cr');}
 else if(d.cut==='y'){const y=d.i*d.b;block(0,0,d.L,y,d.a,d.b,'cs');block(0,y,d.L,d.W-y,d.b,d.a,'cr');}
 else block(0,0,d.L,d.W,d.a,d.b,'cs');
 return '<div class="viz"><h3>'+esc(what)+'</h3><svg class="vplan" viewBox="0 0 '+W+' '+H.toFixed(0)+'" role="img" aria-label="'+esc(what+': '+d.n+' cartons')+'"><rect class="cf" x="1" y="1" width="'+(W-2)+'" height="'+(H-2).toFixed(1)+'" rx="3"/>'+out.join('')+'</svg><p class="vkey"><span><i style="background:'+COLORS[0]+'"></i>Straight</span>'+(d.r?'<span><i style="background:'+COLORS[2]+'"></i>Turned 90°</span>':'')+'</p></div>';
}
const range=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
const has=x=>ok(x);

/* ---------- one entry per calculator ---------- */
const VIEW={
'volumetric-weight':{vary:'height',
 say:(v,g)=>g('Billed on').startsWith('Volume')?'The cargo is light for its size, so you pay for the space it takes. A smaller carton would lower the bill.':g('Billed on').startsWith('Both')?'Weight and size cost the same here.':'The cargo is heavy for its size, so the scale weight decides. A smaller carton would not lower the bill.',
 chart:(v,g,n)=>bars('What decides the price',[['Volumetric',n('Volumetric weight'),num(n('Volumetric weight'))+' kg',n('Volumetric weight')>=n('Actual weight')],['Actual',n('Actual weight'),num(n('Actual weight'))+' kg',n('Actual weight')>=n('Volumetric weight')]])},
'cbm-calculator':{vary:'qty',
 say:(v,g)=>'The cargo takes about '+g("Share of a 20'")+' of a 20-foot container by volume.',
 chart:(v,g,n)=>{const c=n('Total volume');return bars('Space in common containers (inside volume)',[['20 ft',c/33.2*100,num(c/33.2*100)+'%'],['40 ft',c/67.6*100,num(c/67.6*100)+'%'],['40 ft high cube',c/76*100,num(c/76*100)+'%']],['One full container = 100%',100]);}},
'container-load':{vary:'ch',
 say:(v,g)=>g('Limited by')==='Space'?'Space is the limit. The cartons fill '+g('Space used')+' of the volume'+(parseFloat(g('Space used'))<99?'; the rest is gaps.':'.'):'Weight is the limit. The container is heavy enough before it is full.',
 chart:(v,g,n,r)=>plan(r.draw,'One layer, seen from above')},
'cartons-per-pallet':{vary:'ch',
 say:(v,g)=>g('Cartons per layer')+' cartons in each layer, '+g('Layers')+' layers high. They cover '+g('Pallet area covered')+' of the pallet.'+(g('Limited by').startsWith('Weight')?' The weight limit is reached before the pallet is full.':''),
 chart:(v,g,n,r)=>plan(r.draw,'One layer, seen from above')},
'freight-class':{vary:'height',metric:'Density',
 say:(v,g)=>'The density is '+g('Density').split(' (')[0]+'. '+(g('To reach')?'Packing it smaller could move it to a lower, cheaper class.':'This is the lowest class on the scale.'),
 chart:(v,g,n,r)=>{const cl=['400','300','250','175','125','100','92.5','85','70','65','60','55','50'],me=/Class ([\d.]+)/.exec(r.rows[0][1])[1];return '<div class="viz"><h3>Where your cargo is on the scale</h3><div class="vscale">'+cl.map(c=>'<span class="'+(c===me?'on':'')+'">'+c+'</span>').join('')+'</div><p class="vends"><span>Bulky, higher rate</span><span>Dense, lower rate</span></p></div>';}},
'demurrage-detention':{vary:'used',
 say:(v,g,n)=>n('Total')===0?'You are inside the free days, so there is no charge yet.':(n('Chargeable days per container')||(n('Chargeable demurrage')+n('Chargeable detention')))+' chargeable days per container after the free days.',
 chart:(v,g,n)=>has(n('Demurrage'))?parts('Where the charge comes from',[['Demurrage (in port)',n('Demurrage'),g('Demurrage')],['Detention (outside)',n('Detention'),g('Detention')]]):''},
'freight-cost-per-kg':{vary:'weight',
 say:(v,g)=>'Moving one tonne costs '+g('Cost per tonne')+'.'+(g('Freight as')?' Freight is '+g('Freight as')+' of the goods value.':'')},
'air-vs-sea':{vary:'airrate',metric:'Difference after',
 say:(v,g,n,r)=>{const w=r.rows[0][1];return w==='Equal'?'Both cost the same when time is counted.':w+' is better by '+g('Difference after')+' when the '+g('Transit days')+' days saved are counted as money.';},
 chart:(v,g,n)=>{const a=n('Air freight total'),s=n('Sea freight total'),t=n('Value of the time');return bars('Real cost, with the value of time',[['Air',a,g('Air freight total'),a<=s+t],['Sea + waiting time',s+t,money(s+t),s+t<=a],['Sea, freight only',s,g('Sea freight total')]]);}},
'lcl-vs-fcl':{vary:'cbm',metric:'LCL total',
 say:(v,g,n,r)=>{const w=r.rows[0][1];return w==='Equal'?'Both cost the same.':w+' is cheaper by '+g('Difference')+' for this volume.'+(n('Containers needed')===1&&/CBM$/.test(g('FCL becomes'))&&!/Above/.test(g('FCL becomes'))?' The choice changes at about '+g('FCL becomes')+'.':'');},
 chart:(v,g,n,r,calc)=>{const top=Math.max(30,v.cbm*1.5),xs=range(1,top,58),run=xs.map(x=>calc({...v,cbm:x,tonnes:ok(v.tonnes)&&v.cbm>0?v.tonnes*x/v.cbm:NaN}));const y=l=>run.map(q=>q?toNum(q.rows.find(z=>z[0]===l)[1]):NaN);return lines('Cost by volume',xs,[{name:'LCL (shared)',y:y('LCL total')},{name:'FCL (full container)',y:y('FCL total')}],{x:'CBM',mark:v.cbm,fmt:x=>money(x),fx:x=>num(x,1)});}},
'cargo-insurance':{vary:'value',
 say:(v,g)=>'You pay '+g('Premium')+' to protect '+g('Insured value')+'.'},
'parcel-dim-weight':{vary:'height',
 say:(v,g)=>g('Billed on').startsWith('DIM')?'The box is too big for its weight. '+g('To avoid')+' would avoid the size charge.':'The box size is fine. The scale weight decides the price.',
 chart:(v,g,n)=>bars('What decides the price',[['Size (DIM)',n('DIM weight'),g('DIM weight'),n('DIM weight')>n('Actual')],['Scale weight',n('Actual'),g('Actual'),n('DIM weight')<=n('Actual')]])},
'shipment-consolidation':{vary:'combined',
 say:(v,g,n,r)=>r.rows[0][0]==='Saving'?'One joined shipment costs '+g('Saving %')+' less than sending them one by one.':'Joining costs more here. Keep the shipments separate.',
 chart:(v,g,n)=>{const a=n('Separate'),b=n('Consolidated');return bars('Compare the two ways',[['Separate',a,g('Separate'),a<=b],['Joined',b,g('Consolidated'),b<=a]]);}},
'transport-cost-per-delivery':{vary:'deliveries',
 say:(v,g,n)=>n('Fixed')>=n('Variable')?'Most of the cost is fixed. More deliveries on the same route lower it.':'Most of the cost is variable. Distance and fuel matter most.',
 chart:(v,g,n)=>parts('Cost of one delivery',[['Fixed (vehicle, driver)',n('Fixed'),g('Fixed')],['Variable (fuel, distance)',n('Variable'),g('Variable')]])},
'shipment-co2':{vary:'weight',
 say:(v,g)=>'That is '+g('Per tonne')+' for every tonne of cargo over '+g('Total distance')+'.',
 chart:(v,g,n,r)=>v.legs==='1'?bars('The same trip by other modes (kg CO₂)',r.table.rows.map(x=>[x[0],toNum(x[2]),x[2],Math.abs(toNum(x[2])-toNum(/\(([^)]*)/.exec(r.rows[0][1])[1]))<0.06])):bars('CO₂ by leg (kg)',r.table.rows.map(x=>[x[0],toNum(x[2]),x[2]]))},
'landed-cost':{vary:'dutyrate',
 say:(v,g)=>'Import costs add '+g('Added on top')+' to the product price.'+(g('Selling price')?' To reach your margin, sell at '+g('Selling price')+'.':''),
 chart:(v,g,n,r)=>r.table?parts('Where the cost comes from',r.table.rows.map(x=>[x[0],toNum(x[1]),x[1]])):''},
'customs-duty-estimator':{vary:'dutyrate',
 say:(v,g)=>'Plan to pay '+g('Duty, tax')+' when the goods arrive. That is '+g('Charges as')+' of the goods value.',
 chart:(v,g,n)=>parts('What you pay at the border',[['Duty',n('Duty*'),g('Duty*')],['Surcharge',n('Surcharge'),g('Surcharge')],['Additional duty',n('Additional'),g('Additional')],['VAT / GST',n('Import VAT'),g('Import VAT')],['Clearance',n('Clearance'),g('Clearance')]])},
'unit-converter':{say:()=>'All other units are in the table under the form.',noVary:true},
'eoq':{vary:'demand',
 say:(v,g)=>'Order about every '+g('Days between')+' days, '+g('Orders per year')+' times a year.',
 chart:(v,g,n,r)=>{const H=v.holdmode==='pct'?v.unitcost*v.holdpct/100:v.holding,q=toNum(r.rows[0][1]),e=n('Exact'),top=Math.max(q,ok(v.current)?v.current:0,e)*2.2,xs=range(top/40,top,60);return lines('Cost per year by order size',xs,[{name:'Total',y:xs.map(x=>{const t=v.demand/x*v.ordercost+x/2*H;return t>5*Math.sqrt(2*v.demand*v.ordercost*H)?NaN:t;})},{name:'Ordering',y:xs.map(x=>{const t=v.demand/x*v.ordercost;return t>4*Math.sqrt(2*v.demand*v.ordercost*H)?NaN:t;}),noDot:true},{name:'Holding',y:xs.map(x=>x/2*H),noDot:true}],{x:'Units per order',mark:q,fmt:x=>money(x,0),fx:x=>num(x,0)});}},
'safety-stock':{vary:'lt',
 say:(v,g)=>'Order again when stock falls to this level.'+(g('Action now')?' Now: '+g('Action now')+'.':''),
 chart:(v,g,n,r)=>{const rop=toNum(r.rows[0][1]),ss=n('Safety stock'),use=n('Demand during');const per={day:1,week:7,month:365/12,year:365}[v.per]||1,d=v.avgdemand/per,L=v.lt;if(!(d>0&&L>0))return '';const Q=Math.max(use*1.2,d*10),xs=[],y=[];const t1=Q/d,put=(t,s)=>{xs.push(t);y.push(s);};for(let c=0;c<2;c++){for(let k=0;k<=10;k++)put(c*t1+k*t1/10+(c&&k===0?t1*0.001:0),ss+Q-Q*k/10);}
  return lines('How stock moves over time',xs,[{name:'Stock',y},{name:'Reorder point',y:xs.map(()=>rop),dash:true},{name:'Safety stock',y:xs.map(()=>ss),dash:true}],{x:'Days',fmt:x=>num(x,0)+' units',fx:x=>num(x,0),note:'Example with a new delivery each time stock reaches the safety level.'});}},
'inventory-turnover':{vary:'invinv',
 say:(v,g)=>'You use your average stock '+g('Turnover per year')+' a year. Goods wait about '+g('Days of inventory')+'.',
 chart:(v,g,n,r)=>has(v.target)&&v.target>0?bars('Turns per year',[['You',toNum(r.rows[0][1]),num(toNum(r.rows[0][1]),2),true],['Target',v.target,num(v.target,1)]]):''},
'otif-fill-rate':{noVary:true,
 say:(v,g)=>g('Orders that missed')+' orders were late or incomplete.'+(g('Against')?' Against your target: '+g('Against').toLowerCase()+'.':''),
 chart:(v,g,n)=>bars('Share that went well',[['OTIF',n('OTIF'),g('OTIF'),true],['Complete lines',n('Line fill'),g('Line fill')],['On time',n('On time'),g('On time')],['In full',n('In full'),g('In full')],['Units',n('Unit fill'),g('Unit fill')]],v.target>0?['Target '+num(v.target)+'%',v.target]:null)},
'days-of-supply':{vary:'usage',
 say:(v,g)=>'At this rate stock runs out about '+g('Runs out').split(' (')[0]+'.'+(g('Latest order')?' Latest order date: '+g('Latest order').replace(/ \(.*/,'')+'.':''),
 chart:(v,g,n)=>bars('Days you have and days you need',[['Stock lasts',n('Days of supply'),g('Days of supply'),true],['Until safety stock',n('Days until'),g('Days until')],['With incoming stock',n('Including'),g('Including')],has(v.lt)?['Supplier needs',v.lt,num(v.lt)+' days']:null])},
'min-max':{vary:'avgdemand',
 say:(v,g,n,r)=>'When stock is at or under '+r.rows[0][1]+', order up to '+r.rows[1][1]+'.'+(g('Order now')?(g('Order now').startsWith('Nothing')?' No order is needed now.':' Order now: '+g('Order now')+'.'):''),
 chart:(v,g,n,r)=>bars('Levels',[['Max',toNum(r.rows[1][1]),r.rows[1][1]],['Min',toNum(r.rows[0][1]),r.rows[0][1]],['Stock + on order',n('Stock + on order'),g('Stock + on order'),true],['Safety stock',v.safety,num(v.safety)+' units']])},
'carrying-cost':{vary:'rate',
 say:(v,g)=>'Every day this stock costs you '+g('Cost per day')+'.',
 chart:(v,g,n,r)=>r.table?parts('What the cost is made of',r.table.rows.map(x=>[x[0],toNum(x[2]),x[2]])):''},
'demand-forecast':{noVary:true,
 say:(v,g)=>g('Method with')?g('Method with')+' was closest on your own past data. It missed by '+g('Average miss')+' on average.':'Add more history to see which method works best.',
 chart:(v,g,n,r)=>{const h=v.history.split(/[\s,;]+/).filter(Boolean).map(Number),row=r.table.rows.find(x=>/✓/.test(x[0]))||r.table.rows[0],f=row.slice(1,-1).map(toNum),xs=h.concat(f).map((_,i)=>i+1);return lines('Your history and the forecast',xs,[{name:'Actual',y:h.concat(f.map(()=>NaN)),noDot:true},{name:'Forecast ('+row[0].replace(' ✓','')+')',y:h.map((x,i)=>i===h.length-1?x:NaN).concat(f),noDot:true}],{x:'Period',zero:false,fmt:x=>num(x,1),fx:x=>num(x,0),xt:xs.filter((x,i)=>xs.length<=14||i%Math.ceil(xs.length/12)===0).map(x=>[x,String(x)])});}},
'supplier-scorecard':{vary:'d',metric:'Score',skip:/^w[qdps]$/,
 say:(v,g,n,r)=>v.count==='1'?(g('Biggest gap')==='None'?'No gap found.':'Start the review with: '+g('Biggest gap')+'.'):r.rows[0][1]+' is ahead with these weights.',
 chart:(v,g,n,r)=>v.count==='1'?bars('Scores (0 to 100)',[['Quality',v.q,num(v.q)],['Delivery',v.d,num(v.d)],['Price',v.p,num(v.p)],['Service',v.s,num(v.s)]]):bars('Total score',r.table.rows.map((x,i)=>[x[0],toNum(x[5]),x[5],i===0]))},
'rfq-comparison':{vary:'qty',metric:'Cost per unit',
 say:(v,g,n,r)=>r.rows[0][1]==='Equal'?'The best quotes cost the same per unit.':r.rows[0][1]+' has the lowest full cost: '+g('Cost per unit')+' per unit.',
 chart:(v,g,n,r)=>bars('Full cost per unit',r.table.rows.map((x,i)=>[x[0],toNum(x[3]),x[3],x[0]===r.rows[0][1]]))},
'tco':{vary:'years',
 say:(v,g,n,r)=>v.count==='1'?'Buying is only the start: running costs are '+g('Running cost share')+' of the total.':r.rows[0][1]==='Equal'?'Both options cost the same.':r.rows[0][1]+' costs less over the whole period.',
 metric:'Total cost',
 chart:(v,g,n,r)=>v.count==='1'?parts('What the money goes to',r.table.rows.slice(0,2).map(x=>[x[0],toNum(x[1]),x[1]])):bars('Total cost',[1,2].map(i=>{const t=r.table.rows[3];return [r.table.head[i],toNum(t[i]),t[i],r.table.head[i]===r.rows[0][1]];}))},
'make-vs-buy':{vary:'qty',metric:'Cost per unit to make',
 say:(v,g,n,r)=>r.rows[0][1]==='Equal'?'Both cost the same at this quantity.':(r.rows[0][1]==='Make'?'Making it yourself':'Buying it')+' is cheaper by '+g('Difference')+' at this quantity.',
 chart:(v,g,n)=>{const be=n('Break-even'),top=Math.max(v.qty,ok(be)?be:0)*1.6,xs=range(0,top,40),bp=v.buyprice+(ok(v.buyextra)?v.buyextra:0),bf=ok(v.buyfixed)?v.buyfixed:0;return lines('Total cost by quantity',xs,[{name:'Make',y:xs.map(x=>v.fixed+v.varmake*x)},{name:'Buy',y:xs.map(x=>bf+bp*x)}],{x:'Units',mark:v.qty,fmt:x=>money(x,0),fx:x=>num(x,0),note:ok(be)?'The lines cross at '+num(be,0)+' units.':''});}},
'moq-planner':{vary:'moq',
 say:(v,g)=>'Each order ties up '+g('Cash tied up')+'.'+(g('Shelf life')?' '+g('Shelf life').replace(/^Risk: s/,'Risk: s')+'.':'')+(g('Lower yearly')?' '+g('Lower yearly').replace(' by ',' is cheaper by ')+' a year.':''),
 chart:(v,g,n,r)=>{const m=toNum(r.rows[0][1]);if(v.shelf>0)return bars('Months',[['One order lasts',m,num(m)+' months',true],['Shelf life',v.shelf,num(v.shelf)+' months']]);if(r.table){const t=r.table.rows.find(x=>x[0].startsWith('Total'));return bars('Total cost per year',[['First offer',toNum(t[1]),t[1],toNum(t[1])<=toNum(t[2])],['Second offer',toNum(t[2]),t[2],toNum(t[2])<toNum(t[1])]]);}return '';}},
'early-payment-discount':{vary:'discount',
 say:(v,g)=>g('Compared with')?g('Compared with')+'.'+(g('Net gain')?' Net result: '+g('Net gain')+'.':''):'Paying early earns the same as an investment with this yearly return.',
 chart:(v,g,n,r)=>v.funds>0?bars('Yearly rate',[['Paying early',toNum(r.rows[0][1]),r.rows[0][1],toNum(r.rows[0][1])>v.funds],['Your cost of money',v.funds,num(v.funds)+'%',toNum(r.rows[0][1])<=v.funds]]):''},
'cash-conversion-cycle':{vary:'dio',
 say:(v,g)=>g('Meaning')+'.',
 chart:(v,g,n)=>{const s=g('DIO / DSO'),p=s?s.split('/').map(toNum):[v.dio,v.dso,v.dpo];return bars('Days',[['Stock waits (DIO)',p[0],num(p[0])],['Customers pay (DSO)',p[1],num(p[1])],['You pay suppliers (DPO)',p[2],num(p[2])]]);}},
'warehouse-cost-per-pallet':{vary:'pallets',
 say:(v,g)=>g('Lower cost')?g('Lower cost').replace(' by ',' is cheaper by ')+' a month.':'One pallet position costs '+g('Space cost')+' a month, used or empty.',
 chart:(v,g,n,r)=>g('3PL per month')?bars('Cost per month',[['Own warehouse',n('Own warehouse'),g('Own warehouse'),n('Own warehouse')<=n('3PL per')],['3PL',n('3PL per'),g('3PL per'),n('3PL per')<n('Own warehouse')]]):parts('Cost of one pallet',[['Space',toNum(r.rows[0][1])-v.handling,money(toNum(r.rows[0][1])-v.handling)],['Handling',v.handling,money(v.handling)]])},
'rack-capacity':{vary:'bays',
 say:(v,g)=>g('For ')?g('For ')+' for the pallets you need to store.':'Some places stay free so that work does not slow down.',
 chart:(v,g,n,r)=>bars('Pallet positions',[['Total',n('Total positions'),g('Total positions')],['Usable',toNum(r.rows[0][1]),r.rows[0][1],true],v.need>0?['You need',v.need,num(v.need)]:null])},
'business-day-lead-time':{noVary:true,say:(v,g)=>v.mode==='count'?'These are '+g('Calendar days')+' calendar days.':'That is '+g('Calendar days')+' calendar days, because '+g('Days off skipped')+' days off are skipped.'},
'gtin-check-digit':{noVary:true,say:(v,g)=>v.mode==='verify'?(g('Result')==='Valid'?'The number is well formed.':'Check the digits. Two swapped digits are a common mistake.'):'Print this full number under the barcode.'},
'container-validator':{noVary:true,say:(v,g)=>g('Result')?(g('Result')==='Valid'?'The number is well formed.':'Compare it with the photo or the booking. The correct check digit is '+g('Check digit should')+'.'):'Correct the numbers marked in the table.'}
};

/* g('Label') finds a row by the start of its label; a * at the end means the exact label */
const getter=r=>l=>{const e=l.endsWith('*')?r.rows.find(x=>x[0]===l.slice(0,-1)):r.rows.find(x=>x[0].startsWith(l));return e?String(e[1]):'';};
const guard=(f,d='')=>{try{return f();}catch(_){return d;}};
const calcOf=slug=>v=>{try{return window.CALC[slug](v);}catch(_){return null;}};

/* ---------- the result box ---------- */
function panel(slug,v,r){
 const w=VIEW[slug]||{},g=getter(r),n=l=>toNum(g(l)),main=r.rows.filter(x=>x[2]==='main');
 const big=x=>{const m=/^(.*?)( \(.*\))$/.exec(String(x));return m&&m[1]?esc(m[1])+'<small>'+esc(m[2].trim())+'</small>':esc(x);};
 const say=w.say?guard(()=>w.say(v,g,n,r)):'';
 return '<div class="answer" role="status">'+main.map(x=>'<div><span class="answer-label">'+esc(x[0])+'</span><strong class="answer-value">'+big(x[1])+'</strong></div>').join('')+(say&&!/undefined|NaN/.test(say)?'<p class="answer-say">'+esc(say)+'</p>':'')+'</div>'
  +(r.warn?'<div class="result-warn" role="alert">'+esc(r.warn)+'</div>':'')+(w.chart?guard(()=>w.chart(v,g,n,r,calcOf(slug))):'');
}

/* ---------- what if ---------- */
const metricRow=(slug,r)=>{const m=VIEW[slug]?.metric;return r&&((m&&r.rows.find(x=>x[0].startsWith(m)))||r.rows.find(x=>x[2]==='main'));};
const labelOf=el=>{const l=el.labels&&el.labels[0];return l?[...l.childNodes].filter(x=>x.nodeType===3).map(x=>x.textContent).join(' ').replace(/\s+/g,' ').trim():el.id;};
const unitOf=el=>{const s=el.labels&&el.labels[0]&&el.labels[0].querySelector('small:not(.opt)');const t=s?s.textContent.replace(/[()]/g,'').trim():'';return /–/.test(t)?'':t;};
let wf={field:null,pct:20};
function whatIf(slug,form,v,r){
 const box=document.getElementById('whatif');if(!box)return;const w=VIEW[slug]||{};
 const els=[...form.querySelectorAll('input[type=number]')].filter(e=>!e.closest('[hidden]')&&ok(v[e.id])&&v[e.id]>0&&!(w.skip&&w.skip.test(e.id))),base=metricRow(slug,r);
 if(w.noVary||!els.length||!base||!ok(toNum(base[1]))){box.hidden=true;return;}
 box.hidden=false;const el=els.find(e=>e.id===wf.field)||els.find(e=>e.id===w.vary)||els[0],x0=v[el.id],int=/\bint\b/.test(el.dataset.rule||''),lim=/\b(max|under):([\d.]+)/.exec(el.dataset.rule||''),val=p=>{let x=x0*(1+p/100);if(lim)x=Math.min(x,lim[1]==='max'?Number(lim[2]):Number(lim[2])-1);return int?Math.max(1,Math.round(x)):Number(x.toPrecision(6));};
 if(!box.dataset.ready){box.dataset.ready='1';box.innerHTML='<h2>What if one number changes?</h2><p class="muted-small">Move the slider. Your own numbers above stay as they are.</p><div class="wf-ctl"><div><label for="wf-field">Change</label><select id="wf-field"></select></div><div><label for="wf-range">By <output id="wf-pct" for="wf-range"></output></label><input id="wf-range" type="range" min="-50" max="50" step="5"></div></div><p class="wf-say" id="wf-say" role="status"></p><div id="wf-chart"></div>';
  box.querySelector('#wf-field').onchange=e=>{wf.field=e.target.value;box._draw();};box.querySelector('#wf-range').oninput=e=>{wf.pct=Number(e.target.value);box._draw(true);};}
 const sel=box.querySelector('#wf-field'),opts=els.map(e=>'<option value="'+esc(e.id)+'"'+(e===el?' selected':'')+'>'+esc(labelOf(e))+'</option>').join('');if(sel.innerHTML!==opts)sel.innerHTML=opts;sel.value=el.id;
 box._draw=()=>whatIf(slug,form,v,r);box.querySelector('#wf-range').value=wf.pct;box.querySelector('#wf-pct').textContent=(wf.pct>0?'+':'')+wf.pct+'%';
 const calc=calcOf(slug),at=x=>{const m=metricRow(slug,calc({...v,[el.id]:x}));return m||null;},x1=val(wf.pct),to=at(x1),unit=unitOf(el),fx=x=>num(x,4)+(unit?' '+unit:'');
 const same=to&&to[1]===base[1],a=toNum(base[1]),b=to?toNum(to[1]):NaN,chg=ok(a)&&ok(b)&&a>0&&b>=0?(b-a)/Math.abs(a)*100:NaN;
 box.querySelector('#wf-say').innerHTML=!to||/NaN|Infinity/.test(to[1])?'This change gives numbers that cannot be calculated.':esc(labelOf(el))+': '+esc(fx(x0))+' → <strong>'+esc(fx(x1))+'</strong>. '+esc(base[0])+': '+esc(base[1])+' → <strong>'+esc(to[1])+'</strong>'+(same?' (no change)':ok(chg)?' <span class="wf-chg">'+(chg>0?'▲ +':'▼ ')+num(chg)+'%</span>':'')+'.';
 const xs=[...new Set(range(-50,50,20).map(val))],y=xs.map(x=>{const m=at(x);return m?toNum(m[1]):NaN;});
 box.querySelector('#wf-chart').innerHTML=xs.length>2?lines(base[0]+' when '+labelOf(el).toLowerCase()+' changes',xs,[{name:base[0],y}],{x:labelOf(el)+(unit?' ('+unit+')':''),mark:x1,zero:false,fx:x=>num(x,4),fmt:x=>num(x,4)}):'';
}

/* ---------- compare ---------- */
let kept=[],now=null;
const inputsOf=form=>[...form.querySelectorAll('input,select')].filter(e=>e.id&&e.id!=='currency'&&!e.closest('[hidden]')&&e.type!=='file'&&e.value.trim()!=='').map(e=>[labelOf(e)+(unitOf(e)?' ('+unitOf(e)+')':''),e.tagName==='SELECT'?e.selectedOptions[0]?.textContent:e.value]);
function compare(){
 const box=document.getElementById('kept');if(!box||!now)return;box.hidden=!kept.length;if(!kept.length){box.innerHTML='';return;}
 const cols=kept.concat([{name:'Now',...now}]),find=(c,k,l)=>(c[k].find(x=>x[0]===l)||[])[1]??'—',labels=k=>[...new Set(cols.flatMap(c=>c[k].map(x=>x[0])))];
 const inp=labels('inputs').filter(l=>new Set(cols.map(c=>find(c,'inputs',l))).size>1),row=(k,l,c)=>'<tr'+(c||'')+'><th scope="row">'+esc(l)+'</th>'+cols.map(x=>'<td>'+esc(find(x,k,l))+'</td>').join('')+'</tr>';
 box.innerHTML='<h2>Compare</h2><p class="muted-small">Change your numbers: the last column follows. Up to 3 results can be kept.</p><div class="table-scroll"><table class="cmp"><thead><tr><td></td>'+cols.map((c,i)=>'<th scope="col">'+esc(c.name)+(i<kept.length?' <button type="button" class="cmp-x" data-drop="'+i+'" aria-label="Remove '+esc(c.name)+'">✕</button>':'')+'</th>').join('')+'</tr></thead><tbody>'+(inp.length?'<tr class="cmp-h"><th colspan="'+(cols.length+1)+'">Different inputs</th></tr>'+inp.map(l=>row('inputs',l)).join(''):'')+'<tr class="cmp-h"><th colspan="'+(cols.length+1)+'">Results</th></tr>'+labels('rows').map((l,i)=>row('rows',l,i===0?' class="main"':'')).join('')+'</tbody></table></div>';
}
document.addEventListener('click',e=>{const k=e.target.closest('[data-keep]'),d=e.target.closest('[data-drop]');
 if(k&&now){if(kept.length>=3)kept.shift();kept.push({name:'Result '+(kept.length?Number(kept[kept.length-1].name.slice(7))+1:1),...now});compare();const b=document.getElementById('kept');if(kept.length===1)b.scrollIntoView({behavior:'smooth',block:'nearest'});}
 if(d){kept.splice(Number(d.dataset.drop),1);compare();}});

/* ---------- small bar on phones while the result is off screen ---------- */
let seen=true;
function mini(r){
 let bar=document.getElementById('mini-result');const out=document.getElementById('result');if(!out)return;
 if(!bar){bar=document.createElement('button');bar.type='button';bar.id='mini-result';bar.className='mini-result no-print';bar.hidden=true;document.body.appendChild(bar);bar.onclick=()=>out.scrollIntoView({behavior:'smooth',block:'start'});
  if('IntersectionObserver' in window)new IntersectionObserver(l=>{seen=l[0].isIntersecting||l[0].boundingClientRect.top<0;bar.hidden=seen||!now;},{threshold:0.05}).observe(out);}
 const m=r.rows.find(x=>x[2]==='main');bar.innerHTML='<span>'+esc(m[0])+'</span><strong>'+esc(m[1])+'</strong><i aria-hidden="true">↓</i>';bar.hidden=seen;
}
function after(slug,form,v,r){now={rows:r.rows.map(x=>[String(x[0]),String(x[1])]),inputs:inputsOf(form)};guard(()=>whatIf(slug,form,v,r));guard(compare);guard(()=>mini(r));}
window.FK_VIEW={panel,after,bars,parts,lines,VIEW};
})();
