import { env } from 'cloudflare:workers';
import { countPoints,validName } from '../../../lib/score.mjs';
export const dynamic='force-dynamic';
function reply(data:unknown,status=200){
  return Response.json(data,{status,headers:{'Cache-Control':'private, no-store, max-age=0'}})
}
const list=`SELECT nickname AS name, score FROM wild_rounds WHERE score IS NOT NULL ORDER BY score DESC, finished ASC, rowid ASC LIMIT 10`;
export async function GET(){
  try{
    return reply({rows:(await env.DB!.prepare(list).all()).results});
  }catch{return reply({error:'unavailable'},503)}
}
export async function POST(r:Request){
  try{
    if(r.headers.get('sec-fetch-site')==='cross-site'||!r.headers.get('content-type')?.startsWith('application/json'))return reply({error:'format'},403)
    if(Number(r.headers.get('content-length'))>4800)return reply({error:'size'},413)
    const body=await r.text();
    if(body.length>4800)return reply({error:'size'},413)
    let data;
    try{data=JSON.parse(body)}catch{return reply({error:'format'},400)}
    const now=Date.now(), db=env.DB!;
    if(data?.action==='start'){
      const ticket=crypto.randomUUID();
      await db.batch([
        db.prepare("DELETE FROM wild_rounds WHERE finished IS NULL AND started < ?").bind(now-86400000),
        db.prepare("INSERT INTO wild_rounds (ticket,started) VALUES (?,?)").bind(ticket,now)
      ]);
      return reply({ticket})
    }
    const name=validName(data?.name), score=countPoints(data?.events), id=data?.ticket;
    if(data?.action!=='finish'||!name||!score||typeof id!=='string'||id.length!==36)
      return reply({error:'invalid'},400)
    // A conditional write makes two submissions for the same round idempotent.
    const [,saved,leaders]=await db.batch([
      db.prepare("UPDATE wild_rounds SET nickname=?, score=?, finished=? WHERE ticket=? AND finished IS NULL AND started BETWEEN ? AND ?").bind(name,score,now,id,now-86400000,now-27000),
      db.prepare("SELECT nickname,score FROM wild_rounds WHERE ticket=?").bind(id),
      db.prepare(list)
    ]);
    const first=saved.results?.[0] as {nickname:string,score:number}|undefined;
    if(!first||first.nickname!==name||first.score!==score)return reply({error:'round'},409)
    return reply({score,rows:leaders.results})
  }catch{return reply({error:'unavailable'},503)}
}
