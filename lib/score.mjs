// Times are integer milliseconds. Both the renderer and the score endpoint use these rules.
export const WIND_AT=20000, DURATION=30000, GUST=2000, MIN_GAP=85
export const comboLimit=ms=>ms>=WIND_AT?1150:1550
export const windPhase=ms=>ms<WIND_AT||ms>=DURATION?-1:Math.floor((ms-WIND_AT)/GUST)
export function starAt(ms){
  if(ms<4000||ms>=DURATION)return 0
  const phase=windPhase(ms)
  return phase>=0?(phase%2?2:1):(Math.floor((ms-4000)/3400)%2?1:2)
}
export function hit(ms,region,last,combo){
  if(!Number.isInteger(ms)||ms<0||ms>=DURATION||ms-last<MIN_GAP)return null
  const chain=ms-last>comboLimit(ms)?1:combo+1
  const double=region!==0&&starAt(ms)===region
  return {chain,double,value:(10+Math.min(chain-1,20)*3)*(double?2:1)}
}
// Each stroke encodes an active play time and a region: crown, left, right.
export function countPoints(events){
  if(!Array.isArray(events)||!events.length||events.length>Math.ceil(DURATION/MIN_GAP))return null
  let last=-2000,combo=0,points=0
  for(const ev of events){
    if(!Number.isSafeInteger(ev)||ev<0||ev>=DURATION*3)return null
    const region=ev%3,ms=(ev-region)/3
    const step=hit(ms,region,last,combo)
    if(!step)return null
    combo=step.chain;points+=step.value;last=ms
  }
  return points
}
export function validName(raw){
  if(typeof raw!=='string')return null
  const name=raw.normalize('NFC').trim().replace(/\s+/gu,' ')
  return (!name||name.length>18||/[\p{Cc}\p{Cf}<>]/u.test(name))?null:name
}
