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
 frames.push({...state,action,prediction,bluff,success})
}
function act(action){
 const before=snapshot()
 target=null
 record(action)
 // Finish the simulation after elimination. Replay retains every remaining decision.
 if(game.revealed[0].length===2)while(!finished())record()
 if(finished()){
   mode='end'
   stats.games++
   if(game.winner===0){stats.wins++;stats.streak++}else stats.streak=0
   stats.best=Math.max(stats.best,stats.streak)
   try{localStorage.setItem('coup-v1',JSON.stringify(stats))}catch{}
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
 if(!frame.prediction)return '<p>Your decision · no AI prediction</p>'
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
 const lastPublic=game.history[state.count-1]
 const privateKeep=last?.action.startsWith('keep')&&last.seat&&mode==='live'
 el('others').innerHTML=state.hands.map((_,i)=>i?seat(state,i):'').join('')
 el('mine').innerHTML=seat(state,0)
 document.querySelectorAll('.selectable').forEach(b=>b.onclick=()=>act(target+':'+b.dataset.seat))
 el('event').textContent=last?name(last.seat)+' · '+(privateKeep?'Exchanging cards':label(last.action)):'First turn · '+name(0)
 if(last?.action==='challenge'){
   el('event').textContent=last.success?'Bluff caught · '+name(state.seat)+' lost the challenge':
     'Claim proven · '+name(lastPublic[0])+' revealed '+title(lastPublic[1].split(':')[1])
   if(before&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
     el('event').animate([{transform:'rotateX(75deg)',opacity:.2},{transform:'none',opacity:1}],300/speed)
 }
 el('actions').replaceChildren()
 el('analysis').replaceChildren()
 el('player').hidden=!filmMode
 el('recap').hidden=!end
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
   const moves=watch?frames:frames.filter(f=>f.seat===0)
   const calls=moves.filter(f=>f.action==='challenge')
   el('recap').textContent=(watch?'Table':'You')+' · '+moves.filter(f=>f.bluff).length+' bluffs · '+calls.filter(f=>f.success).length+'/'+calls.length+' challenges won'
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




