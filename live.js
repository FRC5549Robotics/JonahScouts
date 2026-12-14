// A single tab holds the credentials. IndexedDB holds the durable report queue.
let room=null,feed=null,loopBusy=false,backgroundDirty=false,saveCount=0,previewState=null
const delays={matches:30000,rankings:60000,schedule:120000}
function connectionPanel(){
 return `<section class=liveCard><h2>Live event</h2>
 <div class=row><b id=liveDetail></b><button onclick="wake(true)">Refresh now</button><button onclick="pauseTBA()">${feed?'Stop TBA updates':'Start TBA updates'}</button></div>
 <p>Import with a TBA read key once on the strategy laptop. While this tab is open, scores refresh every 30 seconds, rankings every minute and the schedule every two minutes.</p>
 <details ${room?'open':''}><summary>Team sync · Convex | v9.4</summary>
 <p>Use one host per event. Connect only to your team’s deployment. Connecting shares match reports, routes, scout names and pit notes. Robot photos and personal picklists stay on each device.</p>
 <div class=grid><label>Deployment URL<input id=cloudUrl type=url placeholder="https://your-team.convex.cloud" value="${esc(room?.url||localStorage.gryphonCloud||'https://adventurous-antelope-89.convex.cloud')}"></label>
 <label>Event<input id=cloudEvent value="${x.key===config.demo?'':esc(x.key)}" placeholder="Enter event key"></label>
 <label>Team access code<input type=password id=cloudCode autocomplete=off placeholder="Scout or host code"></label></div>
 <div class=row><button class=blue onclick="connectRoom(false)">Join as scout</button><button onclick="connectRoom(true)">Publish as host</button><button onclick="disconnectRoom()">Disconnect</button></div>
 <small>Use different, nonempty host and scout codes. Host shares event settings and TBA updates. Reconnect after reloading. Never enter a GitHub token, Convex deploy key or TBA key here.</small></details></section>`
}
function liveLabel(){
 const parts=[]
 if(globalThis.navigator?.onLine===false)parts.push('Offline · saved locally')
 if(feed&&feed.event===x?.key)parts.push(feed.error||'TBA · '+(feed.last?new Date(feed.last).toLocaleTimeString():'starting'))
 if(room)parts.push(room.error||((room.host?'Host':'Scout')+' · '+room.event+' · '+(room.last?new Date(room.last).toLocaleTimeString():'connecting')+' · '+room.pending+' pending'))
 return parts.join('  /  ')||'Local only'
}
function statusLive(){
 if(!x)return
 for(const id of ['liveBadge','liveDetail'])if($(id))$(id).textContent=liveLabel()
}
function pauseTBA(){
 if(feed){feed=null;token='';setup();statusLive();return}
 if(!token||x.key===config.demo){say('Import a real event with a TBA read key first.');return}
 startFeed(x.key);setup();wake(true)
}
function startFeed(key){
 const now=Date.now()
 feed={event:key,last:now,matches:now,rankings:now,schedule:now,retry:0}
}
function due(f,now){
 return Object.keys(delays).filter(k=>now-f[k]>=delays[k])
}
function readMatch(m){
 return {q:m.match_number,time:m.time,predicted_time:m.predicted_time,red:m.alliances.red.score,blue:m.alliances.blue.score,teams:['red','blue'].flatMap(c=>m.alliances[c].team_keys.map(n=>n.slice(3)))}
}
async function pollBlue(f,now,request=fetch){
 const jobs=due(f,now)
 if(!jobs.length||now<f.retry)return
 async function get(route){
 const res=await request('https://www.thebluealliance.com/api/v3/event/'+f.event+'/'+route,{headers:{'X-TBA-Auth-Key':token},redirect:'error',cache:'no-store',signal:globalThis.AbortSignal?.timeout?.(14000)})
 if(res.status===404&&route==='rankings')return null
 if(!res.ok)throw Error('TBA HTTP '+res.status)
 return res.json()
 }
 const [matches,rank,teams]=await Promise.all([jobs.includes('matches')||jobs.includes('schedule')?get('matches/simple'):null,jobs.includes('rankings')?get('rankings'):null,jobs.includes('schedule')?get('teams/simple'):null])
 if(feed!==f||x.key!==f.event||saveCount)return
 const next=structuredClone(x)
 for(const t of teams||[])next.teams[t.team_number]={...next.teams[t.team_number],name:t.nickname||'',city:t.city,state:t.state_prov,country:t.country}
 if(matches){
 const ms=matches.filter(m=>m.comp_level==='qm'&&['red','blue'].every(c=>m.alliances[c].team_keys.length===3)).map(readMatch).sort((a,b)=>a.q-b.q)
 if(ms.length&&jobs.includes('schedule'))next.schedule=ms
 else{
 const map=new Map(ms.map(m=>[m.q,m]))
 for(const m of next.schedule){
 const fresh=map.get(m.q)
 if(fresh&&fresh.teams.join()===m.teams.join())Object.assign(m,{red:fresh.red,blue:fresh.blue,predicted_time:fresh.predicted_time})
 }
 }
 }
 if(rank?.rankings?.length){
 next.rankColumns=rankingColumns(rank,f.event)
 for(const r of rank.rankings){
 const n=r.team_key.slice(3)
 if(next.teams[n])Object.assign(next.teams[n],rankFields(r))
 }
 }
 if(JSON.stringify(next)!==JSON.stringify(x)){
 next.refreshed=now
 await backgroundSave(next)
 }
 for(const k of jobs)f[k]=now
 f.last=now;f.error=''
}
function backgroundSave(next){
 validate(next)
 const previous=x
 x=next
 return new Promise((resolve,reject)=>{
 const tx=db.transaction('events','readwrite')
 tx.onabort=()=>{if(x===next)x=previous;reject(Error('Local storage failed'))}
 tx.oncomplete=()=>{if(x===next){backgroundDirty=true;redrawSafe()}resolve()}
 tx.objectStore('events').put(next)
 })
}
function redrawSafe(){
 if(!backgroundDirty||editing||saveCount||page===5||$('dialog')?.open||document.querySelector('.ghost')||document.activeElement?.matches?.('input,textarea,select'))return
 const pos=position(),team=activeTeam,prev=previewState
 backgroundDirty=false
 if(team)profile(team,true)
 else if(prev)preview(prev.q,prev.current)
 else go(page)
 if(!prev)restore(pos)
 else window.scrollTo(0,pos.y)
}
function baseline(e){
 const {key,teams,schedule,rankColumns,refreshed,questions,field,symmetry,types,roster}=e
 return JSON.stringify({key,teams,schedule,rankColumns,refreshed,questions,field,symmetry,types,roster})
}
async function cloud(r,method,params){
 const response=await fetch(r.url+'/api/'+(method==='read'?'query':'mutation'),{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:'live:'+method,format:'json',args:{event:r.event,code:r.code,...params}}),signal:globalThis.AbortSignal?.timeout?.(15000)})
 const result=await response.json()
 if(result.status!=='success')throw Error(typeof result.errorData==='string'?result.errorData.slice(0,90):'Connection failed · check deployment and code')
 return result.value
}
function disconnectRoom(){
 room=null;statusLive()
 if($('cloudCode'))$('cloudCode').value=''
}
function connectRoom(host){
 const url=$('cloudUrl').value.trim().replace(/\/$/,''),event=$('cloudEvent').value.trim().toLowerCase(),code=$('cloudCode').value.trim()
 if(!/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)?\.convex\.cloud$/.test(url))return say('Enter the HTTPS deployment URL ending in .convex.cloud.')
 if(!/^\d{4}[a-z][a-z0-9_-]{0,35}$/.test(event))return say('Enter an event key such as 2026new.')
 if(!code)return say(host?'Enter your host code.':'Enter your scout code.')
 if(host&&(x.key!==event||!ids().length))return say('Import and select the event before hosting.')
 if(event!==x.key&&editing)return
 $('cloudCode').value='';localStorage.gryphonCloud=url
 room={event,url,code,host,after:0,version:0,known:new Map(),pending:0,last:0,retry:0,ties:new Set()}
 if(!host)feed=null
 wake(true)
}
function records(e){
 const rows=[]
 for(const [k,r] of Object.entries(e.reports))rows.push(['m:'+k,JSON.stringify(r)])
 for(const [n,r] of Object.entries(e.pit)){
 const {photo,...info}=r;rows.push(['p:'+n,JSON.stringify({...info,n})])
 }
 return rows
}
function applyRemote(next,key,body,r){
 const incoming=JSON.parse(body),pit=key.startsWith('p:'),k=key.slice(2),table=pit?next.pit:next.reports,old=table[k],ties=[]
 if(pit){delete incoming.n;if(old?.photo)incoming.photo=old.photo}
 const resolved=resolveRecord(old,incoming,ties,key)
 if(ties.length)r.ties.add(key)
 else {r.ties.delete(key);if(resolved===incoming)table[k]=incoming}
}
function localEvent(k){
 return new Promise((ok,fail)=>{
 const req=db.transaction('events').objectStore('events').get(k)
 req.onsuccess=()=>ok(req.result);req.onerror=()=>fail(Error('Local read failed'))
 })
}
async function exchange(r,call=cloud){
 if(r.host){
 const setup=baseline(x)
 if(setup!==r.baseline){
 if(new TextEncoder().encode(setup).length>900000)throw Error('Use a smaller field image')
 const v=await call(r,'publish',{setup,form:signature(x)})
 r.version=v;r.baseline=setup
 }
 }
 if(room!==r)return
 const incoming=await call(r,'read',{after:r.after,version:r.version})
 if(room!==r||saveCount)return
 const switching=x.key!==r.event
 const prev=switching?await localEvent(r.event):x
 if(room!==r||saveCount||switching&&(editing||page!==5))return
 let next=prev?structuredClone(prev):blank(r.event)
 if(incoming.setup){
 const base=JSON.parse(incoming.setup)
 if(base.key!==r.event)throw Error('Wrong event')
 if(prev&&Object.keys(prev.reports).length&&signature(prev)!==incoming.form)throw Error('Questions differ · export a backup before changing event')
 Object.assign(next,base);normalize(next)
 }
 if(signature(next)!==incoming.form)throw Error('Sync paused · event settings differ')
 for(const row of incoming.updates)applyRemote(next,row.key,row.body,r)
 if(switching||JSON.stringify(next)!==JSON.stringify(x)){
 await backgroundSave(next)
 if(switching){localStorage.gryphon6Key=next.key;list='Primary';overlay=[];onlyHome=false;go(5)}
 }
 if(room!==r)return
 r.version=incoming.version
 for(const row of incoming.updates){r.known.set(row.key,row.body);r.after=row.seq}
 if(r.after<incoming.seq){r.retry=0;return}
 const waiting=records(x).filter(([key,body])=>{
 const remote=r.known.get(key)
 if(r.ties.has(key)&&remote&&JSON.parse(body).updatedAt>JSON.parse(remote).updatedAt)r.ties.delete(key)
 return remote!==body&&!r.ties.has(key)
 })
 r.pending=waiting.length
 for(const [key,body] of waiting.slice(0,8)){
 if(room!==r||saveCount||x.key!==r.event)break
 const result=await call(r,'send',{form:incoming.form,key,body})
 if(room!==r||x.key!==r.event||saveCount)return
 if(result.result==='tie')r.ties.add(key)
 if(result.result==='older'){
 const fixed=structuredClone(x);applyRemote(fixed,key,result.body,r)
 await backgroundSave(fixed)
 }
 r.known.set(key,result.body||body);r.pending--
 }
 r.last=Date.now();r.retry=r.last+(r.pending?500:5000)
 r.error=r.ties.size?'Conflicts · '+[...r.ties].slice(0,3).join(', '):''
}
async function wake(force=false){
 if(!x||loopBusy||saveCount||document.hidden||globalThis.navigator?.onLine===false){if(x)statusLive();return}
 loopBusy=true
 try{
 const now=Date.now(),f=feed
 if(f&&token&&f.event===x.key){
 if(force){f.matches=f.rankings=f.schedule=f.retry=0}
 try{await pollBlue(f,now)}catch(e){f.retry=now+15000;f.error=(e.message.startsWith('TBA HTTP')?e.message:'TBA unavailable')+' · retrying'}
 }
 const r=room
 if(r&&!saveCount&&(force||now>=r.retry)){
 try{await exchange(r)}catch(e){r.error=e.message.slice(0,100)+' · retrying';r.retry=Date.now()+10000}
 }
 redrawSafe()
 }finally{loopBusy=false;statusLive()}
}
if(typeof setInterval==='function'){
 setInterval(()=>wake(),1000)
 window.addEventListener('online',()=>wake(true))
 window.addEventListener('offline',statusLive)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake()})
}
