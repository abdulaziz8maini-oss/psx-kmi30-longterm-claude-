const HEADERS=['symbol','sector','bank','date','price','price_1y','eps','eps_prev','dps','debt_equity','car'];
const NUMERIC=HEADERS.slice(4);
function parseCSV(text){
 const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/).filter(l=>l.trim());
 const rows=[],errors=[],seen=new Set();
 const head=(lines.shift()||'').split(',').map(h=>h.trim().toLowerCase());
 const missing=HEADERS.filter(h=>!head.includes(h));
 if(missing.length)return{rows,errors:['Columns missing: '+missing.join(', ')]};
 lines.forEach((line,n)=>{
  const cells=line.split(',').map(c=>c.trim()),at='Line '+(n+2)+': ';
  if(cells.length!==head.length)return errors.push(at+'columns ki tadaad ghalat (numbers mein comma na likhein)');
  const r=Object.fromEntries(head.map((h,i)=>[h,cells[i]]));
  r.symbol=r.symbol.toUpperCase();
  if(!/^[A-Z0-9]+$/.test(r.symbol))errors.push(at+'symbol ghalat');
  if(seen.has(r.symbol))errors.push(at+'symbol do dafa: '+r.symbol);
  seen.add(r.symbol);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||isNaN(Date.parse(r.date)))errors.push(at+'date YYYY-MM-DD likhein');
  r.bank=r.bank.toLowerCase();
  if(!['yes','no'].includes(r.bank))errors.push(at+'bank mein yes ya no likhein');
  NUMERIC.forEach(k=>{
   if(r[k]===''){r[k]=null;return}
   r[k]=Number(r[k]);
   if(!Number.isFinite(r[k]))errors.push(at+k+' number nahi');
  });
  rows.push(r);
 });
 if(!rows.length&&!errors.length)errors.push('File mein koi stock nahi');
 return{rows,errors};
}
function scoreStock(r){
 const has=(...k)=>k.every(x=>r[x]!=null);
 const part=(name,max,ratio,why)=>({name,max,points:ratio==null?null:Math.round(Math.max(0,Math.min(1,ratio))*max),why:ratio==null?'Data nahi':why});
 let g=null,gw='';
 if(has('eps','eps_prev')&&r.eps_prev!==0){
  const x=(r.eps-r.eps_prev)/Math.abs(r.eps_prev);
  g=r.eps>0?x/0.2:0;
  gw=r.eps>0?'EPS tabdeeli '+(x*100).toFixed(1)+'%':'Company nuqsan mein';
 }
 let v=null,vw='';
 if(has('price','eps')&&r.price>0){
  const pe=r.price/r.eps;
  v=r.eps>0?(20-pe)/14:0;
  vw=r.eps>0?'P/E '+pe.toFixed(1):'Nuqsan, P/E nahi banta';
 }
 let d=null,dw='';
 if(has('price','dps')&&r.price>0){const y=r.dps/r.price;d=y/0.1;dw='Dividend yield '+(y*100).toFixed(1)+'%'}
 let b=null,bw='';
 if(r.bank==='yes'){if(has('car')){b=(r.car-11.5)/6.5;bw='Capital adequacy '+r.car+'%'}}
 else if(has('debt_equity')){b=r.debt_equity<0?0:(2-r.debt_equity)/1.7;bw='Debt/equity '+r.debt_equity}
 let t=null,tw='';
 if(has('price','price_1y')&&r.price_1y>0){const x=r.price/r.price_1y-1;t=(x+0.2)/0.4;tw='1 saal mein price '+(x*100).toFixed(1)+'%'}
 const parts=[part('Earnings growth',25,g,gw),part('Valuation',20,v,vw),part('Dividends',20,d,dw),part('Balance sheet',20,b,bw),part('Price trend',15,t,tw)];
 const known=parts.filter(p=>p.points!=null);
 let total=null,signal='N/A';
 if(known.length>=4){
  total=Math.round(known.reduce((s,p)=>s+p.points,0)/known.reduce((s,p)=>s+p.max,0)*100);
  signal=total>=70&&known.length===5&&r.eps>0?'Buy':total<45?'Avoid':'Hold';
 }
 return{total,signal,parts};
}
function portfolio(holdings,rows){
 const items=Object.entries(holdings).map(([symbol,qty])=>{
  const r=rows.find(x=>x.symbol===symbol);
  return{symbol,qty,sector:r?r.sector:null,value:r&&r.price>0?r.price*qty:null,weight:null};
 });
 const total=items.reduce((s,i)=>s+(i.value||0),0),sectors={},warnings=[];
 items.forEach(i=>{
  if(i.value==null){warnings.push(i.symbol+': price nahi, percentages mein shamil nahi');return}
  i.weight=i.value/total*100;
  sectors[i.sector]=(sectors[i.sector]||0)+i.weight;
  if(i.weight>10)warnings.push(i.symbol+' 10% stock limit se upar');
 });
 Object.entries(sectors).forEach(([s,w])=>{if(w>16)warnings.push(s+' sector 16% limit se upar ('+w.toFixed(1)+'%)')});
 return{items,warnings};
}
if(typeof module!=='undefined')module.exports={parseCSV,scoreStock,portfolio};
