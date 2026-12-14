import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const read = (file) => fs.readFileSync(new URL(file, import.meta.url), "utf8");
const context = vm.createContext({
  console,
  fetch,
  URL,
  TextEncoder,
  structuredClone,
  assert,
  window: { addEventListener() {}, scrollTo() {} },
  document: {
    addEventListener() {},
    getElementById() {
      return null;
    },
  },
  indexedDB: {
    open() {
      return {};
    },
  },
  localStorage: {},
  snapshot: JSON.parse(read("events/2026new.json")),
  alert: console.log,
  clock: () => Date.now(),
});
for (const [, name] of read("index.html").matchAll(/<script src="([^"?]+)(?:[?][^"]*)?"/g))
  if (name !== "install.js") vm.runInContext(read(name), context);
await vm.runInContext(
  `(async()=>{
const start=clock()
x=demo();validate(x);assert.equal(Object.keys(x.reports).length,72);assert.equal(stats(5549).count,6)
assert.equal(config.start,config.demo)
x=normalize(snapshot);assert.equal(Object.values(x.teams).filter(t=>t.robotPhoto).length,61);
assert.deepEqual(counts(x).map(q=>q.id),['autoCycles','teleopCycles','fouls'])
let images={teams:{5549:{}}}
attachPhotos(images,[{team_keys:['frc5549'],type:'youtube',direct_url:'https://youtube.com/demo'},{team_keys:['frc5549'],type:'imgur',foreign_key:'abc'},{team_keys:['frc5549'],type:'imgur',preferred:true,direct_url:'https://i.imgur.com/new.jpg'}])
assert.equal(images.teams[5549].robotPhoto,'https://i.imgur.com/new.jpg')
assert.equal(safePhoto('https://i.imgur.com.fake.example/x'),'')
assert(photo(5549).includes('2KlHDf9m'))
x.pit[5549]={photo:'data:image/jpeg;base64,YWJj'};assert(!photo(5549).includes('2KlHDf9m'));delete x.pit[5549];
validate(x);assert.equal(x.schedule.length,125)
let m=x.schedule[0]
let f=await eventData(' 2027VABLA ','key',async url=>({ok:true,json:async()=>url.endsWith('rankings')?{rankings:[{team_key:'frc5549',rank:3}]}:url.endsWith('teams/simple')?m.teams.map(n=>({team_number:+n,key:'frc'+n})): [{match_number:1,comp_level:'qm',predicted_time:888,alliances:{red:{score:33,team_keys:m.teams.slice(0,3).map(n=>'frc'+n)},blue:{score:22,team_keys:m.teams.slice(3).map(n=>'frc'+n)}}}]}))
validate(f);assert.equal(f.key,'2027vabla');assert.equal(f.schedule[0].red,33);assert.equal(f.schedule[0].predicted_time,888);assert.equal(f.teams[5549].rank,3)
await assert.rejects(eventData('2027vabla',''),/read key/)
await assert.rejects(eventData('2027vabla','wrong',async()=>({ok:false,status:401,text:async()=>'Bad key'})),/401/)
assert.deepEqual(transform([.25,.25],true,'rotate'),[.75,.75]);assert.deepEqual(transform([.25,.25],true,'mirror'),[.75,.25])
let prior=structuredClone(x)
prior.questions=[...['a','t'].flatMap(p=>['L1','L2','L3','Ov','Miss'].map((v,i)=>({id:p+v,type:'count',label:['Pantry L1','Pantry L2','Pantry L3','Oven','Misses'][i]}))),...structuredClone(extras)]
prior.reports['1-5549']={n:'5549',q:1,answers:{aL1:5,driver:4},strokes:[]}
normalize(prior)
assert.equal(prior.reports['1-5549'].archivedCounts.aL1,5)
assert.equal(prior.reports['1-5549'].answers.autoCycles,null)
assert.equal(prior.reports['1-5549'].answers.driver,4)
assert.equal(counts(prior).length,3)
const mocked=async url=>({ok:true,json:async()=>url.endsWith('team_media')?[{type:'imgur',foreign_key:'robot',team_keys:['frc5549']}]:url.endsWith('teams/simple')?[{team_number:5549,key:'frc5549',nickname:'Gryphon'}]:[]})
const imported=await eventData('2026new','test',mocked)
assert.equal(imported.teams[5549].robotPhoto,'https://i.imgur.com/robot.jpg')
const fallback=await eventData('2026new','test',async url=>{if(url.endsWith('team_media'))throw Error('timeout');return mocked(url)})
assert.equal(fallback.teams[5549].name,'Gryphon')
assert.equal(fallback.mediaWarning,true)
let legacy=normalize({...blank('2025test'),metrics:['Auto','Tele'],weights:[1,2],reports:{test:{values:[3,4],path:[[0,1]]}}})
assert.equal(legacy.reports.test.answers.m1,4);assert(legacy.reports.test.legacy)
let l=cleanList({2910:0,p2910:1,pp2910:3});place(l,2910,2);assert.equal(l.tier[2910],2);assert(!l.order.pp2910)
const qrStart=clock()
let codes=0,total=0,receivedRows={},full={}
for(let station=0;station<6;station++){
 const reports=x.schedule.slice(0,10).map(m=>{
 const r={n:m.teams[station],q:m.q,by:'S'+station,updatedAt:1700000000000+m.q,notes:'Clear lane',answers:Object.fromEntries(x.questions.map(q=>[q.id,q.type==='count'?1:q.type==='choice'?Object.keys(q.options)[0]:3])),strokes:[[[.1,.2],[.25,.5],[.3,.2]],[[.15,.3],[.45,.68]]]}
 full[r.q+'-'+r.n]=r;return r
 })
 for(const batch of batches(reports)){
 const text=packet(batch)
 total+=new TextEncoder().encode(text).length;codes++
 const matrix=Encoder.create(text,{errorCorrectionLevel:'M'}).modules
 const size=(matrix.size+8)*5,pixels=new Uint8ClampedArray(size*size*4).fill(255)
 for(let i=0;i<size;i++)for(let j=0;j<size;j++){
 let a=Math.floor(i/5)-4,b=Math.floor(j/5)-4
 if(a>=0&&b>=0&&a<matrix.size&&b<matrix.size&&matrix.get(a,b))pixels.fill(0,(i*size+j)*4,(i*size+j)*4+3)
 }
 const decoded=jsQR(pixels,size,size).data;assert.equal(decoded,text)
 for(let r of unpack(decoded)){
 const k=r.q+'-'+r.n
 assert.equal(r.strokes.length,2);assert.equal(r.answers.autoCycles,1);assert.equal(r.answers.driver,3)
 assert.equal(resolveRecord(r,full[k],[],k),full[k]);receivedRows[k]=r
 }
 }
}
assert.equal(Object.keys(receivedRows).length,60)
x.reports=receivedRows;validate(x)
counts(x)[0].pts=3;counts(x)[1].pts=1
let first=Object.values(x.reports)[0]
assert.equal(points(first),4);first.answers.teleopCycles=null;assert.equal(phaseScore(first,'auto'),3);assert.equal(points(first),null)
assert.equal(resolveRecord(first,{...first,updatedAt:first.updatedAt+1,notes:'edited'},[],'test').notes,'edited')
console.log({reports:60,codes,bytesPerReport:total/60,simulatedQRms:clock()-qrStart,totalMs:clock()-start})
})()`,
  context,
);
