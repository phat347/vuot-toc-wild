import {validName,starAt,comboLimit,hit,windPhase,WIND_AT,GUST,DURATION} from './lib/score.mjs'
import {medals,freshRun,recordHit,finalize,newlyEarned,windHits} from './lib/medals.mjs'
import {Wild,cpu,gpu} from './model.mjs'
const $=id=>document.getElementById(id),show=(el,on)=>$(el).toggleAttribute('hidden',!on)
const {min,max,sin,cos,abs,exp,hypot,random,floor,round}=Math
let scene=$("scene"),canvas=$("actor"),modal=$("modal"),card=$("card")
let model,hardware,software,ctx,renderer,unit,centerX,centerY,ratio
let quiet=matchMedia('(prefers-reduced-motion:reduce)').matches
const clamp=(v,a,b)=>min(b,max(v,a))
let mode='menu',elapsed=0,lastTick=0,remaining=30,score=0,streak=0,peak=0,lastHit=-2000,bonusSide=0,run=freshRun(),phase=-1
let pointer=null,prev=null,dist=0,velocity=[0,0],lift=[0,0],tilt=0,pitch=0,angle=0,smile=0
let timerSay,toastTimer,ready=false,dirty=true,resizeTimer,pointerTime=0,lastRender=-1,forceHigh=false
let stats={names:[],awards:[],plays:0,player:''},storage=true
try{
 const s=JSON.parse(localStorage.getItem('WildTrip1'))
 if(s&&Array.isArray(s.names)&&Array.isArray(s.awards))stats=s
}catch{storage=false}
function save(){
 try{localStorage.setItem('WildTrip1',JSON.stringify(stats))}catch{storage=false}
}
const fmt=n=>n.toLocaleString('vi-VN')
let unlocked=[],toastQ=[]
stats.best=medals.map(([, ,goal],i)=>stats.awards.includes(i)?goal:Math.min(goal,Number(stats.best?.[i])||0))
stats.plays=stats.plays||0
stats.best[7]=Math.min(3,stats.plays)
function checkAwards(){
 for(const id of newlyEarned(run,stats.awards))earn(id)
}
function keepBest(){
 stats.best=medals.map((m,i)=>Math.min(m[2],Math.max(stats.best[i],run.progress[i])))
 save()
}
const ico=(name,cls='')=>'<svg class="'+cls+'" aria-hidden="true"><use href="#'+name+'"/></svg>'
function earn(id){
 if(stats.awards.includes(id))return
 stats.awards.push(id);unlocked.push(id);toastQ.push(id);save()
 if($('toast').hidden&&mode==='play')notify()
}
function notify(){
 clearTimeout(toastTimer)
 if(!toastQ.length||mode!=='play'){show('toast',false);return}
 let i=toastQ.shift()
 $('toast').innerHTML=ico('medal')+'<div><small>THÀNH TỰU MỚI</small>'+medals[i][0]+'</div>'
 show('toast',true);toastTimer=setTimeout(notify,1900)
}
const phrases=['Ơ, tóc thật mà!','Mượt hơn cả Wi-Fi sân bay!','Chừa tóc cho tui về Úc!','Gió Sydney cũng thua!','Alo, đặt lịch gội đầu hả?','Tóc này xách tay được nha!','Ủa, bay chưa vậy?','Vuốt nữa là trễ chuyến đó!']
function say(txt,duration=1500){
 clearTimeout(timerSay);$('say').textContent=txt;show('say',true)
 timerSay=setTimeout(()=>show('say',false),duration)
}
let menuHits=0
const chains=[new Float32Array(6),new Float32Array(6)],speed=[new Float32Array(6),new Float32Array(6)]
function sparkle(x,y,scoreText){
 if(quiet&&!scoreText)return
 let n=scoreText?1:3
 for(let i=0;i<n;i++){
  let p=document.createElement('div');p.className='particle'
  let dx=random()*85-42,dy=-30-random()*78
  if(scoreText){p.textContent=scoreText;p.classList.add('score');dy=-105;dx=-20}
  else{p.innerHTML=ico('star');p.style.color=['#ffdc10','#fff','#fff683'][i];p.style.fontSize=(9+random()*14)+'px'}
  p.style.left=clamp(x-10,2,innerWidth-60)+'px';p.style.top=(y-15)+'px'
  p.style.setProperty('--x',dx+'px');p.style.setProperty('--y',dy+'px');p.style.setProperty('--r',(scoreText?-9:random()*144)+'deg')
  $('sparkles').append(p);setTimeout(()=>p.remove(),840)
 }
}
function dimensions(){
 let w=innerWidth,h=innerHeight,small=w/h<=1.1,home=mode==='menu'
 let scale=home?(small?min(h*.163,w*.284):min(w*.13,h*.204)):min(w*.268,h*.193)
 let top=home?(small?h*.252:h*.063):max(h*.118,73)
 centerX=home&&!small?w*.726:w/2
 centerY=top+scale*1.83
 if(!small&&home&&w/h>1.71){centerX=w*.70;scale=min(h*.22,w*.134);centerY=h*.039+scale*1.83}
 if(!small&&home&&w/h<1.5){scale=w*.132;centerY=h*.993-scale*2.63}
 if(small&&home){centerY=max(h*.302+scale*1.81,h-scale*3.08)}
 if(!home){centerY=h*.99-scale*2.85;if(centerY-1.75*scale<top)centerY=top+1.75*scale}
 unit=scale
 let W=scale*4.83,H=scale*5.36
 Object.assign(canvas.style,{width:W+'px',height:H+'px',left:centerX-W*.5+'px',top:centerY-scale*2+'px'})
 $('cursor').style.left=(centerX+unit*1.29)+'px'
 $('cursor').style.top=(centerY+unit*.31)+'px'
 $('say').style.left=home?centerX+'px':'50%'
 $('say').style.top=home?(small?'23%':'5%'):'auto'
 $('say').style.bottom=home?'auto':'12%'
 if(home&&!small)$('say').style.left=Math.min(centerX,w-204)+'px'
 dirty=true
}
function draw(now,high){
 let scale=hardware?min(unit*min(2,devicePixelRatio),359):(high?min(279,unit*1.33):min(162,unit*1.15))
 let w=round(scale*4.83),h=round(scale*5.36)
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 const idle=quiet||!hardware?0:1
 model.pose(angle+.026*idle*sin(now/1264),pitch+.009*idle*cos(now/1241),tilt+.011*idle*sin(now/945),chains[0],chains[1],smile,.016*idle*sin(now/849),idle*.25*sin(now/788))
 if(hardware)hardware(w,h,scale,scale*2)
 else software(w,h,scale,scale*2,ctx)
 dirty=false;lastRender=now
}
function spring(i,power){
 velocity[i]+=power
 velocity[i]=clamp(velocity[i],-4,11)
 lift[i]=min(1,lift[i]+power*.042)
}
function pet(s,x,y,crown=false){
 if(mode!=='play'&&mode!=='menu')return
 let index=s>0?1:0
 spring(index,6.9);spring(1-index,1.35)
 tilt=s*-.053;angle=s*.105;pitch=.021;smile=.85
 pointerTime=performance.now();dirty=true;sparkle(x,y)
 show('cursor',false)
 if(mode==='menu'){
   if(menuHits++%3===0)say(phrases[(menuHits-1)/3%phrases.length|0])
   return
 }
 const ms=floor(elapsed*1000),region=crown?0:s<0?1:2
 const step=hit(ms,region,lastHit,streak)
 if(!step)return
 events.push(ms*3+region)
 streak=step.chain;lastHit=ms;peak=max(peak,streak)
 score+=step.value
 const was=run.wind
 recordHit(run,ms,region,s,step,score)
 if(run.wind!==was)paintWind(ms)
 sparkle(x,y,'+'+step.value)
 $('score').textContent=fmt(score)
 $('combo').textContent='×'+streak+' Combo';show('combo',streak>=2)
 show('guide',false)
 checkAwards()
 if(ms<WIND_AT-1250&&run.strokes%12===6)say(phrases[(floor(run.strokes/12)+1)%phrases.length],1250)
}
function part(x,y){
 let X=(x-centerX)/unit,Y=(centerY-y)/unit
 X-=angle*.36-tilt*Y
 let a=abs(X),crown=Y>1.21-.50*min(1,a)**2&&Y<1.90-.45*a*a&&a<1.31
 let lower=Y<.99&&Y>-2.20&&a>clamp(1.02+.29*Y,.62,1.04)&&a<1.57+.11*(-Y)+.22*abs(lift[X>0?1:0])
 return crown||lower?{side:X<0?-1:1,crown}:null
}
scene.onpointerdown=e=>{
 if(e.button!==0||pointer!==null||modal.open)return
 pointer=e.pointerId;scene.setPointerCapture(pointer)
 prev={x:e.clientX,y:e.clientY};dist=0
 if(!ready)return
 let p=part(prev.x,prev.y)
 if(p)pet(p.side,prev.x,prev.y,p.crown)
 else if(mode==='menu'&&abs(prev.x-centerX)<unit&&abs(prev.y-centerY)<unit){smile=1;dirty=true;pointerTime=performance.now();say('Vuốt tóc, đừng chọc má!')}
}
scene.onpointermove=e=>{
 let x=e.clientX,y=e.clientY,p=part(x,y)
 scene.style.cursor=p?pointer===null?'grab':'grabbing':'default'
 if(pointer!==e.pointerId||!prev)return
 let d=hypot(x-prev.x,y-prev.y)
 if(p){
   dist+=min(d,unit*.83)
   if(dist>unit*.47){pet(p.side,x,y,p.crown);dist=0}
   else if(d>6){pointerTime=performance.now();spring(p.side>0?1:0,.49);dirty=true}
 }else dist=0
 prev={x,y}
}
function release(){prev=null;pointer=null;dist=0}
scene.onpointercancel=scene.onpointerup=scene.onlostpointercapture=release
scene.oncontextmenu=e=>e.preventDefault()
function paintWind(ms){
 phase=windPhase(ms)
 if(phase<0){show('wind',false);return}
 show('guide',false);show('wind',true)
 $('windCount').textContent=windHits(run)+'/5'
 for(const [i,slot] of Array.from($('steps').children).entries()){
  slot.className=run.wind&(1<<i)?'filled':i===phase?'current':i<phase?'missed':''
 }
}
function updateHUD(){
 const t=Math.ceil(remaining),ms=floor(elapsed*1000),star=starAt(ms)
 const next=star===1?-1:star===2?1:0
 if(next!==bonusSide){
  bonusSide=next
  if(next&&run.strokes<4&&ms<WIND_AT){$('guide').innerHTML='Vuốt bên <strong>lấp lánh</strong> để được gấp đôi điểm!';show('guide',true)}
 }
 if(phase!==windPhase(ms))paintWind(ms)
 const b=$('bonus')
 show('bonus',!!bonusSide)
 if(bonusSide){
  const until=phase>=0?WIND_AT+(phase+1)*GUST:min(WIND_AT,4000+3400*(1+floor((ms-4000)/3400)))
  const span=phase>=0?GUST:ms>=17600?2400:3400
  $('starTimer').style.strokeDashoffset=String(100-100*(until-ms)/span)
  b.style.left=(centerX+bonusSide*unit*(1.25+.165*lift[bonusSide>0?1:0]))+'px'
  b.style.top=(centerY+unit*(.42+.45*sin(elapsed*2.16)))+'px'
 }
 $('time').textContent=t+'s'
 $('meter').firstChild.style.width=(remaining/30*100)+'%'
 $('meter').firstChild.style.background=t<=5?'#ff5434':t<=12?'#ffb51a':'#18c39e'
 if(ms-lastHit>comboLimit(ms)){streak=0;show('combo',false)}
}
function frame(now){
 let dt=min(.048,max(0,(now-lastTick)/1000)),tick=max(0,now-lastTick)/1000;lastTick=now
 if(mode==='play'){
  elapsed+=tick;remaining=max(0,30-elapsed)
  updateHUD()
  if(remaining===0)finish()
 }
 if(!document.hidden&&ready){
  let active=now-pointerTime<1400
  if(active||dirty||hardware&&!quiet){
   for(let i=0;i<2;i++){
    velocity[i]-=lift[i]*dt*113;velocity[i]*=exp(-8*dt);lift[i]=clamp(lift[i]+velocity[i]*dt,-.14,1.05)
   }
   // Damped chains transfer each stroke towards the ends, with the roots attached.
   for(let i=0;i<2;i++){
    let y=chains[i],vel=speed[i]
    y[0]=lift[i]*.65
    for(let iter=0;iter<5;iter++)for(let j=1;j<6;j++){
     const target=.42*y[j-1]+.58*lift[i]
     vel[j]+=((target-y[j])*(465-j*42)-vel[j]*21)*dt*.2
     y[j]=clamp(y[j]+vel[j]*dt*.2,-.18,1.04)
    }
    if(!active){vel.fill(0);y.fill(0)}
   }
   tilt*=exp(-5*dt);pitch*=exp(-7*dt);angle*=exp(-4*dt);smile*=exp(-12*dt)
   if(!active){lift[0]=lift[1]=velocity[0]=velocity[1]=angle=tilt=pitch=smile=0}
   if(dirty||now-lastRender>(hardware?15:50))draw(now,!active)
   if(active)forceHigh=true
  }else if(forceHigh){draw(now,true);forceHigh=false}
 }
 requestAnimationFrame(frame)
}
function cleanup(){
 stopRefresh()
 show('wind',false);phase=-1
 release();show('say',false);show('toast',false);show('combo',false);show('bonus',false);show('cursor',false)
 clearTimeout(timerSay);clearTimeout(toastTimer);toastQ=[]
 $('sparkles').replaceChildren()
 if(modal.open)modal.close()
}
function start(){
 if(!ready){modal.close();return}
 cleanup();beginOnline();mode='play';score=streak=peak=bonusSide=elapsed=0;remaining=30;lastHit=-2000;unlocked=[];run=freshRun()
 $('score').textContent='0'
 $('guide').innerHTML='Vuốt dọc <strong>hai bên tóc</strong> để ghi điểm!'
 show('guide',true);show('menu',false);show('game',true)
 dimensions();lastTick=performance.now();updateHUD();show('cursor',true)
}
function home(){
 cleanup();mode='menu';show('game',false);show('menu',true);show('cursor',true)
 dimensions();lastTick=performance.now()
}
function panel(html){
 card.innerHTML=html
 if(!modal.open)modal.showModal()
 card.scrollTop=0
}
function close(){
 if(mode==='paused'){mode='play';lastTick=performance.now();modal.close();notify();return}
 if(mode==='end'){home();return}
 modal.close()
}
$('close').onclick=close
modal.oncancel=e=>{e.preventDefault();close()}
modal.onclick=e=>{if(e.target===modal)close()}
function pause(){
 if(mode!=='play')return
 mode='paused';release();clearTimeout(toastTimer);show('say',false);show('toast',false)
 panel(ico('playicon','badge')+'<h2>Khoan cất cánh!</h2><p>Còn '+Math.ceil(remaining)+' giây để chải chuốt cho Wild.</p><p class="small">Tóc trái '+run.left+' · Tóc phải '+run.right+' · Đỉnh đầu '+run.crown+'</p><button class="play" id="resume">Chơi tiếp</button><br><button id="leave" class="link">Bỏ lượt và về trang đầu</button>')
 $('resume').onclick=close;$('leave').onclick=home
}
const connected=!window.WILD_DATA&&(location.protocol==='https:'||location.protocol==='http:')
let ticketReady=null, events=[], refreshHandle=null, lastWrite=null
async function scoresApi(data=null){
 const abort=new AbortController(), timeout=setTimeout(()=>abort.abort(),7000)
 try{
  const opts=data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{}
  const res=await fetch('/api/scores',{cache:'no-store',signal:abort.signal,...opts})
  if(!res.ok)throw Error(String(res.status))
  return await res.json()
 }finally{clearTimeout(timeout)}
}
function beginOnline(){
 events=[];lastWrite=null
 ticketReady=connected?scoresApi({action:'start'}).then(r=>r.ticket||null).catch(()=>null):Promise.resolve(null)
}
function stopRefresh(){clearInterval(refreshHandle);refreshHandle=null}
modal.addEventListener('close',stopRefresh)
function renderRows(list,mine,online){
 let elems=[],found=false
 for(const [i,v] of list.entries()){
   const row=document.createElement('div')
   const own=mine&&!found&&(online?v.name===mine.name&&v.score===mine.score:v.id===mine.id)
   if(own)found=true
   row.className='row rank'+(own?' mine':i===0?' gold':'')
   row.innerHTML='<span>'+(i+1)+'</span><b></b><em>'+fmt(+v.score)+'</em>'
   row.querySelector('b').textContent=v.name;elems.push(row)
 }
 if(!list.length){
  const msg=document.createElement('p')
  msg.textContent=online?'Chưa có điểm chung. Ai sẽ là người đầu tiên?':'Chưa có điểm trên thiết bị này.'
  elems.push(msg)
 }
 $('ranks').replaceChildren(...elems)
 if(mine)$('saved').textContent=online?'Đã lưu '+fmt(mine.score)+' điểm'+(found?' trên bảng chung!':'. Bạn chưa vào top 10.'):'Đã lưu '+fmt(mine.score)+' điểm trên máy này.'
}
function board(mine=null,online=connected,rows=null){
 stopRefresh()
 panel('<h2>Bảng điểm</h2><div class="tabs"><button id="world" aria-pressed="'+online+'">Bạn bè</button><button id="local" aria-pressed="'+!online+'">Máy này</button></div><div id="saved" role="status"></div><div id="ranks"></div><div class="small" id="sync"></div>'+(mode==='end'?'<button class="play" id="again">Chơi lại</button><br><button class="link" id="back">Về trang đầu</button>':'<button class="play" id="back">Đóng</button>'))
 $('world').disabled=!connected
 $('world').onclick=()=>board(lastWrite?.shared?lastWrite:null,true)
 $('local').onclick=()=>board(lastWrite,false)
 if($('again'))$('again').onclick=start
 $('back').onclick=close
 const region=$('ranks'), sync=$('sync')
 if(!online){
  renderRows(stats.names,mine,false)
  sync.textContent=storage?'Top 10 trên trình duyệt này, bao gồm các ván cũ.':'Điểm chỉ được giữ trong lần mở này.'
  return
 }
 let busy=false
 const current=()=>modal.open&&region===$('ranks')
 const showRows=list=>{
   renderRows(list,mine,true)
   sync.textContent='Top 10 lượt chơi công khai · Tự cập nhật mỗi 5 giây'
 }
 async function reload(){
   if(busy||document.hidden||!current())return
   busy=true
   try{
     const result=await scoresApi()
     if(current())showRows(result.rows)
   }catch{
     if(current()){sync.textContent='Chưa kết nối được bảng chung. Đang thử lại…';if(!region.children.length)region.textContent=''}
   }finally{busy=false}
 }
 if(rows)showRows(rows)
 else{region.textContent='Đang tải bảng chung…';reload()}
 refreshHandle=setInterval(reload,5000)
}
function attachForm(){
 const form=$('entry'),field=$('name'),submit=$('share'),hint=$('note')
 field.value=stats.player||''
 const localOnly=()=>{submit.textContent='Lưu vào máy này';hint.textContent='Ván này chơi offline. Điểm chỉ được lưu trên máy này.';$('localSave').hidden=true}
 let offline=!connected
 ticketReady.then(id=>{if(!id&&form.isConnected){offline=true;localOnly()}})
 function record(name,shared,rows){
   let id=Date.now().toString(36)
   stats.player=name;lastWrite={name,score,id,shared};stats.names.push(lastWrite)
   stats.names.sort((a,b)=>b.score-a.score);stats.names=stats.names.slice(0,10);save();board(lastWrite,shared,rows)
 }
 form.onsubmit=async e=>{
   e.preventDefault()
   const name=validName(field.value)
   if(!name){hint.textContent='Nhập biệt danh từ 1 đến 18 ký tự, không dùng dấu < hoặc >.';field.focus();return}
   if(offline||e.submitter?.id==='localSave'){record(name,false);return}
   submit.disabled=field.disabled=$('localSave').disabled=true
   hint.textContent='Đang gửi điểm…'
   const ticket=await ticketReady
   if(!form.isConnected||!modal.open)return
   try{
     if(!ticket){localOnly();offline=true;return}
     const result=await scoresApi({action:'finish',ticket,name,events})
     if(form.isConnected&&modal.open)record(name,true,result.rows)
   }catch(err){
     hint.textContent=err.message==='409'?'Ván này chưa được xác nhận. Thử lại hoặc lưu trên máy.':'Chưa xác nhận được điểm. Thử gửi lại hoặc lưu trên máy.'
   }finally{submit.disabled=field.disabled=$('localSave').disabled=false}
 }
}
function achievements(){
 const n=stats.awards.length
 function row(i){
   const [name,desc,goal,unit]=medals[i],won=stats.awards.includes(i)
   const best=won?goal:stats.best[i]
   const progress=won?'Đã mở':fmt(best)+' / '+fmt(goal)+(unit?' '+unit:'')
   return '<div class="row quest '+(won?'won':'locked')+'">'+ico('medal')+'<div><b>'+name+'</b><span>'+desc+'</span><div class="progress"><i><u style="width:'+best/goal*100+'%"></u></i><small>'+progress+'</small></div></div></div>'
 }
 const section=(from,to)=>medals.slice(from,to).map((_,i)=>row(from+i)).join('')
 const challenges=()=>section(17,medals.length)+section(14,17)+section(8,14)
 panel('<h2>Thành tựu · '+n+'/'+medals.length+'</h2><div class="tabs"><button id="newSet" aria-pressed="true">Thử thách mới</button><button id="baseSet" aria-pressed="false">Bộ gốc</button></div><div id="quests">'+challenges()+'</div><p class="small">Kỷ lục trên máy này. Hoàn thành ván để lưu tiến độ.</p><button class="play" id="ok">Đã rõ</button>')
 const swap=fresh=>{
   $('newSet').setAttribute('aria-pressed',String(fresh));$('baseSet').setAttribute('aria-pressed',String(!fresh))
   $('quests').innerHTML=fresh?challenges():section(0,8)
   card.scrollTop=0
 }
 $('newSet').onclick=()=>swap(true)
 $('baseSet').onclick=()=>swap(false)
 $('ok').onclick=close
}
function how(){
 panel('<h2>Tiễn Wild về Úc!</h2><p>Bạn có <b>30 giây</b> để chải tóc cho Wild trước giờ bay.</p><div class="row">'+ico('finger')+'<div><b>Vuốt tóc để giữ combo</b><span>Chạm hoặc kéo trên tóc. Dùng A và D cho hai bên, W cho đỉnh đầu. Vuốt cách nhau tối đa 1,55 giây.</span></div></div><div class="row">'+ico('star')+'<div><b>Vuốt bên có sao để nhân đôi</b><span>Vòng vàng đếm ngược đến lúc sao đổi bên. Bạn vẫn ghi điểm khi vuốt bên kia.</span></div></div><div class="row">'+ico('windIcon')+'<div><b>Gió Sydney · 10 giây cuối</b><span>Sao đổi bên mỗi 2 giây. Vuốt trúng ít nhất một lần mỗi nhịp để lấy đủ 5 sao. Giữ combo bằng cách vuốt cách nhau tối đa 1,15 giây.</span></div></div><p class="small">Nhấn Esc để tạm dừng. Chọn “Lưu điểm công khai” khi kết thúc để đua điểm với bạn bè.</p><button id="go" class="play">Chơi ngay</button>')
 $('go').onclick=start
}
function finish(){
 cleanup();mode='end';stats.plays++
 finalize(run,stats.plays);checkAwards();keepBest()
 let title=score>=5000?'Huyền thoại tóc mây!':score>=2000?'Mượt tới tận Úc!':score>0?'Sẵn sàng cất cánh!':'Wild ngủ quên rồi!'
 panel(ico('cup','badge')+'<h2>'+title+'</h2><div class="value">'+fmt(score)+' điểm</div><p>'+run.strokes+' lượt vuốt · Combo cao nhất ×'+peak+'</p><p class="small">Trái '+run.left+' · Phải '+run.right+' · Gió Sydney '+windHits(run)+'/5</p>'+(unlocked.length?'<p class="small">Mở khóa  '+unlocked.map(i=>medals[i][0]).join(' · ')+'</p>':'')+'<hr><p>Wild ơi, chúc ông bay về Úc bình an!<br>Nhớ giữ tóc dài, lần sau tụi này vuốt tiếp nha!</p>'+(score?'<form id="entry"><input aria-label="Tên người chơi" id="name" maxlength="18" required autocomplete="off" placeholder="Biệt danh của bạn"><p class="small" id="note" role="status">Mọi người có link sẽ thấy biệt danh và điểm bạn gửi.</p><button class="play" id="share">Lưu điểm công khai</button><button class="link" id="localSave" type="submit">Chỉ lưu trên máy này</button></form>':'')+'<div class="flex"><button class="panel" id="again">Chơi lại</button><button class="panel" id="back">Trang đầu</button></div>')
 if($('entry'))attachForm()
 $('again').onclick=start;$('back').onclick=home
}
$('play').onclick=start;$('pause').onclick=pause;$('board').onclick=()=>board();$('badges').onclick=achievements;$('how').onclick=how
show('full',document.fullscreenEnabled)
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{show('full',false)}}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();lastTick=performance.now()})
window.addEventListener('blur',()=>{release();pause()})
window.addEventListener('keydown',e=>{
 if(e.repeat||modal.open||e.ctrlKey||e.metaKey||e.altKey)return
 if(e.key==='Escape'&&mode==='play'){e.preventDefault();pause();return}
 if(mode==='play'&&e.code==='KeyW')pet(-1,centerX,centerY-unit*1.43,true)
 if(mode==='play'&&(e.code==='KeyA'||e.code==='KeyD')){
  let side=e.code==='KeyA'?-1:1;pet(side,centerX+side*unit*1.27,centerY+.28*unit)
 }
})
window.addEventListener('resize',dimensions)
async function boot(){
 dimensions()
 const photo=new Image()
 photo.src=window.WILD_PHOTO||'wild-photo.webp'
 const [raw]=await Promise.all([window.WILD_DATA?Uint8Array.from(atob(window.WILD_DATA),c=>c.charCodeAt(0)).buffer:fetch('bust.bin').then(r=>{if(!r.ok)throw Error('mesh');return r.arrayBuffer()}),photo.decode()])
 model=new Wild(raw,photo)
 try{hardware=gpu(canvas,model)}catch{hardware=null}
 if(hardware)canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();hardware=null;let backup=canvas.cloneNode();canvas.replaceWith(backup);canvas=backup;ctx=canvas.getContext('2d');software=cpu(model);dirty=true})
 if(!hardware){
  let fresh=canvas.cloneNode();canvas.replaceWith(fresh);canvas=fresh;ctx=canvas.getContext('2d')
  software=cpu(model)
 }
 draw(performance.now(),true)
 ready=true;$('play').disabled=false;requestAnimationFrame(frame)
}
$('failure').onclick=()=>location.reload()
boot().catch(e=>{console.error(e);show('failure',true)})
