import {queryGeneric as query,mutationGeneric as mutation} from 'convex/server'
import {v,ConvexError} from 'convex/values'
const common={event:v.string(),code:v.string()}
function reject(msg){throw new ConvexError(msg)}
function authorize(a,host=false){
 if(!/^\d{4}[a-z][a-z0-9_-]{0,35}$/.test(a.event))reject('Invalid event')
 const admin=process.env.GRYPHON_HOST,scout=process.env.GRYPHON_SCOUT
 if(!admin?.trim()||!scout?.trim()||admin.trim()===scout.trim())reject('Set different nonempty host and scout codes in Convex')
 if(!a.code.trim())reject('Enter a team code')
 if(a.code!==admin&&(host||a.code!==scout))reject('Check team code')
}
const meet=(ctx,a)=>ctx.db.query('meets').withIndex('event',q=>q.eq('event',a.event)).unique()
export const publish=mutation({args:{...common,setup:v.string(),form:v.string()},handler:async(ctx,a)=>{
 authorize(a,true)
 const baseline=JSON.parse(a.setup)
 if(baseline.key!==a.event||!baseline.questions?.length||!baseline.teams||!Array.isArray(baseline.schedule))reject('Invalid baseline')
 const old=await meet(ctx,a)
 if(old?.seq&&old.form!==a.form)reject('Questions locked after first synced report')
 if(old?.setup===a.setup)return old.version
 const next={event:a.event,setup:a.setup,form:a.form,version:(old?.version||0)+1,seq:old?.seq||0}
 if(old)await ctx.db.replace(old._id,next)
 else await ctx.db.insert('meets',next)
 return next.version
}})
export const read=query({args:{...common,after:v.number(),version:v.number()},handler:async(ctx,a)=>{
 authorize(a)
 const e=await meet(ctx,a)
 if(!e)reject('Host must publish this event first')
 const updates=await ctx.db.query('observations').withIndex('updates',q=>q.eq('event',a.event).gt('seq',a.after)).take(12)
 return {version:e.version,setup:e.version===a.version?null:e.setup,form:e.form,seq:e.seq,updates:updates.map(({key,body,seq})=>({key,body,seq}))}
}})
export const send=mutation({args:{...common,form:v.string(),key:v.string(),body:v.string()},handler:async(ctx,a)=>{
 authorize(a)
 const e=await meet(ctx,a)
 if(!e||e.form!==a.form)reject('Event configuration differs')
 const r=JSON.parse(a.body),base=JSON.parse(e.setup)
 const pit=a.key.startsWith('p:'),time=r.updatedAt||0
 if(!/^[1-9]\d{0,5}$/.test(String(r.n))||!base.teams[r.n]||!Number.isSafeInteger(time)||time<0||time>Date.now()+600000||typeof r.by!=='string')reject('Check team, initials and device clock')
 if(pit){
 if(a.key!=='p:'+r.n||r.photo)reject('Invalid pit report')
 }else{
 const m=base.schedule.find(m=>m.q===r.q)
 if(a.key!=='m:'+r.q+'-'+r.n||!Number.isSafeInteger(r.q)||r.q<1||(m&&!m.teams.includes(String(r.n)))||!r.answers||!Array.isArray(r.strokes))reject('Invalid match report')
 for(const q of base.questions){
 const val=r.answers[q.id]
 if(val!=null&&val!==''&&(q.type==='choice'?!Object.hasOwn(q.options,val):!Number.isSafeInteger(val)||val<0))reject('Invalid answer')
 }
 if(!r.strokes.every(s=>Array.isArray(s)&&s.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&v>=0&&v<=1))))reject('Invalid route')
 }
 const old=await ctx.db.query('observations').withIndex('record',q=>q.eq('event',a.event).eq('key',a.key)).unique()
 if(old&&old.time>=time){
 if(old.time===time&&old.body!==a.body){
 const prior=JSON.parse(old.body)
 if(!prior.compact||r.compact)return {result:r.compact&&!prior.compact?'older':'tie',body:old.body}
 }else return {result:old.time===time?'same':'older',body:old.body}
 }
 const doc={event:a.event,key:a.key,body:a.body,time,seq:e.seq+1}
 if(old)await ctx.db.replace(old._id,doc)
 else await ctx.db.insert('observations',doc)
 await ctx.db.patch(e._id,{seq:doc.seq})
 return {result:'saved'}
}})
