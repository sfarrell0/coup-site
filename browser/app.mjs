import config from './config.mjs'
import {Game} from './game.mjs'
import {policy} from './policy.mjs'
import {card} from './cards.mjs'

const el=id=>document.getElementById(id)
const title=s=>s[0].toUpperCase()+s.slice(1)
let opponent=1
const identity=i=>i===1?opponent:i
const name=i=>i===0&&!watch?'You':['Dax','Carlos','Holmes','Nixon'][identity(i)]
const photos=[null,'carlos.jpg','holmes.jpg','nixon.jpg']
el('stack').innerHTML=card('hidden')
el('board').addEventListener('click',e=>{
 const role=e.target.closest('[data-role]')?.dataset.role
 if(!role)return
 el('roleBody').innerHTML=card(role)+'<h2>'+title(role)+'</h2><p>'+descriptions[config.roles.indexOf(role)]+'</p>'
 modal('roleInfo')
})
const labels={aid:'Foreign aid',tax:'Tax',exchange:'Exchange',steal:'Steal',assassinate:'Assassinate',
  lose:'Reveal',keep:'Keep',prove:'Proved',block:'Block as'}
const hints={income:'+1 coin',aid:'+2 coins',tax:'Duke · +3',exchange:'Ambassador · draw 2',steal:'Captain · up to 2',assassinate:'Assassin · −3',coup:'−7 coins'}
function label(action){
 const [move,target]=action.split(':')
 return (labels[move]||title(move))+(target?' '+(/^\d+$/.test(target)?'→ '+name(+target):title(target)):'')
}

const descriptions=['Take 3 coins or block foreign aid.','Pay 3 to remove one influence. Contessa can block.','Steal up to 2 coins or block stealing. Captain and Ambassador can block.','Draw 2 and keep your original hand size. Also blocks stealing.','Block assassination.']
el('guide').innerHTML=config.roles.map((r,i)=>`<div class="guide">${card(r)}<div><strong>${title(r)}</strong><br>${descriptions[i]}</div></div>`).join('')

