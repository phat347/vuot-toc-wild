import { strict as assert } from 'node:assert'
import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import { build } from 'esbuild'
import { countPoints } from './lib/score.mjs'
import { Wild } from './model.mjs'
const db=new DatabaseSync(':memory:')
for(const p of fs.readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())db.exec(fs.readFileSync('drizzle/'+p,'utf8'))
const DB={
 prepare(sql){
  let stmt=db.prepare(sql)
  const dispatch=(args)=>({all:()=>({results:stmt.all(...args)})})
  return {...dispatch([]),bind(...params){return dispatch(params)}}
 },
 batch(queries){return queries.map(q=>q.all())}
}
globalThis.testDB=DB
let {outputFiles:[{text}]}=await build({entryPoints:['app/api/scores/route.ts'],bundle:true,write:false,platform:'node',format:'esm',plugins:[{name:'localdb',setup(x){
 x.onResolve({filter:/cloudflare:workers/},()=>({path:'db',namespace:'mock'}))
 x.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:'export const env={ DB:globalThis.testDB }'}))
}}]})
const api=await import('data:text/javascript;base64,'+Buffer.from(text).toString('base64'))
const post=async payload=>api.POST(new Request('https://local.test/api/scores',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}))
const session=async()=> (await (await post({action:'start'})).json()).ticket
const read=async()=> (await (await api.GET()).json()).rows
const a=await session(), b=await session()
const one={action:'finish',ticket:a,name:'Bình',events:[1,1202,4000*3+2]}
const two={action:'finish',ticket:b,name:'Hà',events:[2,3001]}
const old=Date.now;const t=old();Date.now=()=>t+30010
assert.equal((await post({...one,events:[2,3]})).status,400)
assert.equal((await post({...one,name:'<script>'})).status,400)
assert.equal((await post({...one,events:[1000000]})).status,400)
assert.equal((await post({...one,score:999999})).status,200)
assert.equal((await post(one)).status,200)
assert.equal((await post({...one,name:'C'})).status,409)
assert.equal((await read()).length,1)
assert.equal((await post(two)).status,200)
const rows=await read()
assert.deepEqual(rows.map(o=>[o.name,o.score]),[['Bình',43],['Hà',23]])
assert.equal(countPoints([2,1000*3+1,2000*3,3000*3+2,4000*3+2]),102)
console.log('Two visitors, replay protection, ordering, score cap, double scoring OK',rows)
Date.now=old
let model=new Wild(new Uint8Array(fs.readFileSync('public/bust.bin')).buffer)
assert(model.faces.every(i=>i<model.n))
model.pose(.13,-.04,.05,.6,.72,.05,.05,.03)
assert(model.v.every(Number.isFinite))
console.log('Geometry + rig OK',model.n,model.faces.length/3)
