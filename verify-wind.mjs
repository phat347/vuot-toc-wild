import { strict as assert } from 'node:assert'
import { starAt,comboLimit,countPoints,hit,windPhase } from './lib/score.mjs'
import { medals,freshRun,recordHit,finalize,newlyEarned,windHits } from './lib/medals.mjs'
assert.equal(medals.length,19)
assert.deepEqual([0,3999,4000,7399,7400,17600,19999,20000,21999,22000,24000,26000,28000,30000].map(starAt),[0,0,2,2,1,2,2,1,1,2,1,2,1,0])
assert.equal(comboLimit(19999),1550)
assert.equal(comboLimit(20000),1150)
assert.deepEqual([19999,20000,22000,29999,30000].map(windPhase),[-1,0,1,4,-1])
assert.equal(hit(20000,1,18850,14).chain,15)
assert.equal(hit(20000,1,18849,14).chain,1)
assert.equal(hit(19000,2,17500,14).chain,15)
assert.equal(hit(22000,2,21915,14).value,104)
assert.equal(hit(22000,2,21916,14),null)
const play=(seq,completed=true)=>{
 const run=freshRun(),events=[]
 let score=0,combo=0,last=-2000
 for(let [ms,region] of seq){
  const step=hit(ms,region,last,combo)
  assert(step)
  combo=step.chain;score+=step.value;last=ms
  events.push(ms*3+region)
  recordHit(run,ms,region,region===2?1:-1,step,score)
 }
 if(completed)finalize(run,3)
 assert.equal(countPoints(events),score)
 return {run,ids:newlyEarned(run,[0,1,2,3,4,5,6,7])}
}
const seq=(n,start,dt,r)=>Array.from({length:n},(_,i)=>[start+dt*i,typeof r==='function'?r(i):r])
assert.deepEqual(play(seq(8,0,400,1)).ids,[8])
assert.deepEqual(play(seq(8,200,400,1)).ids,[])
for(let dir of [1,2])assert.deepEqual(play([[0,dir],[900,0],[1250,0],[2000,3-dir]]).ids,[9])
assert.deepEqual(play([[0,1],[800,0],[2001,2]]).ids,[])
assert.deepEqual(play([[0,1],[900,0],[1000,1]]).ids,[])
assert.deepEqual(play(seq(10,4100,125,2)).ids,[10])
assert.deepEqual(play(seq(10,4100,125,i=>i===5?1:2)).ids,[])
assert.deepEqual(play(seq(5,20000,2000,i=>1+i%2)).ids,[11,16])
assert.equal(windHits(play(seq(5,20000,100,1)).run),1)
assert.deepEqual(play(seq(10,27200,200,1)).ids,[12])
assert.deepEqual(play(seq(9,27400,200,1)).ids,[])
assert.deepEqual(play(seq(24,1100,700,i=>1+i%2)).ids,[13])
assert.deepEqual(play(seq(24,1100,700,i=>1+i%2),false).ids,[])
assert.deepEqual(play(seq(25,1100,700,i=>1+i%2)).ids,[])
// Crown streaks stop when changing region or breaking the combo.
assert.deepEqual(play(seq(7,4100,200,0)).ids,[14])
assert.deepEqual(play(seq(8,4100,200,i=>i===4?1:0)).ids,[])
assert.deepEqual(play([...seq(6,4100,200,0),[6651,0]]).ids,[])
// All three regions must reach the goal in the same round.
const salon=seq(30,4100,200,i=>i%3)
assert.equal(play(salon.slice(0,-1)).run.progress[15],9)
assert.deepEqual(play(salon).ids,[9,15])
assert.equal(freshRun().progress[15],0)
// Only the first correct hit within [0, 500) ms counts per gust.
assert.equal(play(seq(5,20000,100,1)).run.progress[16],1)
assert.deepEqual(play([[20499,1],[24499,1],[26499,2]]).ids,[16])
assert.deepEqual(play([[20500,1],[24499,1],[26499,2]]).ids,[])
assert.deepEqual(play([[20100,2],[24499,1],[26499,2]]).ids,[])
assert.equal(play([[19999,2],[20100,2],[20300,1]]).run.progress[16],1)
// A round trip needs five consecutive hits in one combo, from either side.
const oldAwards=Array.from({length:17},(_,i)=>i)
const trip=regions=>regions.map((region,i)=>[500+i*300,region])
for(const side of [1,2]){
 const route=trip([side,0,3-side,0,side])
 assert.equal(play(route.slice(0,4)).run.progress[17],4)
 assert.deepEqual(newlyEarned(play(route,false).run,oldAwards),[17])
 assert.equal(play([...route.slice(0,4),[2951,side]]).run.progress[17],4)
}
assert.equal(play(trip([1,0,2,0,0,1])).run.progress[17],4)
assert.equal(play(trip([1,0,1,0,2,0,1])).run.progress[17],5)
// Measure active time from the first to last hit, never across broken combos.
const flight=seq(20,500,1000,1)
assert.equal(play([...flight,[20499,1]]).run.progress[18],19)
assert.deepEqual(newlyEarned(play([...flight,[20500,1]],false).run,oldAwards),[18])
assert.equal(play([...flight,[20651,1],[21651,1]]).run.progress[18],19)
assert.equal(play([...seq(11,0,1000,1),...seq(11,12000,1000,2)]).run.progress[18],10)
const both=play([...trip([1,0,2,0,1]),...seq(19,2500,1000,1)]).run
assert.deepEqual(newlyEarned(both,oldAwards),[17,18])
assert.deepEqual(newlyEarned(both,[...oldAwards,17,18]),[])
assert.deepEqual(freshRun().progress.slice(17),[0,0])
let run=play(seq(160,0,130,i=>i%3)).run
assert.deepEqual(newlyEarned(run,[0,1,2,3,4,5,6,7,8,9,10,11,12,13]),[15,18])
assert.deepEqual(newlyEarned(run,medals.map((_,i)=>i)),[])
assert.deepEqual(newlyEarned(run,[]).filter(i=>i<8),[0,1,3,4,5,6,7])
const rand=()=>Math.random()
for(let i=0;i<300;i++){
 const a=[]
 for(let t=20;t<30000;t+=85+Math.floor(rand()*1700))a.push([t,Math.floor(rand()*3)])
 play(a)
}
console.log('19 medals checked, 2 new unlocks and edge cases, 300 simulated rounds passed.')
