import config from './config.mjs'
const {roles,claims,blocks}=config
function shuffle(deck){
  for(let i=deck.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[deck[i],deck[j]]=[deck[j],deck[i]]
  }
}
function remove(cards,r){cards.splice(cards.indexOf(r),1)}

export class Game {
  constructor(n){
    this.n=n
    const seats=fn=>Array.from({length:n},fn)
    this.deck=[...roles,...roles,...roles]
    shuffle(this.deck)
    this.hands=seats(()=>[this.deck.pop(),this.deck.pop()])
    this.revealed=seats(()=>[])
    this.claims=seats(()=>roles.map(()=>0))
    this.coins=n===2?[1,2]:seats(()=>2)
    this.history=[]
    this.pool=[]
    this.winner=null
    this.play=this.rounds()
    this.view=this.play.next().value
  }
  step(action){
    if(!this.view?.legal.includes(action))throw Error('Illegal action')
    this.view=this.play.next(action).value
  }
  *ask(seat,legal,prompt){
    const {coins,revealed,claims:counts,history,pool}=this
    const action=yield {seat,legal,prompt,coins,revealed,claims:counts,history,pool,hand:this.hands[seat]}
    const [move,arg]=action.split(':')
    if(move!=='keep')history.push([seat,action])
    const role=move==='block'?arg:claims[move]
    if(role){
      const k=roles.indexOf(role)
      counts[seat][k]=Math.min(3,counts[seat][k]+1)
    }
    return action
  }
  *others(s){
    for(let j=1;j<this.n;j++){
      const i=(s+j)%this.n
      if(this.hands[i].length)yield i
    }
  }
  *lose(s){
    const cards=this.hands[s]
    const a=yield* this.ask(s,roles.filter(r=>cards.includes(r)).map(r=>'lose:'+r))
    const r=a.split(':')[1]
    remove(cards,r)
    this.revealed[s].push(r)
    if(!cards.length)this.coins[s]=0
  }
  *claim(s,r){
    for(const i of this.others(s)){
      if((yield* this.ask(i,['pass','challenge'],'Challenge Bot '+s+'’s '+r+' claim?'))==='pass')continue
      if(!this.hands[s].includes(r)){
        yield* this.lose(s)
        return false
      }
      this.history.push([s,'prove:'+r])
      remove(this.hands[s],r)
      this.deck.push(r)
      shuffle(this.deck)
      this.hands[s].push(this.deck.pop())
      yield* this.lose(i)
      break
    }
    return true
  }
  *exchange(s){
    const count=this.hands[s].length
    this.pool=[...this.hands[s],this.deck.pop(),this.deck.pop()]
    this.hands[s]=[]
    while(this.hands[s].length<count){
      const a=yield* this.ask(s,roles.filter(r=>this.pool.includes(r)).map(r=>'keep:'+r))
      const r=a.split(':')[1]
      remove(this.pool,r)
      this.hands[s].push(r)
    }
    this.deck.push(...this.pool)
    this.pool=[]
    shuffle(this.deck)
  }
  *turn(s){
    const cash=this.coins[s]
    const legal=cash>=10?[]:['income','aid','tax','exchange']
    for(const i of this.others(s)){
      if(cash<10){
        legal.push('steal:'+i)
        if(cash>=3)legal.push('assassinate:'+i)
      }
      if(cash>=7)legal.push('coup:'+i)
    }
    const choice=yield* this.ask(s,legal)
    const [move,arg]=choice.split(':')
    const t=Number(arg)
    this.coins[s]-=({assassinate:3,coup:7})[move]||0
    if(claims[move] && !(yield* this.claim(s,claims[move]))){
      if(move==='assassinate')this.coins[s]+=3
      return
    }
    if(arg&&!this.hands[t].length)return
    if(blocks[move]){
      for(const i of arg?[t]:this.others(s)){
        const options=['pass',...blocks[move].map(r=>'block:'+r)]
        const a=yield* this.ask(i,options,'Block Bot '+s+'’s '+({aid:'foreign aid',steal:'steal',assassinate:'assassination'})[move]+'?')
        if(a==='pass')continue
        if(yield* this.claim(i,a.split(':')[1]))return
        break
      }
    }
    if(move==='exchange')yield* this.exchange(s)
    else if(move==='steal'){
      const amount=Math.min(2,this.coins[t])
      this.coins[t]-=amount
      this.coins[s]+=amount
    }else if(arg){
      if(this.hands[t].length)yield* this.lose(t)
    }else this.coins[s]+=({income:1,aid:2,tax:3})[move]
  }
  *rounds(){
    for(let s=0;this.hands.filter(h=>h.length).length>1;s=(s+1)%this.n){
      if(this.hands[s].length)yield* this.turn(s)
    }
    this.winner=this.hands.findIndex(h=>h.length)
    yield null
  }
}
