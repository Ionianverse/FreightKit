/* Shared by the calculator builder and the embedded calculator: setup checks, formula reader, result card.
   Formulas are read by a small parser. Nothing is ever run as code. */
(()=>{
 'use strict';
 const MAX=12,LEN=240;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const RESERVED=['__proto__','prototype','constructor','this','new','function','return','var','let','const','window','document','globalThis'];
 const near=x=>1e-9*Math.max(1,Math.abs(x));
 const digits=(fn,x,d=0)=>{const p=Math.pow(10,Math.round(d));return fn(x*p)/p;};
 const up=x=>Math.ceil(x-near(x)),down=x=>Math.floor(x+near(x));
 /* name: [fewest values, most values, work, what it does, example] */
 const FUNCS={
  min:[1,MAX,Math.min,'The smallest value','min(price_a, price_b)'],
  max:[1,MAX,Math.max,'The largest value','max(actual, volumetric)'],
  round:[1,2,(x,d)=>digits(v=>Math.sign(v)*Math.round(Math.abs(v)+near(v)),x,d),'Round to the nearest number. The second value is the number of decimals','round(total, 2)'],
  roundup:[1,2,(x,d)=>digits(up,x,d),'Always round up, for example pallets or trucks','roundup(units / 40)'],
  rounddown:[1,2,(x,d)=>digits(down,x,d),'Always round down','rounddown(stock / pack)'],
  ceil:[1,1,up,'Same as roundup without decimals','ceil(boxes / 20)'],
  floor:[1,1,down,'Same as rounddown without decimals','floor(height / 30)'],
  abs:[1,1,Math.abs,'Remove the minus sign','abs(plan - actual)'],
  sqrt:[1,1,x=>{if(x<0)throw Error('sqrt() needs a value of zero or more.');return Math.sqrt(x);},'Square root','sqrt(2 * demand * order_cost / holding)'],
  pow:[2,2,Math.pow,'Power','pow(1 + rate / 100, years)'],
  log:[1,1,x=>{if(!(x>0))throw Error('log() needs a value greater than zero.');return Math.log(x);},'Natural logarithm','log(value)'],
  exp:[1,1,Math.exp,'e to the power of a value','exp(rate)']
 };
 const LEVEL={'<':1,'>':1,'<=':1,'>=':1,'=':1,'==':1,'!=':1,'<>':1,'+':2,'-':2,'*':3,'/':3,'%':3,'^':4,'**':4};
 const validName=n=>/^[A-Za-z_][A-Za-z0-9_]{0,31}$/.test(n)&&!RESERVED.includes(n)&&!FUNCS[n]&&!['if','and','or','PI','E'].includes(n);

 function parse(source){
  if(typeof source!=='string'||!source.trim())throw Error('Write a formula.');
  if(source.length>LEN)throw Error('The formula is too long (240 characters at most).');
  const tokens=[];let i=0;
  while(i<source.length){
   const rest=source.slice(i);let m;
   if((m=rest.match(/^\s+/))){i+=m[0].length;continue;}
   if((m=rest.match(/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i)))tokens.push({t:'num',v:Number(m[0])});
   else if((m=rest.match(/^[A-Za-z_][A-Za-z0-9_]*/)))tokens.push({t:'id',v:m[0]});
   else if((m=rest.match(/^(\*\*|<=|>=|==|!=|<>|[+\-*/%^(),<>=×÷−])/)))tokens.push({t:'op',v:({'×':'*','÷':'/','−':'-'})[m[0]]||m[0]});
   else throw Error('This sign cannot be used: “'+rest[0]+'”.');
   i+=m[0].length;
  }
  tokens.push({t:'end',v:''});let p=0;
  const peek=()=>tokens[p],take=()=>tokens[p++];
  const close=()=>{if(peek().v!==')')throw Error('A bracket “)” is missing.');take();};
  function primary(){
   const t=take();
   if(t.t==='num')return {k:'num',v:t.v};
   if(t.v==='('){const x=expr(0);close();return x;}
   if(t.v==='+')return primary();
   if(t.v==='-')return {k:'neg',a:primary()};
   if(t.t==='id'){
    if(peek().v!=='(')return {k:'var',v:t.v};
    take();const args=[];
    if(peek().v!==')')for(;;){args.push(expr(0));if(peek().v!==',')break;take();}
    close();
    const range=t.v==='if'?[3,3]:t.v==='and'||t.v==='or'?[1,MAX]:FUNCS[t.v];
    if(!range)throw Error('“'+t.v+'()” is not a known function.');
    if(args.length<range[0]||args.length>range[1])throw Error(t.v+'() needs '+(range[0]===range[1]?range[0]:range[0]+' or more')+' value'+(range[1]===1?'':'s')+'.');
    return {k:'fn',v:t.v,args};
   }
   throw Error(t.t==='end'?'The formula is not finished.':'“'+t.v+'” is in the wrong place.');
  }
  function expr(min){
   let left=primary();
   for(;;){const op=peek().v,lv=peek().t==='op'?LEVEL[op]:0;if(!lv||lv<min)return left;take();left={k:'op',v:op,a:left,b:expr(lv+(lv===4?0:1))};}
  }
  const tree=expr(0);
  if(peek().t!=='end')throw Error('“'+peek().v+'” is in the wrong place. Is a sign missing before it?');
  return tree;
 }
 function run(n,vals){
  switch(n.k){
   case 'num':return n.v;
   case 'neg':return -run(n.a,vals);
   case 'var':
    if(Object.prototype.hasOwnProperty.call(vals,n.v))return vals[n.v];
    if(n.v==='PI')return Math.PI;if(n.v==='E')return Math.E;
    throw Error('There is no input named “'+n.v+'”.');
   case 'fn':
    if(n.v==='if')return run(n.args[0],vals)?run(n.args[1],vals):run(n.args[2],vals);
    if(n.v==='and')return n.args.every(a=>run(a,vals))?1:0;
    if(n.v==='or')return n.args.some(a=>run(a,vals))?1:0;
    return finite(FUNCS[n.v][2](...n.args.map(a=>run(a,vals))));
  }
  const a=run(n.a,vals),b=run(n.b,vals);
  switch(n.v){
   case '+':return finite(a+b);case '-':return finite(a-b);case '*':return finite(a*b);
   case '/':if(b===0)throw Error('The formula divides by zero. Change an input value.');return finite(a/b);
   case '%':if(b===0)throw Error('The formula divides by zero. Change an input value.');return finite(a%b);
   case '^':case '**':return finite(Math.pow(a,b));
   case '<':return a<b?1:0;case '>':return a>b?1:0;case '<=':return a<=b?1:0;case '>=':return a>=b?1:0;
   case '=':case '==':return Math.abs(a-b)<=near(a)?1:0;
   default:return Math.abs(a-b)<=near(a)?0:1;
  }
 }
 const finite=x=>{if(!Number.isFinite(x))throw Error('The result is not a normal number. Check the values.');return x;};
 const evaluate=(source,vals)=>finite(run(parse(source),vals));
 function used(source){const out=new Set();const walk=n=>{if(!n)return;if(n.k==='var')out.add(n.v);walk(n.a);walk(n.b);(n.args||[]).forEach(walk);};walk(parse(source));return out;}

 function normalize(cfg){
  if(!cfg||typeof cfg!=='object')throw Error('This is not a calculator setup.');
  const title=String(cfg.title||cfg.t||'My calculator').trim().slice(0,80),unit=String(cfg.unit??cfg.u??'').trim().slice(0,24);
  const description=String(cfg.description||'').trim().slice(0,180),formula=String(cfg.formula||cfg.f||'').trim();
  let source=cfg.variables||null;
  if(!source&&Array.isArray(cfg.n))source=cfg.n.map((name,i)=>({name,label:cfg.l?.[i]||name,defaultValue:cfg.d?.[i]??0,unit:''}));
  if(!Array.isArray(source)||!source.length||source.length>MAX)throw Error('A calculator needs 1 to '+MAX+' inputs.');
  const names=new Set(),limit=(v,label,what)=>{if(v===null||v===undefined||v==='')return null;const n=Number(v);if(!Number.isFinite(n))throw Error(what+' of “'+label+'” must be a number.');return n;};
  const variables=source.map((v,i)=>{
   const name=String(v?.name??'').trim();
   if(!validName(name))throw Error('Input '+(i+1)+' needs a short name with letters, numbers or _ (it cannot start with a number).');
   if(names.has(name))throw Error('Two inputs have the same short name: '+name+'.');names.add(name);
   const label=String(v.label||name).trim().slice(0,60),min=limit(v.min,label,'The smallest value'),max=limit(v.max,label,'The largest value'),step=Number(v.step||1);
   let defaultValue=Number(v.defaultValue??v.d??0);
   if(!Number.isFinite(defaultValue))throw Error('Enter a start value for “'+label+'”.');
   if(!(step>0&&Number.isFinite(step)))throw Error('The step of “'+label+'” must be more than zero.');
   const out={name,label,unit:String(v.unit||'').trim().slice(0,20),defaultValue,min,max,step};
   if(Array.isArray(v.options)&&v.options.length){
    out.options=v.options.slice(0,12).map(o=>{const n=Number(o?.[1]);if(!String(o?.[0]??'').trim()||!Number.isFinite(n))throw Error('Write each choice of “'+label+'” as: name = number.');return [String(o[0]).trim().slice(0,40),n];});
    if(!out.options.some(o=>o[1]===defaultValue))out.defaultValue=out.options[0][1];
    out.min=out.max=null;return out;
   }
   if(min!==null&&max!==null&&min>max)throw Error('The smallest value of “'+label+'” is above the largest value.');
   if((min!==null&&defaultValue<min)||(max!==null&&defaultValue>max))throw Error('The start value of “'+label+'” is outside its limits.');
   return out;
  });
  if(!formula)throw Error('Write a formula.');
  if(formula.length>LEN)throw Error('The formula is too long (240 characters at most).');
  const extra=(Array.isArray(cfg.extra)?cfg.extra:[]).slice(0,3).map(x=>({label:String(x?.label||'').trim().slice(0,60),unit:String(x?.unit||'').trim().slice(0,24),formula:String(x?.formula||'').trim()})).filter(x=>x.label||x.formula);
  extra.forEach((x,i)=>{if(!x.label)throw Error('Give extra result '+(i+1)+' a name.');if(!x.formula||x.formula.length>LEN)throw Error('Write a formula for “'+x.label+'”.');});
  const out={version:2,title,unit,description,formula,variables};if(extra.length)out.extra=extra;return out;
 }
 function encode(cfg){const bytes=new TextEncoder().encode(JSON.stringify(cfg));let bin='';bytes.forEach(b=>bin+=String.fromCharCode(b));return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
 function decode(text){if(!/^[A-Za-z0-9_-]+$/.test(text)||text.length>12000)throw Error('This link is broken or too long.');let b=text.replace(/-/g,'+').replace(/_/g,'/');b+='='.repeat((4-b.length%4)%4);return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0))));}

 const num=n=>{const a=Math.abs(n);return (Object.is(n,-0)?0:n).toLocaleString(undefined,{maximumFractionDigits:a>=100?2:a>=0.01||a===0?4:8});};
 /* “Length (cm)” with unit cm must not show the unit twice */
 const labelText=v=>v.unit&&v.label.toLowerCase()!==v.unit.toLowerCase()&&!v.label.toLowerCase().includes('('+v.unit.toLowerCase()+')')?v.label+' ('+v.unit+')':v.label;
 const defaults=cfg=>Object.fromEntries(cfg.variables.map(v=>[v.name,v.defaultValue]));
 const fields=(cfg,prefix)=>cfg.variables.map(v=>{const id=prefix+esc(v.name);return '<div class="field"><label for="'+id+'">'+esc(labelText(v))+'</label>'+(v.options?'<select id="'+id+'" data-input="'+esc(v.name)+'">'+v.options.map(o=>'<option value="'+o[1]+'"'+(o[1]===v.defaultValue?' selected':'')+'>'+esc(o[0])+'</option>').join('')+'</select>':'<input id="'+id+'" data-input="'+esc(v.name)+'" type="number" inputmode="decimal" step="any" value="'+esc(v.defaultValue)+'">')+'</div>';}).join('');
 function values(cfg,host){
  const out={};
  for(const v of cfg.variables){
   const raw=(host.querySelector('[data-input="'+v.name+'"]')?.value??'').trim(),n=Number(raw);
   if(raw===''||!Number.isFinite(n))throw Error('Enter '+v.label+'.');
   if(v.min!==null&&n<v.min)throw Error(v.label+' must be '+v.min+' or more.');
   if(v.max!==null&&n>v.max)throw Error(v.label+' must be '+v.max+' or less.');
   out[v.name]=n;
  }
  return out;
 }
 const results=(cfg,vals)=>[{label:cfg.title,unit:cfg.unit,formula:cfg.formula}].concat(cfg.extra||[]).map(r=>({...r,value:evaluate(r.formula,vals)}));
 /* The formula once more with the numbers in it */
 function worked(cfg,vals){return cfg.formula.replace(/[A-Za-z_][A-Za-z0-9_]*(?!\s*\()/g,n=>{if(!Object.prototype.hasOwnProperty.call(vals,n))return n;const x=Number(vals[n].toPrecision(12));return x<0?'('+x+')':String(x);});}
 function resultHtml(cfg,vals){
  const [main,...more]=results(cfg,vals);
  return '<div class="b-answer"><span>'+esc(main.label)+'</span><strong>'+esc(num(main.value))+(main.unit?' <small>'+esc(main.unit)+'</small>':'')+'</strong></div>'+(more.length?'<table class="calc-table b-more"><tbody>'+more.map(r=>'<tr><td>'+esc(r.label)+'</td><td>'+esc(num(r.value))+(r.unit?' '+esc(r.unit):'')+'</td></tr>').join('')+'</tbody></table>':'')+'<p class="b-worked"><span>How it is calculated</span><code>'+esc(cfg.formula)+'</code><code>'+esc(worked(cfg,vals))+' = '+esc(num(main.value))+'</code></p>';
 }
 function csv(name,cfg,vals){
  const cell=v=>{let s=String(v??'');if(typeof v!=='number'&&/^[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
  const rows=[['Calculator',cfg.title,''],['','',''],['Input','Value','Unit'],...cfg.variables.map(v=>[v.label,vals[v.name],v.unit]),['','',''],['Result','Value','Unit'],...results(cfg,vals).map(r=>[r.label,r.value,r.unit]),['','',''],['Formula',"'"+cfg.formula,'']];
  save(name,new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 }
 function save(name,blob){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
 const slug=t=>(t||'calculator').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'calculator';
 window.FK_BUILD={MAX,FUNCS,esc,validName,evaluate,used,normalize,encode,decode,num,labelText,defaults,fields,values,results,resultHtml,csv,save,slug};
})();