const cache=new Map()
let game,infer,n,watch,frames,index,mode='home',speed=1,timer,paused,target,request=0
const stats={games:0,wins:0,streak:0,best:0}
try{Object.assign(stats,JSON.parse(localStorage.getItem('coup-v1')))}catch{}
function showStats(){
 el('stats').innerHTML=[[stats.games,'Played'],[stats.games?Math.round(100*stats.wins/stats.games)+'%':'—','Win rate'],[stats.best,'Best streak']].map(([v,k])=>`<div><strong>${v}</strong>${k}</div>`).join('')
}
showStats()
document.querySelector('.fan').innerHTML=['captain','duke','assassin'].map(r=>card(r)).join('')
function stop(){clearTimeout(timer)}
function schedule(){
 stop()
 if(paused||document.querySelector('dialog[open]'))return
 if(mode==='live'&&game.view.seat)timer=setTimeout(()=>act(),900/speed)
 if(mode==='film')timer=setTimeout(()=>seek(index+1),2400/speed)
}
function modal(id){
 stop()
 el(id).showModal()
}
document.querySelectorAll('dialog').forEach(d=>d.onclose=schedule)
el('help').onclick=el('rules').onclick=()=>modal('guideModal')
el('close').onclick=()=>el('guideModal').close()
el('learn').onclick=()=>modal('training')
el('credits').onclick=()=>modal('photoCredits')
el('watch').onclick=()=>modal('modes')
el('back').onclick=()=>{
 if(mode==='live'&&!confirm('Leave this game? Your progress will be lost.'))return
 request++
 stop()
 mode='home'
 el('home').hidden=false
 el('table').hidden=true
 showStats()
}
document.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>start(+b.dataset.n,false))
document.querySelectorAll('[data-watch]').forEach(b=>b.onclick=()=>{
 el('modes').close()
 start(+b.dataset.watch,true)
})
async function start(players,spectate){
 const id=++request
 stop()
 mode='loading'
 n=players
 watch=spectate
 // Pick the opponent once per playable duel. Replay uses this same identity.
 opponent=n===2&&!watch?1+Math.floor(Math.random()*3):1
 frames=[]
 index=0
 target=null
 paused=false
 el('home').hidden=true
 el('table').hidden=false
 el('player').hidden=true
 el('recap').hidden=true
 el('postScore').hidden=true
 el('quickJoin').hidden=true
 currentScore=null
 el('historyBtn').disabled=true
 for(const k of ['others','mine','actions','analysis','event'])el(k).replaceChildren()
 el('prompt').textContent='Loading table…'
 try{
   if(!cache.has(players)){
     const res=await fetch(players+'.bin?v='+config[players].binarySha256)
     if(!res.ok)throw Error(res.status)
     cache.set(players,policy(players,await res.arrayBuffer()))
   }
   if(id!==request)return
   infer=cache.get(n)
   game=new Game(n)
   el('historyBtn').disabled=false
   if(watch){
     while(!finished())record()
     film(false)
   }else{
     mode='live'
     render()
   }
 }catch(err){
   console.error(err)
   mode='error'
   el('prompt').textContent='Couldn’t load the game.'
   button('Try again',()=>start(players,spectate))
 }
}
function sample(options){
 let p=Math.random()
 return Object.keys(options).find(a=>(p-=options[a])<0)??Object.keys(options).at(-1)
}
const finished=()=>!game.view||game.history.length>=300
function snapshot(){
 const {hands,coins,revealed,pool,view,history}=game
 return structuredClone({hands,coins,revealed,pool,deckSize:game.deck.length,seat:view?.seat,count:history.length})
}
function record(action){
 let prediction=null
 const state=snapshot()
 if(action===undefined){
   prediction=infer(game.view)
   action=sample(prediction.options)
 }
 const [move,arg]=action.split(':')
 const claim=move==='block'?arg:config.claims[move]
 const bluff=claim&&!state.hands[state.seat].includes(claim)
 game.step(action)
 const success=move==='challenge'?game.view.seat!==state.seat:null
 const challenged=move==='challenge'?frames.findLast(f=>f.claim):null
 frames.push({...state,action,prediction,bluff,claim,success,contested:challenged?.claim,claimant:challenged?.seat})
}
function act(action){
 const before=snapshot()
 target=null
 record(action)
 if(frames.at(-1).action==='challenge'){
   revealChallenge(before)
   return
 }
 finishAction(before)
}
function finishAction(before){
 // Finish the simulation after elimination. Replay retains every remaining decision.
 if(game.revealed[0].length===2)while(!finished())record()
 if(finished()){
   mode='end'
   stats.games++
   if(game.winner===0){stats.wins++;stats.streak++}else stats.streak=0
   stats.best=Math.max(stats.best,stats.streak)
   try{localStorage.setItem('coup-v1',JSON.stringify(stats))}catch{}
   currentScore={id:newId(),players:n,win:game.winner===0,status:'idle'}
   if(nickname)submitScore(currentScore)
 }
 render(before)
}
function film(startPaused){
 mode='film'
 paused=startPaused
 el('analysis').hidden=false
 seek(0)
}
function seek(i){
 const before=index===i-1?frames[index]:null
 index=Math.max(0,Math.min(frames.length,i))
 if(index===frames.length)paused=true
 render(before)
}
el('seek').oninput=e=>{paused=true;seek(+e.target.value)}
el('prev').onclick=()=>{paused=true;seek(index-1)}
el('next').onclick=()=>{paused=true;seek(index+1)}
el('pause').onclick=()=>{
 paused=!paused
 if(index===frames.length)seek(0)
 else render()
}
el('speed').onclick=()=>{
 speed=speed===1?2:speed===2?8:1
 el('speed').textContent=speed+'×'
 schedule()
}
el('insight').onclick=()=>{
 el('analysis').hidden=!el('analysis').hidden
 el('insight').setAttribute('aria-pressed',!el('analysis').hidden)
}
el('historyBtn').onclick=()=>{
 const count=mode==='film'&&frames[index]?frames[index].count:game.history.length
 el('history').innerHTML=game.history.slice(0,count).map(([s,a],i)=>`<p><span>${i+1} · ${name(s)}</span> ${label(a)}</p>`).reverse().join('')||'No moves yet.'
 modal('log')
}
function button(text,fn,hint='',move=''){
 const b=document.createElement('button')
 if(move)b.dataset.move=move
 b.innerHTML=text+(hint?'<em>'+hint+'</em>':'')
 b.onclick=fn
 b.disabled=fn===null
 el('actions').append(b)
}
function choices(){
 const {legal,prompt}=game.view
 if(target){
   el('prompt').textContent=title(target)+' · tap an opponent'
   button('Cancel',()=>{target=null;render()})
   return
 }
 const first=legal[0]
 el('prompt').textContent=prompt?.replace(/Bot (\d+)/g,(_,i)=>name(+i))||(first.startsWith('keep')?'Keep a card':first.startsWith('lose')?'Reveal a card':game.coins[0]>=10?'You must coup':'Your move')
 const groups=new Set()
 for(const a of legal){
   const [move,arg]=a.split(':')
   if(/^\d+$/.test(arg)&&n>2){
     if(groups.has(move))continue
     groups.add(move)
     button(label(move)+' ↗',()=>{target=move;render()},hints[move],move)
   }else button(label(a),()=>act(a),hints[move],move)
 }
 if(legal.includes('income')){
   for(const move of ['assassinate','coup']){
     if(!legal.some(a=>a.startsWith(move+':')))button(label(move),null,hints[move],move)
   }
 }
}
function inspect(frame){
 if(!frame.prediction)return '<p>Your decision</p>'
 const {options,beliefs}=frame.prediction
 const bar=(k,v)=>`<div class="bar"><span>${k}</span><meter max="1" value="${v}"></meter>${Math.round(100*v)}%</div>`
 const moves=Object.entries(options).sort((a,b)=>b[1]-a[1]).map(([a,p])=>bar((a===frame.action?'✓ ':'')+label(a),p)).join('')
 const rivals=beliefs.map((probs,j)=>{
   const i=(frame.seat+j+1)%n
   const hand=frame.hands[i]
   if(!hand.length)return ''
   const best=config.hands[probs.indexOf(Math.max(...probs))]
   return `<div><strong>${name(i)} · predicted hand</strong><p>${best.map(title).join(' + ')} · ${Math.round(100*Math.max(...probs))}%</p>`+
     config.roles.map(r=>bar(title(r),probs.reduce((sum,p,k)=>sum+(config.hands[k].includes(r)?p:0),0))).join('')+'</div>'
 }).join('')
 return '<div><strong>Move probabilities</strong>'+moves+'</div>'+rivals
}
function seat(state,i){
 const {hands,revealed,coins,pool}=state
 const selectable=target&&game.view.legal.includes(target+':'+i)
 const exchanging=state.seat===i&&pool.length
 const visible=mode!=='live'||!i
 const cards=exchanging&&visible?pool:visible?hands[i]:Array(2-revealed[i].length).fill('hidden')
 const avatar=i?`<div class="avatar"><img src="${photos[identity(i)]}" alt=""></div>`:watch?'<div class="avatar initials">D</div>':''
 const face=(r,dead=false)=>r==='hidden'||selectable?card(r,dead):
   `<button class="inspect" data-role="${r}" aria-label="About ${title(r)}${dead?' (lost)':''}">${card(r,dead)}</button>`
 const tag=selectable?'button':'div'
 return `<${tag} class="seat ${state.seat===i?'active':''} ${selectable?'selectable':''}" data-seat="${i}" data-identity="${identity(i)}">
 <div class="row">${avatar}<b>${name(i)}</b><span class="coin" aria-label="${coins[i]} coins">● ${coins[i]}</span></div>
 <div class="cards">${cards.map(r=>face(r)).join('')}${exchanging&&visible?'':revealed[i].map(r=>face(r,true)).join('')}</div></${tag}>`
}
function motion(before,state){
 if(!before||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const duration=Math.max(90,420/speed)
 const get=i=>document.querySelector('[data-seat="'+i+'"]')
 const delta=state.coins.map((v,i)=>v-before.coins[i])
 const center=node=>{
   const r=node.getBoundingClientRect()
   return [r.left+r.width/2,r.top+r.height/2]
 }
 const bank=center(el('bank'))
 for(let i=0;i<n;i++){
   const node=get(i)
   if(state.revealed[i].length>before.revealed[i].length)
     node.querySelector('.inspect:last-child .dead')?.animate([{transform:'rotateY(100deg) translateY(-14px)'},{transform:'none'}],duration)
   else if(state.pool.length!==before.pool.length||state.hands[i].join()!==before.hands[i].join())
     if(state.seat===i||before.seat===i||state.hands[i].join()!==before.hands[i].join())
       node.querySelector('.cards').animate([{opacity:.4,transform:'translateY(-12px)'},{opacity:1,transform:'none'}],duration)
   if(!delta[i]||(delta[i]<0&&delta.some(d=>d>0)))continue
   const other=delta.findIndex(d=>d<0)
   const point=center(node.querySelector('.coin'))
   const [x,y]=delta[i]<0?point:other<0?bank:center(get(other).querySelector('.coin'))
   const [u,v]=delta[i]<0?bank:point
   const dot=document.createElement('div')
   dot.className='flight'
   dot.textContent='● '+Math.abs(delta[i])
   document.body.append(dot)
   dot.animate([{transform:`translate(${x}px,${y}px)`},{transform:`translate(${u}px,${v}px)`}],duration).onfinish=()=>dot.remove()
 }
}
function render(before){
 const filmMode=mode==='film'
 const frame=filmMode?frames[index]:null
 const state=frame||snapshot()
 el('remaining').textContent=state.deckSize+' left'
 el('deck').setAttribute('aria-label',state.deckSize+' cards left in deck')
 const end=state.seat===undefined
 const last=frames[(filmMode?index:frames.length)-1]
 const privateKeep=last?.action.startsWith('keep')&&last.seat&&mode==='live'
 el('others').innerHTML=state.hands.map((_,i)=>i?seat(state,i):'').join('')
 el('mine').innerHTML=seat(state,0)
 document.querySelectorAll('.selectable').forEach(b=>b.onclick=()=>act(target+':'+b.dataset.seat))
 el('event').textContent=last?name(last.seat)+' · '+(privateKeep?'Exchanging cards':label(last.action)):'First turn · '+name(0)
 if(last?.action==='challenge'){
   el('event').textContent=name(last.seat)+' · '+(last.success?'Bluff caught':'Challenge lost')+' · '+title(last.contested)
   if(before&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
     el('event').animate([{transform:'rotateX(75deg)',opacity:.2},{transform:'none',opacity:1}],300/speed)
 }
 el('actions').replaceChildren()
 el('analysis').replaceChildren()
 el('player').hidden=!filmMode
 el('recap').hidden=!end
 el('quickJoin').hidden=watch||!end||filmMode||!!nickname
 el('postScore').hidden=watch||!end||filmMode||!nickname
 if(!watch&&end&&!filmMode)scoreButton()
 el('board').classList.toggle('compact',filmMode)
 if(filmMode){
   el('seek').max=frames.length
   el('seek').value=index
   el('prev').disabled=index===0
   el('next').disabled=end
   el('pause').textContent=end?'Restart':paused?'Play':'Pause'
   el('insight').setAttribute('aria-pressed',!el('analysis').hidden)
   el('insight').disabled=end
 }
 if(end){
   if(watch)el('recap').textContent=frames.filter(f=>f.bluff).length+' bluffs · '+frames.filter(f=>f.success).length+' caught'
   else report()
   el('prompt').textContent=game.winner===null?'Draw':!watch&&game.winner===0?'You win!':name(game.winner)+' wins'
   button(watch?'Watch again':'Play again',()=>start(n,watch))
   if(!filmMode)button('Replay game',()=>film(true))
 }else if(frame){
   el('prompt').textContent=(index+1)+'/'+frames.length+' · '+name(frame.seat)+' · '+label(frame.action)+(frame.bluff?' · Bluff':'')
   el('analysis').innerHTML=inspect(frame)
 }else if(state.seat){
   el('prompt').textContent=name(state.seat)+' is thinking…'
 }else choices()
 motion(before,state)
 schedule()
}




// Count one prediction per opposing decision, using only the information
// the opponent had before that decision. Claims and blocks both count.
function summarize(rows){
 let exact=0,reads=0,calls=0,won=0,attempts=0,passed=0,best=null
 for(const [i,f] of rows.entries()){
   if(f.seat===0){
     if(f.action==='challenge'){calls++;if(f.success)won++}
     if(!f.bluff)continue
     attempts++
     const estimates=[]
     for(let j=i+1;j<rows.length;j++){
       const response=rows[j]
       if(response.prediction?.options?.challenge===undefined)break
       if(response.action!=='pass')break
       const probs=response.prediction.beliefs[response.hands.length-response.seat-1]
       estimates.push(probs.reduce((s,p,k)=>s+(config.hands[k].includes(f.claim)?p:0),0))
     }
     if(estimates.length!==f.hands.filter(h=>h.length).length-1||!estimates.length)continue
     passed++
     const confidence=estimates.reduce((a,b)=>a+b)/estimates.length
     if(!best||confidence<best.confidence)best={confidence,role:f.claim,index:i}
   }else if(f.prediction&&f.hands[0].length){
     const p=f.prediction.beliefs[f.hands.length-f.seat-1]
     const guess=config.hands[p.indexOf(Math.max(...p))]
     if([...f.hands[0]].sort().join()===guess.join())exact++
     reads++
   }
 }
 return {exact,reads,calls,won,attempts,passed,best}
}
function report(){
 const {exact,reads,calls,won,attempts,passed,best}=summarize(frames)
 const entries=[
   ['Bluffs passed',passed+'/'+attempts],
   ['Challenges won',won+'/'+calls],
   ['Exact hand reads',reads?Math.round(100*exact/reads)+'%':'—'],
   ['Win streak',stats.streak]
 ]
 const highlight=best?'Boldest bluff · '+title(best.role)+' · '+Math.round(best.confidence*100)+'% average belief':''
 const box=el('recap')
 box.innerHTML='<div class="metrics">'+entries.map(([k,v])=>'<div><strong>'+v+'</strong>'+k+'</div>').join('')+'</div>'+
   (best?'<button id="highlight">'+highlight+' ↗</button>':'')+
   '<div class="reportLinks"><button id="details">Scoring</button>'+(reads?'<button id="graph">Confidence graph ↗</button>':'')+'<button id="share">Share result ↗</button></div>'+
   '<p id="scoring" hidden>A bluff passes if nobody challenges the false claim, even if the action is later blocked. The boldest one had the lowest average predicted chance you held the role. Opponents guessed your exact hand on '+exact+' of '+reads+' decisions.</p><span id="shared" role="status"></span>'
 if(best)el('highlight').onclick=()=>{film(true);seek(best.index+1)}
 if(reads)el('graph').onclick=()=>openGraph(best)
 el('details').onclick=()=>{el('scoring').hidden=!el('scoring').hidden}
 el('share').onclick=async()=>{
   const outcome=game.winner===0?'Victory':game.winner===null?'Draw':'Defeat'
   const text=['Coup · '+outcome+' · '+(n===2?'Duel vs '+name(1):'4 players'),...entries.map(([k,v])=>k+' '+v),highlight,'https://coup.samfarrell.dev'].filter(Boolean).join('\n')
   if(navigator.share){
     try{await navigator.share({text});return}catch(e){if(e.name==='AbortError')return}
   }
   try{await navigator.clipboard.writeText(text);el('shared').textContent='Result copied'}
   catch{el('shareText').value=text;modal('shareFallback');el('shareText').select()}
 }
}

let audio
el('buzzLabel').hidden=!navigator.vibrate
for(const key of ['sound','buzz']){
 const toggle=el(key)
 try{toggle.checked=localStorage.getItem('coup-'+key)==='on'}catch{}
 toggle.onchange=()=>{
   try{localStorage.setItem('coup-'+key,toggle.checked?'on':'off')}catch{}
   if(key==='buzz'&&toggle.checked)navigator.vibrate?.(40)
 }
}
document.addEventListener('click',()=>{
 if(el('sound').checked&&window.AudioContext){
   try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume().catch(()=>{})}catch{}
 }
},true)
function feedback(caught){
 if(el('buzz').checked)navigator.vibrate?.(caught?[45,40,60]:50)
 if(!audio||!el('sound').checked)return
 const t=audio.currentTime,osc=audio.createOscillator(),level=audio.createGain()
 osc.type='triangle'
 osc.frequency.setValueAtTime(caught?240:370,t)
 osc.frequency.exponentialRampToValueAtTime(caught?55:690,t+.16)
 level.gain.setValueAtTime(.12,t)
 level.gain.exponentialRampToValueAtTime(.001,t+.22)
 osc.connect(level).connect(audio.destination)
 osc.start(t);osc.stop(t+.23)
}
function revealChallenge(before){
 stop()
 const f=frames.at(-1),box=el('verdict')
 const delay=matchMedia('(prefers-reduced-motion: reduce)').matches?0:Math.max(140,540/speed)
 const role=title(f.contested)
 const intro=(f.seat===0?'You challenge ':name(f.seat)+' challenges ')+(f.claimant===0?'your':name(f.claimant)+'’s')+' '+role+' claim'
 box.innerHTML='<p>'+intro+'</p><div class="flip">'+card('hidden')+'</div><h2>Challenge</h2><strong id="proof">Checking the claim…</strong><div id="consequence"></div><small>Tap to continue</small>'
 box.className=''
 box.style.setProperty('--delay',delay+'ms')
 el('actions').replaceChildren()
 box.showModal()
 box.oncancel=e=>e.preventDefault()
 const show=()=>{
   box.className=f.success?'caught':'proven'
   const symbol=f.success?'M7 7L33 33M33 7L7 33':'M5 20L15 30L35 9'
   box.querySelector('.flip').innerHTML=card(f.contested)+
     `<svg class="verdictMark" viewBox="0 0 40 40" aria-hidden="true"><path d="${symbol}" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`
   box.querySelector('h2').textContent=f.success?'BLUFF CAUGHT':'CLAIM PROVEN'
   el('proof').textContent=name(f.claimant)+(f.success?' did not have ':' had ')+role+'.'
   el('consequence').textContent=(game.view.seat===0?'You lose':name(game.view.seat)+' loses')+' an influence.'
   box.onclick=()=>box.close()
   timer=setTimeout(()=>box.close(),2000)
   feedback(f.success)
 }
 box.onclose=()=>{
   stop()
   box.onclick=null
   finishAction(before)
 }
 if(delay)timer=setTimeout(show,delay)
 else show()
}

// Only a completed human game creates a score. Retry with the same id.
let nickname='',playerId='',currentScore=null,boardRequest=0
try{
 nickname=localStorage.getItem('coup-nick')||''
 playerId=localStorage.getItem('coup-player')||''
}catch{}
function newId(){
 if(crypto.randomUUID)return crypto.randomUUID()
 const bytes=crypto.getRandomValues(new Uint8Array(16))
 bytes[6]=64|(bytes[6]&15)
 bytes[8]=128|(bytes[8]&63)
 return Array.from(bytes,(b,i)=>([4,6,8,10].includes(i)?'-':'')+b.toString(16).padStart(2,'0')).join('')
}
function scoreButton(){
 if(!currentScore)return
 const b=el('postScore')
 b.disabled=currentScore.status==='pending'
 b.textContent=({pending:'Posting…',saved:'Score posted · View standings ↗',failed:'Score offline · Retry'})[currentScore.status]||'Join leaderboard ↗'
}
async function submitScore(score){
 if(!nickname||!score||['pending','saved'].includes(score.status))return
 score.status='pending'
 scoreButton()
 try{
   const {id,players,win}=score
   const response=await fetch('/api/scores',{method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({id,players,win,nick:nickname,player:playerId}),signal:AbortSignal.timeout(8000)})
   if(!response.ok||!(await response.json()).saved)throw Error()
   score.status='saved'
 }catch{score.status='failed'}
 if(score===currentScore)scoreButton()
}
function account(){
 el('nick').value=nickname
 el('joinBtn').textContent=nickname?'Update':currentScore?.status==='idle'?'Join & post':'Join'
 el('leave').hidden=!nickname
 el('privacy').textContent=nickname?'Automatic posting is on for this browser. Stopping leaves past scores visible.':
   'Joining posts '+(currentScore?.status==='idle'?'this result and ':'')+'future results publicly. Use letters, digits, _ or -.'
}
const filters={size:'2',period:'today',order:'wins'}
function selectFilter(key,value){
 filters[key]=value
 for(const b of el(key).querySelectorAll('button')){
   const active=b.value===value
   b.setAttribute('aria-pressed',active)
   if(key==='order')b.parentElement.setAttribute('aria-sort',active?'descending':'none')
 }
}
function profile(open){
 el('join').hidden=!open
 el('editNick').hidden=!nickname
 el('editNick').textContent=nickname+' · '+(open?'Cancel':'Edit nickname')
 el('editNick').setAttribute('aria-expanded',open)
}
el('editNick').onclick=()=>{account();profile(el('join').hidden)}
async function standings(background=false){
 const version=++boardRequest
 const params=new URLSearchParams({players:filters.size,period:filters.period,sort:filters.order})
 const status=el('rankStatus')
 if(!background){
   el('playerCount').textContent=''
   el('rankScroll').scrollTop=0
   el('scores').replaceChildren()
   status.textContent='Loading standings…'
 }
 try{
   const headers=playerId?{'X-Coup-Player':playerId}:{}
   const r=await fetch('/api/scores?'+params,{headers,cache:'no-store',signal:AbortSignal.timeout(8000)})
   if(!r.ok)throw Error()
   const {rows}=await r.json()
   if(version!==boardRequest)return
   const scroll=el('rankScroll').scrollTop
   el('scores').replaceChildren()
   const byRate=filters.order==='rate'
   el('playerCount').textContent=rows.length===50?'Top 50':rows.length+' '+(rows.length===1?'player':'players')
   status.textContent=rows.length?(byRate?'Minimum 5 games':''):byRate?'No one has played five games yet.':'No scores yet. Take the first spot!'
   for(const [i,row] of rows.entries()){
     const tr=el('scores').insertRow()
     const rank=tr.insertCell()
     rank.textContent=i+1
     if(i<3){
       tr.classList.add('podium')
       rank.innerHTML=`<span class="medal" aria-label="Rank ${i+1}">${i+1}</span>`
     }
     const player=tr.insertCell()
     player.textContent=row.nick
     const count=document.createElement('small')
     count.textContent=row.games+(row.games===1?' game':' games')
     if(row.mine){
       tr.classList.add('mine')
       const badge=document.createElement('b')
       badge.textContent='You'
       count.append(badge)
     }
     player.append(count)
     for(const [key,value] of [['wins',row.wins],['rate',Math.round(row.wins*100/row.games)+'%'],['best',row.best]]){
       const cell=tr.insertCell()
       cell.textContent=value
       if(key===filters.order)cell.className='metric'
     }
   }
   el('rankScroll').scrollTop=scroll
 }catch{
   if(version===boardRequest)status.textContent=background?'Refresh failed. Retrying…':'Standings unavailable. You can still play.'
 }
}
function openBoard(){
 if(currentScore)selectFilter('size',String(currentScore.players))
 account()
 profile(!nickname)
 modal('leaders')
 clearInterval(refreshTimer)
 refreshTimer=setInterval(()=>{
   if(el('leaders').open&&!document.hidden)standings(true)
 },15000)
 el('leaders').scrollTop=0
 standings()
}
let refreshTimer
el('leaders').addEventListener('close',()=>{clearInterval(refreshTimer);boardRequest++})
el('rankings').onclick=openBoard
el('postScore').onclick=()=>currentScore?.status==='failed'&&nickname?submitScore(currentScore):openBoard()
el('quickJoin').onsubmit=el('join').onsubmit=async e=>{
 e.preventDefault()
 const quick=e.currentTarget===el('quickJoin')
 nickname=el(quick?'quickNick':'nick').value.trim()
 playerId||=newId()
 try{
   localStorage.setItem('coup-player',playerId)
   localStorage.setItem('coup-nick',nickname)
 }catch{}
 account()
 profile(false)
 if(quick){
   el('quickJoin').hidden=true
   el('postScore').hidden=false
   el('quickJoin').reset()
 }
 const score=currentScore
 await submitScore(currentScore)
 if(quick){
   if(score===currentScore&&mode==='end'&&score.status==='saved'&&!document.querySelector('dialog[open]'))openBoard()
   return
 }
 if(currentScore?.status==='failed')el('rankStatus').textContent='Could not post. Close and retry from your report.'
 else standings()
}
el('leave').onclick=()=>{
 nickname=''
 try{localStorage.removeItem('coup-nick')}catch{}
 account()
 profile(true)
 scoreButton()
}
el('refresh').onclick=()=>standings(true)
for(const key of Object.keys(filters)){
 for(const b of el(key).querySelectorAll('button'))b.onclick=()=>{
   selectFilter(key,b.value)
   standings()
 }
}


const graphColors=['#cd9bff','#d1d5e1','#7bc9ff','#81e9a5','#ff8c98']
function readings(rows,seat){
 return rows.flatMap((f,index)=>{
   if(f.seat!==seat||!f.prediction||!f.hands[0].length)return []
   // Belief heads run clockwise, beginning with the next seat.
   const handOdds=f.prediction.beliefs[f.hands.length-seat-1]
   const chances=config.roles.map(role=>handOdds.reduce((sum,p,k)=>sum+(config.hands[k].includes(role)?p:0),0))
   return [{index,hand:f.hands[0],action:f.action,chances}]
 })
}
function openGraph(best){
 const series=Array.from({length:n-1},(_,i)=>({seat:i+1,points:readings(frames,i+1)})).filter(s=>s.points.length)
 if(!series.length)return
 let role=best?config.roles.indexOf(best.role):0
 const slider=el('moment')
 const plot=el('plot')
 let active=series.find(s=>s.points.some(p=>p.index===best?.index+1))||series[0]
 function draw(){
   const {seat,points}=active
   const k=+slider.value
   const current=points[k]
   const color=graphColors[role]
   const x=i=>points.length===1?175:38+272*i/(points.length-1)
   const y=p=>143-127*p.chances[role]
   const pct=v=>Math.round(v*100)+'%'
   const line=points.map((p,i)=>x(i)+','+y(p)).join(' ')
   el('graphQuestion').textContent=name(seat)+'’s estimate that you held '+title(config.roles[role])
   plot.setAttribute('aria-label',el('graphQuestion').textContent+' from '+pct(points[0].chances[role])+' to '+pct(points.at(-1).chances[role]))
   plot.innerHTML=[0,25,50,75,100].map(v=>{
     const h=143-1.27*v
     return `<path stroke="#ffffff20" d="M38 ${h}H310"/><text x="0" y="${h+4}">${v}%</text>`
   }).join('')+`
     <polygon points="${line} ${x(points.length-1)},143 ${x(0)},143" fill="${color}" opacity=".1"/>
     <polyline points="${line}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linejoin="round"/>
     <path d="M${x(k)} 8V143" stroke="${color}" stroke-dasharray="3 3"/>
     <circle cx="${x(k)}" cy="${y(current)}" r="5" fill="${color}" stroke="#211c30" stroke-width="2"/>
     <text x="38" y="164">First read</text><text x="310" text-anchor="end" y="164">${points.length===1?'Only read':'Last read'}</text>`
   for(const b of el('graphRoles').children){
     const j=+b.value
     b.querySelector('strong').textContent=pct(current.chances[j])
     b.setAttribute('aria-pressed',j===role)
   }
   el('graphFact').innerHTML=`<b>Read ${k+1} of ${points.length}</b> · ${name(seat)} · ${label(current.action)}<br>Your hand · ${current.hand.map(title).join(' + ')}`
   el('jump').onclick=()=>{el('confidence').close();film(true);seek(current.index)}
 }
 function choose(s){
   active=s
   for(const b of el('observers').children)b.setAttribute('aria-pressed',+b.value===s.seat)
   slider.max=s.points.length-1
   slider.disabled=s.points.length===1
   const focus=s.points.findIndex(p=>p.index===best?.index+1)
   slider.value=focus<0?slider.max:focus
   draw()
 }
 el('observers').replaceChildren()
 el('observers').hidden=series.length===1
 for(const s of series){
   const b=document.createElement('button')
   b.value=s.seat
   b.textContent=name(s.seat)
   b.onclick=()=>choose(s)
   el('observers').append(b)
 }
 el('graphRoles').replaceChildren()
 config.roles.forEach((r,i)=>{
   const b=document.createElement('button')
   b.value=i
   b.style.setProperty('--ink',graphColors[i])
   b.innerHTML=title(r)+'<strong></strong>'
   b.onclick=()=>{role=i;draw()}
   el('graphRoles').append(b)
 })
 slider.oninput=draw
 plot.onclick=e=>{
   const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(plot.getScreenCTM().inverse())
   slider.value=Math.round((point.x-38)/272*Number(slider.max))
   draw()
 }
 choose(active)
 modal('confidence')
}
