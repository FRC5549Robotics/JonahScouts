let chartMode=0,chartKey='',focusNumber='',metricIndex=2
function charts(){
 if(chartKey!==x.key){
   trendFilter='';chartKey=x.key;scoreSource='auto'
   chartMode=x.key===config.demo?0:6
   focusNumber=config.home
   metricIndex=2
 }
 renderCharts(x.key)
}
function matchRows(n){
 return x.schedule.filter(m=>m.teams.map(String).includes(n)).map(m=>{
  const red=m.teams.map(String).indexOf(n)<3
  const side=red?'red':'blue', opponents=red?'blue':'red'
  const valid=v=>Number.isFinite(v)&&v>=0?v:null
  const teams=m.teams.slice(red?0:3,red?3:6)
  const scores=teams.map(k=>x.reports[m.q+'-'+k]).map(r=>r?points(r):null)
  const total=scores.every(Number.isFinite)?scores.reduce((a,b)=>a+b,0):null
  return {q:m.q,side,official:valid(m[side]),against:valid(m[opponents]),total,count:scores.filter(Number.isFinite).length,own:scores[teams.map(String).indexOf(n)]}
 }).sort((a,b)=>a.q-b.q)
}
function eventChart(rows){
 const keys=Object.keys(x.teams).sort((a,b)=>(x.teams[a].rank||Infinity)-(x.teams[b].rank||Infinity)||a-b)
 if(!keys.length)return '<p>Import an event in Setup to see standings.</p>'
 if(!keys.includes(focusNumber))focusNumber=keys[0]
 const n=focusNumber, team=x.teams[n], data=matchRows(n)
 const cols=standingsData()
 const numeric=cols.map((c,i)=>i).filter(i=>i!==1&&keys.some(k=>Number.isFinite(cols[i].get(x.teams[k],k))))
 if(!numeric.includes(metricIndex))metricIndex=numeric[0]
 const f=cols[metricIndex]
 const dropdown=(items,value,text,handler)=>'<select style="max-width:100%" onchange="'+handler+';charts()">'+items.map(i=>'<option value="'+esc(i)+'" '+(i===value?'selected':'')+'>'+esc(text(i))+'</option>').join('')+'</select>'
 const scored=new Map(rows.map(r=>[r.n,r]))
 let html='<div class=grid><label>Focus team'+dropdown(keys,n,k=>k+' '+x.teams[k].name,'focusNumber=this.value')+'</label>'
 if(f)html+='<label>Standings metric'+dropdown(numeric,metricIndex,i=>cols[i].title,'metricIndex=Number(this.value)')+'</label>'
 html+='</div><h3>'+esc(n)+' &middot; '+esc(team.name)+'</h3><div style="display:flex;gap:12px 22px;flex-wrap:wrap">'
 for(const col of cols.filter((c,i)=>i!==1))html+='<div><small>'+esc(col.title)+'</small><br><b>'+esc(cellText(col,team,n))+'</b></div>'
 html+='</div>'
 html+=resultsGraph(n,data)
 const available=f?keys.filter(k=>Number.isFinite(f.get(x.teams[k],k))):[]
 if(available.length){
   const val=k=>f.get(x.teams[k],k)
   available.sort((a,b)=>(metricIndex===0?1:-1)*(val(a)-val(b))||x.teams[a].rank-x.teams[b].rank||a-b)
   const limit=Math.max(1,...available.map(k=>Math.abs(val(k))))
   html+='<h3>'+esc(f.title)+' by team</h3><p>Sorted by the selected standings metric. Scouted points are individual estimates. * Fewer than six scored reports.</p><div class=scroll style="max-height:390px"><table style="width:100%"><thead><tr><th>Team</th><th>Rank</th><th style="min-width:150px">'+esc(f.title)+'</th><th>Scouted pts / match</th><th>Reports scored</th></tr></thead><tbody>'
   for(const k of available){
    const r=scored.get(k),home=k===config.home
    html+='<tr style="background:'+(n===k?'#edf7e4':'white')+'"><td><button onclick="focusNumber=this.textContent.trim().replace(/[^0-9]/g,\'\');charts()">'+(home?'&#9670; ':'')+esc(k)+'</button></td><td>'+esc(x.teams[k].rank??'-')+'</td><td>'+esc(cellText(f,x.teams[k],k))+'<div style="height:7px;border-radius:4px;background:'+(home?'#417e22':'#257de0')+';width:'+100*Math.abs(val(k))/limit+'%"></div></td><td>'+(r?r.m.toFixed(1)+(r.v.length<6?'*':''):'&mdash;')+'</td><td>'+(r?.v.length||0)+'</td></tr>'
   }
   html+='</tbody></table></div>'
 }else html+='<p>Standings haven’t been imported yet. Use Setup to refresh from TBA.</p>'
 html+='<h3>'+esc(n)+' &middot; Qualification results</h3><p>Official scores include the whole alliance. The gap is our three estimates minus the official score. It can include penalties or bonuses.</p>'
 if(!data.length)return html+'<p>No scheduled matches for this team yet.</p>'
 const value=v=>v==null?'&mdash;':+v.toFixed(1)
 return html+'<div class=scroll><table style="width:100%"><thead><tr><th>Match</th><th>Alliance</th><th>Official pts</th><th>Opponent pts</th><th>'+esc(n)+' scout pts</th><th>Alliance scout pts</th><th>Gap (pts)</th></tr></thead><tbody>'+data.map(m=>'<tr><td>Q'+m.q+'</td><td>'+m.side+'</td><td>'+value(m.official)+'</td><td>'+value(m.against)+'</td><td>'+value(m.own)+'</td><td>'+(m.total==null?m.count+'/3 scored':value(m.total))+'</td><td>'+value(m.official==null||m.total==null?null:m.total-m.official)+'</td></tr>').join('')+'</tbody></table></div>'
}
function renderCharts(event){
 const home=String(config.home),avg=a=>a.reduce((s,n)=>s+n,0)/a.length
 function pct(a,f){const v=[...a].sort((a,b)=>a-b),i=(v.length-1)*f;return v[Math.floor(i)]+(i%1)*(v[Math.ceil(i)]-v[Math.floor(i)])}
 const alliance=officialSeries(chartMode===5)
 const simulated=x.key===config.demo
 const official=!simulated&&(scoreSource==='tba'||(scoreSource==='auto'&&alliance.size>0))
 const scoutRows=[]
 for(const n of Object.keys(x.teams)){
 const rr=Object.values(x.reports).filter(r=>String(r.n)===n&&Number.isFinite(points(r))).sort((a,b)=>a.q-b.q)
 if(!rr.length)continue
 const v=rr.map(points),m=avg(v)
 scoutRows.push({n,v,rr,m,rank:+x.teams[n].rank,med:pct(v,.5),sd:Math.sqrt(avg(v.map(t=>(t-m)**2))),parts:['auto','teleop','end','post'].map(k=>avg(rr.map(r=>phaseScore(r,k)??0)))})
 }
 const rows=official&&chartMode!==6?[...alliance].map(([n,rr])=>{
   rr.sort((a,b)=>a.q-b.q)
   const v=rr.map(m=>m.score),m=avg(v)
   return {n,v,rr,m,rank:+x.teams[n].rank,med:pct(v,.5),sd:Math.sqrt(avg(v.map(t=>(t-m)**2)))}
 }):scoutRows
 rows.sort((a,b)=>b.m-a.m)
 rows.forEach((r,i)=>r.order=i+1)
 const names=['Strength','Consistency','Phase split','Rank vs. points','Trends','Alliance ranges']
 const tips=['Dot = median. Line = middle 50%. Ring = last three average.','Look toward the lower right for high scoring with less variation. Dashed lines mark event medians.','Average points per phase for the top 16 by mean. Zero-weight phases have no bar.','Higher is stronger. Rank 1 is on the right. Gap labels require all teams scored, six scores for the flagged team and a gap of eight places.','Dots show individual matches. The dark line averages three matches at a time.','Each pair joins '+home+'. Lines span the 10th to 90th percentile. Dots mark medians. Sorted by the lower bound.']
 if(official){
  names.splice(0,6,'Alliance scores','Consistency','TBA metrics','Rank vs. score','Trends','Margins')
  tips[2]='Compare official standings metrics, including auto fuel and tower averages when provided.'
  tips[3]='Each point compares official rank with mean alliance score. Rank 1 is on the right.'
  tips[5]='Alliance points minus opponent points. Lines show the middle 50% of margins, dots show medians. Negative values mean losses.'
 }
 names.push(simulated?'Demo overview':'TBA overview')
 tips.push(simulated?'Simulated standings for practice. Choose an imported event in Setup to see TBA results.':'Standings and qualification results from the selected event. Points per robot come only from scouting reports.')
 const modes=simulated?'':'<div class=row style="margin-bottom:12px"><button class="'+(official?'blue':'')+'" onclick="scoreSource=&quot;tba&quot;;charts()">TBA alliances</button><button class="'+(!official?'blue':'')+'" onclick="scoreSource=&quot;scout&quot;;if(chartMode===6)chartMode=0;charts()">Scouted robots</button></div><p>'+(official?'Each result belongs to an entire alliance. Partners and opponents affect every team’s numbers.':'Individual estimates use your scoring settings and completed reports.')+'</p>'
 const target=$('view')
 target.innerHTML='<div class="hero"><small>GRYPHON / ANALYTICS</small><h1>'+(simulated?'Simulated matches':esc(x.key))+'</h1><p>'+alliance.size+' teams with official results &nbsp; / &nbsp; '+Object.keys(x.reports).length+' reports saved &nbsp; / &nbsp; '+scoutRows.reduce((a,r)=>a+r.v.length,0)+' scored reports</p><p>'+(simulated?'Practice data':(x.refreshed?'Event data refreshed '+esc(new Date(x.refreshed).toLocaleString()):'Saved event data'))+'</p><button onclick="go(5)">Change event in Setup</button></div>'+modes+'<div class=row>'+[6,0,1,2,3,4,5].map(i=>{const n=names[i];return '<button aria-pressed="'+(i===chartMode)+'" class="'+(i===chartMode?'blue':'')+'" onclick="chartMode='+i+';charts()">'+n+'</button>'}).join('')+'</div><section><h2>'+names[chartMode]+'</h2><p>'+tips[chartMode]+'</p><div id=plot></div><p id=detail aria-live=polite>Tap a mark for details. Green diamonds identify '+home+'. * Fewer than six scores.</p></section>'
 const plot=$('plot')
 if(official&&chartMode===2){plot.innerHTML=officialMetrics();bindChartTips(plot);$('detail').textContent='';return}
 if(chartMode===6){plot.innerHTML=eventChart(scoutRows);bindChartTips(plot);$('detail').textContent='';return}
 if(!rows.length&&chartMode!==4){plot.textContent=official?'No completed qualification results yet. Import or refresh the event in Setup.':'No scored matches yet. In Setup, assign point values to the scoring questions and complete the reports. Select the demo event in Setup to explore the graphs.';return}
 const fmt=v=>v.toFixed(1),color=r=>r.n===home?'#387914':'#2164ad'
 const label=r=>r.n+(r.v.length<6?'*':'')
 const T=(a,b,t,size=14,c='#293849',anchor='start')=>'<text x="'+a+'" y="'+b+'" font-size="'+size+'" fill="'+c+'" text-anchor="'+anchor+'">'+esc(t)+'</text>'
 const L=(a,b,c,d,col='#dce3e8',w=1,dash='')=>'<line x1="'+a+'" y1="'+b+'" x2="'+c+'" y2="'+d+'" stroke="'+col+'" stroke-width="'+w+'" stroke-dasharray="'+dash+'"/>'
 const dot=(a,b,c,r=5,fill=c)=>'<circle cx="'+a+'" cy="'+b+'" r="'+r+'" fill="'+fill+'" stroke="'+c+'" stroke-width="2"/>'
 const mark=(r,a,b)=>r.n===home?'<rect x="'+(a-6)+'" y="'+(b-6)+'" width="12" height="12" transform="rotate(45 '+a+' '+b+')" fill="#387914"/>':dot(a,b,color(r))
 const group=(t,s)=>'<g tabindex="0" role="button" data-tip="'+esc(t)+'" aria-label="'+esc(t)+'"><title>'+esc(t)+'</title>'+s+'</g>'
 const svg=(h,s,w=700)=>'<svg style="display:block;width:100%;min-width:'+Math.min(w,540)+'px" viewBox="0 0 '+w+' '+h+'" aria-label="'+names[chartMode]+'">'+s+'</svg>'
 const base=Math.min(0,...rows.flatMap(r=>r.v)),max=Math.max(1,...rows.flatMap(r=>r.v))
 let out='',s=''
 if([0,2,5].includes(chartMode)){
 let data=rows.slice().sort((a,b)=>b.med-a.med),lo=base,hi=max
 if(chartMode===2){data=rows.slice(0,16);lo=Math.min(0,...data.map(r=>r.parts.filter(v=>v<0).reduce((a,b)=>a+b,0)));hi=Math.max(max,...data.map(r=>r.parts.filter(v=>v>0).reduce((a,b)=>a+b,0)))}
 if(chartMode===5&&official){lo=Math.min(lo,-1);hi=Math.max(hi,1)}
 if(chartMode===5&&!official){
 const h=rows.find(r=>r.n===home),pool=rows.filter(r=>r!==h).slice(0,16)
 if(!h||pool.length<2){plot.textContent='Score '+home+' and at least two partners to simulate alliances.';return}
 let seed=5549
 const pick=r=>r.v[Math.floor(((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)*r.v.length)]
 data=[]
 for(let i=0;i<pool.length;i++)for(const b of pool.slice(i+1)){
 const a=pool[i],v=Array.from({length:20000},()=>pick(h)+pick(a)+pick(b)).sort((a,b)=>a-b)
 data.push({n:a.n+' + '+b.n,v:a.v.length<b.v.length?a.v:b.v,low:v[1999],med:v[9999],high:v[17999]})
 }
 data.sort((a,b)=>b.low-a.low);data=data.slice(0,12)
 lo=Math.min(...data.map(r=>r.low))-1;hi=Math.max(...data.map(r=>r.high))+1
 out='<p><b style="color:#387914">'+home+'</b> + two partners · 20,000 trials per pair. Assumes independent scores and ignores defense and shared scoring locations.</p>'
 }
 const left=chartMode===5&&!official?144:80,X=t=>left+(t-lo)/(hi-lo)*(616-left),bottom=35+data.length*34
 for(let i=0;i<=5;i++){let v=lo+(hi-lo)*i/5;s+=L(X(v),25,X(v),bottom)+T(X(v),17,+fmt(v),13,undefined,'middle')}
 const cols=['#257de0','#f47230','#00b894','#f2a600'],keys=['A Auto','T Teleop','E Endgame','P Post']
 if(chartMode===2)out+=keys.map((k,i)=>'<b style="border-bottom:4px solid '+cols[i]+';margin-right:12px">'+k+'</b>').join('')
 data.forEach((r,i)=>{
 const y=44+34*i,c=color(r)
 let title=r.n.includes(' + ')?'Teams '+home+' + '+r.n:label(r),body=T(6,y+5,label(r),15,c)
 if(chartMode===2){
 let pos=0,neg=0
 r.parts.forEach((v,j)=>{let a=v>=0?pos:neg;if(v>=0)pos+=v;else neg+=v
 body+=L(X(a),y,X(a+v),y,cols[j],21)
 if(Math.abs(X(v)-X(0))>20)body+=T((X(a)+X(a+v))/2,y+5,keys[j][0],13,'#101820','middle')
 title+=' / '+keys[j]+' '+fmt(v)})
 }else{
 let a=r.low??pct(r.v,.25),b=r.high??pct(r.v,.75)
 body+=L(X(a),y,X(b),y,c,5)
 title+=' / '+fmt(a)+' to '+fmt(b)+' / median '+fmt(r.med)
 if(chartMode===0){const recent=avg(r.v.slice(-3));body+=dot(X(recent),y,c,10,'none');title+=' / recent '+fmt(recent)}
 body+=mark(r,X(r.med),y)
 }
 s+=group(title,'<rect x="0" y="'+(y-15)+'" width="699" height="31" fill="'+(r.n===home?'#eef8e6':'transparent')+'"/>'+body+T(685,y+5,fmt(chartMode===2?r.m:r.med),14,c,'end'))
 })
 out+='<div style="overflow:auto">'+svg(bottom+35,s+T(350,bottom+19,official&&chartMode===5?'Margin (points)':official?'Alliance points per match':'Points per match',14,undefined,'middle'))+'</div>'
 }else if(chartMode===4){
 const byTeam=new Map(rows.map(r=>[r.n,r]))
 const top=Object.keys(x.teams).sort((a,b)=>(b===home)-(a===home)||a-b).map(n=>byTeam.get(n)||{n,v:[]})
 out='<div class=row style="margin-bottom:16px"><input id=trendSearch type=search placeholder="Find team number or name" aria-label="Find team number or name" value="'+esc(trendFilter)+'" oninput="filterTrends()" style="max-width:320px"><button onclick="document.getElementById(&quot;trendSearch&quot;).value=&quot;&quot;;filterTrends()">Clear</button><b id=trendCount></b></div>'
 out+='<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr));gap:12px">'+top.map(r=>{
 const card='<article data-trend="'+esc(r.n)+'" style="min-width:0;border:1px solid '+(r.n===home?'#76b943':'#dbe2de')+';border-radius:12px;padding:10px;overflow:auto"><b>'+esc(r.n)+' &middot; '+esc(x.teams[r.n].name)+'</b>'
 if(!r.v.length)return card+'<p>'+(official?'No completed qualification matches yet.':'No scored reports yet. Check the scoring weights in Setup.')+'</p></article>'
 const X=q=>35+235*(q-1)/Math.max(1,r.rr.at(-1).q-1),Y=v=>120-88*(v-base)/(max-base)
 let dots='',line=T(8,17,(official?'Alliance':'Robot')+' pts / '+r.v.length+' matches'+(r.v.length<6?'*':''),14,color(r))+L(35,30,35,120)+L(35,120,275,120)+T(1,34,+fmt(max),11)+T(1,120,+fmt(base),11)+T(35,140,'Q1',12)+T(265,140,'Q'+r.rr.at(-1).q,12,undefined,'end')
 r.rr.forEach((m,i)=>{let a=X(m.q),b=Y(r.v[i])
 if(i>=3)line+=L(X(r.rr[i-1].q),Y(avg(r.v.slice(i-3,i))),a,Y(avg(r.v.slice(i-2,i+1))),'#142333',2)
 dots+=group(label(r)+' / Q'+m.q+' / '+fmt(r.v[i])+(official?' alliance pts':' robot pts')+(i>=2?' / Last 3: '+fmt(avg(r.v.slice(i-2,i+1))):''),dot(a,b,'transparent',11)+mark(r,a,b))})
 return card+svg(150,line+dots,290)+'</article>'
 }).join('')+'</div>'
 }else{
 const rank=chartMode===3,teams=rows.filter(r=>!rank||r.rank>0)
 if(!teams.length){plot.textContent='Import TBA standings to compare official and scouted rank.';return}
 const xmax=rank?Math.max(2,...teams.map(r=>r.rank)):max,ymax=rank?max:Math.max(1,...teams.map(r=>r.sd)),xmin=rank?1:base,ymin=rank?base:0
 const X=v=>75+540*(rank?xmax-v:v-xmin)/(xmax-xmin),Y=v=>334-295*(v-ymin)/(ymax-ymin)
 for(let i=0;i<=5;i++){
 const a=xmin+(xmax-xmin)*i/5,b=ymin+(ymax-ymin)*i/5
 s+=L(75,Y(b),615,Y(b))+T(65,Y(b)+4,+fmt(b),12,undefined,'end')+T(X(a),355,rank?Math.round(a):+fmt(a),12,undefined,'middle')}
 s+=T(15,18,rank?'Mean points':'Standard deviation (points)')+T(350,382,rank?'Official rank (1 at right)':'Mean points per match',14,undefined,'middle')
 if(!rank){const a=X(pct(teams.map(r=>r.m),.5)),b=Y(pct(teams.map(r=>r.sd),.5));s+=L(a,39,a,334,'#708090',1,'5 4')+L(75,b,615,b,'#708090',1,'5 4')}
 const used=[]
 for(const r of teams){
 const a=X(rank?r.rank:r.m),b=Y(rank?r.m:r.sd),gap=r.rank-r.order
 const flag=!official&&rank&&teams.length===Object.keys(x.teams).length&&r.v.length>=6&&Math.abs(gap)>=8?(gap>0?' Sleeper':' Overrated'):''
 let t=label(r)+flag,y=b-10
 while(used.some(([u,v])=>Math.abs(u-a)<55&&Math.abs(v-y)<15)&&y<330)y+=16
 used.push([a,y])
 const cap=teams.length<=20||flag||r.n===home?T(a,y,t,12,color(r),a>540?'end':'middle'):''
 s+=group(t+' / '+fmt(r.m)+' pts / SD '+fmt(r.sd)+(rank?' / rank '+r.rank:''),dot(a,b,color(r),11,'transparent').replace('stroke-width="2"','stroke-width="0"')+mark(r,a,b)+cap)
 }
 out='<div style="overflow:auto">'+svg(395,s)+'</div>'
 }
 plot.innerHTML=out
 bindChartTips(plot);if(chartMode===4)filterTrends()
}


let scoreSource='auto'
function officialSeries(margins=false){
 const series=new Map()
 for(const m of x.schedule){
  if(![m.red,m.blue].every(v=>Number.isFinite(v)&&v>=0))continue
  m.teams.forEach((id,i)=>{
   const n=String(id)
   if(!x.teams[n])return
   const own=i<3?m.red:m.blue,other=i<3?m.blue:m.red
   if(!series.has(n))series.set(n,[])
   series.get(n).push({q:m.q,score:margins?own-other:own,against:other})
  })
 }
 return series
}
function resultsGraph(n,data){
 const matches=data.filter(r=>r.official!=null&&r.against!=null)
 if(!matches.length)return ''
 const max=Math.max(1,...matches.flatMap(m=>[m.official,m.against]))
 const width=Math.max(360,matches.length*66+48)
 let bars=''
 for(const [i,m] of matches.entries()){
  const pos=30+i*(width-45)/matches.length
  const height=v=>v*136/max
  const label=n+' / Q'+m.q+' / alliance '+m.official+' / opponent '+m.against
  bars+='<g tabindex="0" role="button" data-tip="'+esc(label)+'" aria-label="'+esc(label)+'"><title>'+esc(label)+'</title>'
  for(const [j,v] of [m.official,m.against].entries()){
   const y=167-height(v),a=pos+j*27
   bars+='<rect x="'+a+'" y="'+y+'" height="'+height(v)+'" width="24" rx="2" fill="'+(j?'#526780':'#438222')+'"/><text x="'+(a+12)+'" y="'+(y-5)+'">'+v+'</text>'
  }
  bars+='<text x="'+(pos+25)+'" y="186">Q'+m.q+'</text></g>'
 }
 return '<h3>Qualification scores</h3><p>Left bar (green) = '+esc(n)+' alliance. Right bar = opponent. Scores include all three robots.</p><div style="overflow:auto"><svg role="img" aria-label="Alliance points by qualification match" viewBox="0 0 '+width+' 198" style="width:100%;min-width:'+width+'px;max-width:880px;font:12px sans-serif;text-anchor:middle;fill:#253446"><text x="34" y="14">Points</text><path d="M20 167 H'+width+'" stroke="#b4bfca"/>'+bars+'</svg></div>'
}
function officialMetrics(){
 const cols=standingsData()
 const keys=Object.keys(x.teams)
 const fields=cols.map((f,i)=>i).filter(i=>i>1&&keys.some(n=>Number.isFinite(cols[i].get(x.teams[n],n))))
 if(!fields.length)return '<p>No numeric standings yet. Refresh the event in Setup.</p>'
 if(!fields.includes(metricIndex))metricIndex=fields[0]
 const f=cols[metricIndex],value=n=>f.get(x.teams[n],n)
 const order=keys.filter(n=>Number.isFinite(value(n))).sort((a,b)=>value(b)-value(a)||x.teams[a].rank-x.teams[b].rank||a-b)
 const limit=Math.max(1,...order.map(value))
 return '<label>Standings metric<select onchange="metricIndex=Number(this.value);charts()">'+fields.map(i=>'<option value="'+i+'" '+(metricIndex===i?'selected':'')+'>'+esc(cols[i].title)+'</option>').join('')+'</select></label><p>Highest values first. Labels and units follow the event standings.</p>'+order.map(n=>'<div style="display:grid;grid-template-columns:74px 1fr 70px;gap:6px;align-items:center;margin:9px 0"><b>'+(n===config.home?'&#9670; ':'')+esc(n)+'</b><svg tabindex="0" role="button" data-tip="'+esc(n+' / '+f.title+' '+cellText(f,x.teams[n],n))+'" width="100%" height="16"><rect width="'+Math.max(0,value(n)/limit*100)+'%" height="16" rx="3" fill="'+(n===config.home?'#387914':'#2164ad')+'"/></svg><span>'+esc(cellText(f,x.teams[n],n))+'</span></div>').join('')
}

let trendFilter=''
function filterTrends(){
 const input=$('trendSearch')
 if(!input)return
 trendFilter=input.value
 const query=trendFilter.trim().toLowerCase()
 const cards=$('plot').querySelectorAll('[data-trend]')
 let count=0
 for(const card of cards){
   const n=card.getAttribute('data-trend')
   const show=(n+' '+x.teams[n].name).toLowerCase().includes(query)
   card.hidden=!show
   if(show)count++
 }
 $('trendCount').textContent=count?count+' of '+cards.length+' teams':'No matching teams'
}
function bindChartTips(plot){
 const tip=document.createElement('div')
 tip.hidden=true
 tip.id='chartTip'
 tip.setAttribute('role','status')
 tip.style.cssText='position:fixed;z-index:9999;pointer-events:none;max-width:min(280px,calc(100vw - 24px));background:#17251c;color:white;padding:10px 14px;border-radius:10px;box-shadow:0 4px 16px #0003;border-left:4px solid #76b943;font-size:14px;line-height:1.5'
 plot.appendChild(tip)
 function show(el,e){
   const text=el.getAttribute('data-tip')
   const id=text.match(/^\d+/)?.[0]
   const title=id?'Team '+id+' · '+(x.teams[id]?.name||''):text.split(' / ')[0]
   tip.innerHTML='<b style="display:block;color:#bce996">'+esc(title)+'</b>'+esc(id?text.slice(id.length).replace(/^\*?\s*\/?\s*/,''):text.slice(title.length+3))
   tip.hidden=false
   const box=el.getBoundingClientRect()
   const mouse=e&&e.clientX!==undefined&&(e.clientX||e.clientY)
   const a=mouse?e.clientX:box.left+box.width/2
   const b=mouse?e.clientY:box.top+box.height/2
   tip.style.left=Math.max(10,Math.min(innerWidth-tip.offsetWidth-10,a-tip.offsetWidth/2))+'px'
   tip.style.top=Math.max(8,Math.min(innerHeight-tip.offsetHeight-8,b>tip.offsetHeight+25?b-tip.offsetHeight-18:b+18))+'px'
 }
 for(const el of plot.querySelectorAll('[data-tip]')){
   el.style.cursor='pointer'
   el.onclick=el.onfocus=e=>show(el,e)
   el.onpointerenter=e=>{if(e.pointerType==='mouse')show(el,e)}
   el.onpointerleave=e=>{if(e.pointerType==='mouse')tip.hidden=true}
   el.onblur=()=>tip.hidden=true
   el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();show(el)}}
 }
}
function hideChartTip(){
 const el=$('chartTip')
 if(el)el.hidden=true
}
document.addEventListener('scroll',hideChartTip,true)
document.addEventListener('pointerdown',hideChartTip,true)
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideChartTip()})
