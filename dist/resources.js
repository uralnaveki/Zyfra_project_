(function(root){
const day=86400000,D=s=>new Date(s+'T00:00:00Z'),iso=d=>d.toISOString().slice(0,10),clone=o=>JSON.parse(JSON.stringify(o));
function workdays(start,end,holidays=[]){if(!start||!end||start>end)return 0;const h=new Set(holidays.filter(x=>!x.startsWith('+'))),w=new Set(holidays.filter(x=>x.startsWith('+')).map(x=>x.slice(1)));let n=0;for(let t=+D(start);t<=+D(end);t+=day){const d=new Date(t);if(w.has(iso(d))||(d.getUTCDay()!==0&&d.getUTCDay()!==6&&!h.has(iso(d))))n++;}return n;}
function workEnd(start,days,holidays){let d=D(start),n=0;for(let j=0;j<10000;j++){if(workdays(iso(d),iso(d),holidays))n++;if(n>=days)return iso(d);d=new Date(+d+day);}return iso(d);}
function nextWork(date,holidays){let d=new Date(+D(date)+day);while(!workdays(iso(d),iso(d),holidays))d=new Date(+d+day);return iso(d);}
function months(start,count){let d=D(start);return Array.from({length:count},(_,i)=>{let a=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+i,1)),b=new Date(Date.UTC(a.getUTCFullYear(),a.getUTCMonth()+1,0));return {start:iso(a),end:iso(b),label:a.toLocaleDateString('ru-RU',{month:'short',year:'2-digit',timeZone:'UTC'})};});}
function evaluate(rows,start,holidays=[],count=48){const ms=months(start,count),errors=[];const result=rows.map((r,i)=>{if(r.end<r.start)errors.push({row:i,message:'Окончание раньше начала'});const overlaps=ms.map(m=>workdays(r.start>m.start?r.start:m.start,r.end<m.end?r.end:m.end,holidays)),sum=overlaps.reduce((a,b)=>a+b,0);if(r.days>0&&!sum)errors.push({row:i,message:'Нет рабочих дней в выбранном периоде'});const days=overlaps.map(n=>sum?r.days*n/sum:0),fte=days.map((v,i)=>{const n=workdays(ms[i].start,ms[i].end,holidays);return n?v/n:0;});return {...r,index:i,monthDays:days,fte,workdays:sum};});const roleNames=[...new Set(rows.map(r=>r.role))],roles=roleNames.map(name=>{const rr=result.filter(r=>r.role===name&&r.counted!==false);return {name,fte:ms.map((m,i)=>rr.reduce((s,r)=>s+r.fte[i],0)),days:rr.reduce((s,r)=>s+r.days,0)};});return {months:ms,rows:result,roles,totals:ms.map((m,i)=>roles.reduce((s,r)=>s+r.fte[i],0)),errors};}
function create(project,i){const b=project.budgets[i],start=`${project.model.base.year}-${String(project.model.base.month).padStart(2,'0')}-01`,holidays=clone(root.RESOURCE_REFERENCE?.holidays||[]),phases=[];let date=nextWork(iso(new Date(+D(start)-day)),holidays);b.phases.forEach((n,k)=>{const end=workEnd(date,n,holidays);phases.push({id:k,name:root.DevelopmentModel.phaseNames[k],start:date,end});date=nextWork(end,holidays);});const rows=[];b.roles.forEach((r,j)=>{let sum=r.allocation.reduce((a,b)=>a+b,0);phases.forEach((ph,k)=>{const days=r.days*(sum?r.allocation[k]/sum:1/6);if(days>0)rows.push({id:`${j}-${k}`,name:ph.name,phase:k,role:root.DevelopmentModel.roles[j][1],roleId:r.id,start:ph.start,end:ph.end,days,rate:r.rate,counted:true});});});return {start,holidays,rows,capacity:Object.fromEntries(b.roles.map((r,j)=>[root.DevelopmentModel.roles[j][1],1])),viewMonths:8};}
function resizePhase(rows,oldStart,oldEnd,start,end,holidays=[],scaleEffort=true){
 const oldN=workdays(oldStart,oldEnd,holidays),newN=workdays(start,end,holidays);
 if(!newN)return false;
 const ratio=newN/Math.max(1,oldN);
 for(const r of rows){
  const a=Math.max(0,workdays(oldStart,iso(new Date(+D(r.start)-day)),holidays));
  const b=Math.max(a+1,workdays(oldStart,r.end,holidays));
  const from=Math.min(newN,Math.floor(a*ratio)+1),to=Math.max(from,Math.min(newN,Math.ceil(b*ratio)));
  r.start=from===1?start:workEnd(start,from,holidays);
  r.end=to===newN?end:workEnd(start,to,holidays);
  if(scaleEffort)r.days*=ratio;
 }
 return true;
}
function status(v,total=false){return total?(v>10?'red':v>7?'amber':v>5?'blue':'normal'):(v>=3?'red':v>1?'amber':v===0?'zero':v<.099?'blue':'normal');}
root.Resources={workdays,workEnd,nextWork,months,evaluate,create,status,resizePhase};if(typeof module!=='undefined')module.exports=root.Resources;
})(typeof window==='undefined'?globalThis:window);
