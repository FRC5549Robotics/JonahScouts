import vm from 'node:vm'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const read=name=>fs.readFileSync(new URL(name,import.meta.url),'utf8')
for(const file of ['convex/schema.js','convex/live.js']) assert.doesNotMatch(read(file),/v\.(string|number)\b(?!\()/,file)
const host='host-test',scout='scout-test'
const srv=vm.createContext({process:{env:{GRYPHON_HOST:host,GRYPHON_SCOUT:scout}},ConvexError:Error,query:o=>o.handler,mutation:o=>o.handler,v:{string(){},number(){}}})
vm.runInContext(read('convex/live.js').replace(/^import .*$/gm,'').replaceAll('export const ','var '),srv)
let tables={meets:[],observations:[]}
const db={
 async insert(name,item){tables[name].push({...item,_id:name+':'+tables[name].length})},
 async replace(id,item){const [name,i]=id.split(':');tables[name][i]={...item,_id:id}},
 async patch(id,item){const [name,i]=id.split(':');Object.assign(tables[name][i],item)},
 query(name){
 let rows=tables[name]
 const q={eq(k,v){rows=rows.filter(r=>r[k]===v);return q},gt(k,v){rows=rows.filter(r=>r[k]>v);return q}}
 return {withIndex(_,fn){fn(q);return {unique:()=>rows[0],take:n=>rows.slice().sort((a,b)=>a.seq-b.seq).slice(0,n)}}}
 }
}
let chain=Promise.resolve()
function call(r,m,p){
 const op=chain.then(()=>srv[m]({db},{...p,event:r.event,code:r.code}))
 chain=op.catch(()=>{})
 return op
}
const event='2026new'
function device(isHost=false){
 const mock={transaction(){const tx={objectStore:()=>({put:o=>{mock.saved=structuredClone(o);queueMicrotask(()=>tx.oncomplete())}})};return tx}}
 const context=vm.createContext({fetch,TextEncoder,console,URL,structuredClone,localStorage:{},window:{addEventListener(){}},document:{addEventListener(){},getElementById(){return null}},indexedDB:{open:()=>({})},snapshot:JSON.parse(read('events/2026new.json')),mock,call,auth:isHost?host:scout,isHost})
 const run=code=>vm.runInContext(code,context)
 for(const [,file] of read('index.html').matchAll(/<script src="([^"?]+)(?:[?][^"]*)?"/g))if(file!=='install.js')run(read(file))
 run(`x=normalize(snapshot);db=mock;editing=true;path=[[[.1,.2]]];room={event:x.key,code:auth,host:isHost,known:new Map(),version:0,after:0,ties:new Set()}`)
 return {run,sync:()=>run('exchange(room,call)')}
}
await assert.rejects(call({event,code:' '},'read',{after:0,version:0}),/code/)
const lead=device(true),phones=Array.from({length:6},()=>device())
await assert.rejects(call({event,code:'bad'},'read',{after:0,version:0}),/code/)
await assert.rejects(call({event,code:scout},'publish',{setup:'{}',form:'xyz'}),/code/)
await lead.sync()
assert(!tables.meets[0].setup.includes(host))
await Promise.all(phones.map(p=>p.sync()))
for(const [i,p] of phones.entries())p.run(`for(const m of x.schedule.slice(0,10)){
 const n=m.teams[${i}]
 x.reports[m.q+'-'+n]={n,q:m.q,by:'S${i}',answers:{autoCycles:1,teleopCycles:2},strokes:[],updatedAt:1000+m.q}
}`)
await Promise.all(phones.slice(0,5).map(p=>p.sync()))
assert.equal(tables.observations.length,40)
for(let i=0;i<8;i++)await Promise.all([...phones,lead].map(p=>p.sync()))
assert.equal(tables.observations.length,60)
for(const p of [...phones,lead])assert.equal(p.run('Object.keys(x.reports).length'),60)
phones[4].run("x.reports['1-5549'].updatedAt=3000;x.reports['1-5549'].answers.autoCycles=7;x.pit[5549]={by:'P',updatedAt:3200,notes:'swerve',photo:'data:image/jpeg;base64,AAAA'}")
await phones[4].sync();await lead.sync()
assert.equal(lead.run("x.reports['1-5549'].answers.autoCycles"),7)
assert.equal(lead.run('x.pit[5549].notes'),'swerve')
assert.equal(lead.run('x.pit[5549].photo'),undefined)
assert.equal(lead.run('JSON.stringify(path)'),'[[[0.1,0.2]]]')
assert.equal(lead.run('editing'),true)
lead.run(`token='fake';startFeed(x.key);feed.matches=feed.rankings=feed.schedule=0;var urls=[]`)
const poll=now=>lead.run(`pollBlue(feed,${now},async url=>{urls.push(url);return {ok:true,json:async()=>url.endsWith('rankings')?{rankings:[{team_key:'frc5549',rank:1}]}:url.endsWith('teams/simple')?[]:[{comp_level:'qm',match_number:1,alliances:{red:{score:777,team_keys:x.schedule[0].teams.slice(0,3).map(n=>'frc'+n)},blue:{score:333,team_keys:x.schedule[0].teams.slice(3).map(n=>'frc'+n)}}}]}})`)
await poll(30000);assert.equal(lead.run('urls.length'),1)
await poll(60000);assert.equal(lead.run('urls.length'),3)
await poll(120000);assert.equal(lead.run('urls.length'),6)
await lead.sync();await phones[5].sync()
assert.equal(phones[5].run('x.teams[5549].rank'),1)
assert.equal(phones[5].run('x.schedule[0].red'),777)
assert.equal(phones[5].run('Object.keys(x.reports).length'),60)
console.log('Simulated host + 6 clients: 60 unique reports, offline replay, edits, pit privacy, TBA intervals, score distribution, access checks passed.')


const analyticsDevice=device()
analyticsDevice.run("x.questions.find(q=>q.id==='autoCycles').pts=2")
assert.equal(analyticsDevice.run("matchRows('5549')[0].official"),642)
assert.equal(analyticsDevice.run("matchRows('5549')[0].against"),263)
assert.equal(analyticsDevice.run("matchRows('5549')[0].own"),null)
analyticsDevice.run("for(const n of x.schedule[0].teams.slice(3))x.reports['1-'+n]={q:1,n,answers:{autoCycles:3}}")
assert.equal(analyticsDevice.run("matchRows('5549')[0].own"),6)
assert.equal(analyticsDevice.run("matchRows('5549')[0].total"),18)
analyticsDevice.run("x.schedule[0].blue=-1")
assert.equal(analyticsDevice.run("matchRows('5549')[0].official"),null)
assert.equal(lead.run("matchRows('4253')[0].official"),777)
console.log('TBA and scouting comparisons passed')

const officialDevice=device()
assert.equal(officialDevice.run("officialSeries().size"),75)
assert.equal(officialDevice.run("officialSeries().get('5549').length"),10)
assert.equal(officialDevice.run("officialSeries().get('5549')[0].score"),642)
assert.equal(officialDevice.run("officialSeries(true).get('5549')[0].score"),379)
assert.equal(officialDevice.run("officialSeries(true).get('4253')[0].score"),-379)
officialDevice.run("x.schedule[0].red=-1")
assert.equal(officialDevice.run("officialSeries().get('5549').length"),9)
console.log('Official qualification scores and margins passed')
