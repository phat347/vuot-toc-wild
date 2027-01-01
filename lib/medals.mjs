import {windPhase,DURATION,WIND_AT,GUST} from './score.mjs'
// IDs are indices persisted in WildTrip1 across releases. New medals are appended only.
export const medals=[
 ['Khách hạng tóc','Vuốt tóc Wild lần đầu.',1],
 ['Tóc mái hay mái bay?','Vuốt trên đỉnh đầu 5 lần trong một ván.',5],
 ['Hai tay hai lược','Đổi bên tóc liên tiếp 6 lần.',6],
 ['Tổ lái máy sấy','Đạt combo 15 lần vuốt.',15],
 ['Tóc vàng nhập cảnh','Vuốt trúng 8 lọn lấp lánh trong một ván.',8],
 ['Quá cân hành lý','Ghi được 5.000 điểm trong một ván.',5000],
 ['Mượt xuyên lục địa','Đạt combo 50 lần vuốt.',50],
 ['Visa thường trú','Hoàn thành 3 chuyến bay.',3],
 ['Chưa kịp thắt dây','Vuốt 8 lần trong 3 giây đầu.',8],
 ['Bắc cầu qua trán','Trong 2 giây, vuốt một bên, đỉnh đầu, rồi bên còn lại.',3],
 ['Hút sao như máy sấy','Vuốt trúng bên có sao 10 lần liền trong một combo.',10],
 ['Gió Sydney cũng thua','Vuốt trúng sao ở cả 5 nhịp gió trong 10 giây cuối.',5],
 ['Suýt lỡ chuyến','Trong giây cuối, vuốt trúng sao khi combo đạt ít nhất 10.',10],
 ['Cân từng sợi','Kết ván với số lượt vuốt hai bên bằng nhau, mỗi bên ít nhất 12 lượt.',12],
 ['Đỉnh của chóp','Vuốt đỉnh đầu 7 lần liên tiếp trong một combo.',7],
 ['Salon ba miền','Trong một ván, vuốt ít nhất 10 lần ở mỗi vùng tóc trái, phải và đỉnh đầu.',10],
 ['Nhanh hơn gió Sydney','Vuốt trúng sao trong 0,5 giây đầu của 3 nhịp gió khác nhau trong một ván.',3],
 ['Vé khứ hồi','Trong một combo, vuốt liền 5 lượt theo mẫu trái → đỉnh → phải → đỉnh → trái. Có thể bắt đầu từ bên phải.',5],
 ['Bay không quá cảnh','Giữ một combo ít nhất 20 giây, tính từ lượt vuốt đầu đến lượt vuốt cuối của chuỗi.',20,'giây']
]
const roundTrips=[[1,0,2,0,1],[2,0,1,0,2]]
export const freshRun=()=>({
  left:0,right:0,crown:0,alternating:0,side:0,hot:0,hotChain:0,wind:0,strokes:0,
  crownChain:0,quickWind:0,path:[],trip:[],comboStart:0,progress:Array(medals.length).fill(0)
})
export function windHits(run){
 let n=0
 for(let i=0;i<5;i++)if(run.wind&(1<<i))n++
 return n
}
export function recordHit(run,ms,region,s,step,score){
 const p=run.progress
 run.strokes++
 if(region===0)run.crown++
 else if(region===1)run.left++
 else run.right++
 run.crownChain=region===0?(step.chain===1?1:run.crownChain+1):0
 p[14]=Math.max(p[14],run.crownChain)
 p[15]=Math.min(run.left,run.right,run.crown)
 if(step.chain===1){
   run.comboStart=ms
   run.trip.length=0
 }
 // Keep the longest suffix that can still complete a trip from either side.
 const trip=run.trip
 trip.push(region)
 while(!roundTrips.some(route=>trip.every((r,i)=>r===route[i])))trip.shift()
 p[17]=Math.max(p[17],trip.length)
 p[18]=Math.max(p[18],Math.floor((ms-run.comboStart)/1000))
 run.alternating=run.side===-s?run.alternating+1:0
 run.side=s
 if(step.double){
   run.hot++
   run.hotChain=step.chain===1?1:run.hotChain+1
   const phase=windPhase(ms)
   if(phase>=0){
     const bit=1<<phase
     run.wind|=bit
     if((ms-WIND_AT)%GUST<500 && !(run.quickWind&bit)){
       run.quickWind|=bit
       p[16]++
     }
   }
   if(ms>=DURATION-1000)p[12]=Math.max(p[12],step.chain)
 }else run.hotChain=0
 p[0]=1;p[1]=run.crown;p[2]=Math.max(p[2],run.alternating)
 p[3]=p[6]=Math.max(p[3],step.chain)
 p[4]=run.hot;p[5]=score
 if(ms<3000)p[8]++
 // Run-length collapse lets a drag crossing the same region count as one leg.
 const path=run.path
 while(path.length&&ms-path[0].ms>2000)path.shift()
 if(path.length&&path[path.length-1].r===region)path.pop()
 path.push({r:region,ms})
 if(path.length>3)path.shift()
 const [a,b,c]=path
 if(region!==0)p[9]=Math.max(p[9],1)
 if(b&&b.r===0&&a.r)p[9]=Math.max(p[9],c&&c.r&&c.r!==a.r?3:2)
 p[10]=Math.max(p[10],run.hotChain)
 p[11]=windHits(run)
}
export function finalize(run,plays){
 run.progress[7]=plays
 if(run.left===run.right)run.progress[13]=run.left
}
export function newlyEarned(run,awards){
 return medals.flatMap((m,i)=>run.progress[i]>=m[2]&&!awards.includes(i)?[i]:[])
}
