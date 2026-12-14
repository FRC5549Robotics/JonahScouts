import {defineSchema,defineTable} from 'convex/server'
import {v} from 'convex/values'
export default defineSchema({
 meets:defineTable({event:v.string(),setup:v.string(),version:v.number(),seq:v.number(),form:v.string()}).index('event',['event']),
 observations:defineTable({event:v.string(),key:v.string(),seq:v.number(),body:v.string(),time:v.number()}).index('record',['event','key']).index('updates',['event','seq'])
})
