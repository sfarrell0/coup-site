import config from './config.mjs'
const {roles,actions,hands}=config
const events=['income','aid','tax','exchange','steal','assassinate','coup','pass','challenge','block','lose','prove']
const counts=cards=>roles.map(r=>cards.filter(c=>r===c).length)
const needed=hands.map(counts)

function softmax(logits,allowed){
  const masked=logits.map((v,i)=>allowed[i]?v:-Infinity)
  const max=Math.max(...masked)
  const exp=masked.map(v=>Math.exp(v-max))
  const sum=exp.reduce((a,b)=>a+b)
  return exp.map(v=>v/sum)
}

// Layout follows export_browser.py. No inference dependency or remote service.
export function policy(n,buffer){
  const {width,window,lstm=0,priorScale=0}=config[n]
  const weights=new Float32Array(buffer)
  let cursor=0
  function layer(inputs,outputs){
    const start=cursor
    const bias=start+inputs*outputs
    cursor=bias+outputs
    return x=>{
      let k=start
      return Array.from({length:outputs},(_,i)=>{
        let y=weights[bias+i]
        for(let j=0;j<inputs;j++)y+=weights[k++]*x[j]
        return y
      })
    }
  }
  // PyTorch stores four rows per unit grouped by gate: input, forget, cell, output.
  const ih=cursor
  const hh=ih+4*lstm*19
  const bias=hh+4*lstm*lstm
  cursor=bias+4*lstm
  function context(encoded,start,length){
    const h=new Float32Array(lstm),c=new Float32Array(lstm)
    const gates=new Float32Array(4*lstm)
    const sigmoid=v=>1/(1+Math.exp(-v))
    // Events are encoded newest first. Ignore padding and replay oldest first.
    for(let t=length-1;t>=0;t--){
      for(let i=0;i<gates.length;i++){
        let v=weights[bias+i]
        for(let j=0;j<19;j++)v+=weights[ih+i*19+j]*encoded[start+t*19+j]
        const base=hh+i*lstm
        for(let j=0;j<lstm;j++)v+=weights[base+j]*h[j]
        gates[i]=v
      }
      for(let i=0;i<lstm;i++){
        c[i]=sigmoid(gates[lstm+i])*c[i]+sigmoid(gates[i])*Math.tanh(gates[2*lstm+i])
        h[i]=sigmoid(gates[3*lstm+i])*Math.tanh(c[i])
      }
    }
    return h
  }
  const first=layer(10+12*n+19*(lstm?4:window)+actions.length+lstm,width)
  const second=layer(width,width)
  const heads=Array.from({length:n-1},()=>layer(width,hands.length))
  const moves=layer(width+heads.length*hands.length,actions.length)
  if(cursor!==weights.length)throw Error('Unexpected model size')
  return ({seat,coins,hand,pool,revealed,claims,history,legal})=>{
    const relative=i=>(+i-seat+n)%n
    const absolute=i=>(seat+i)%n
    const indices=legal.map(a=>actions.indexOf(a.replace(/\d+$/,m=>String(relative(m)))))
    const mask=actions.map((_,i)=>+indices.includes(i))
    const x=[...counts(hand),...counts(pool)]
    for(let j=0;j<n;j++){
      const i=absolute(j)
      x.push(coins[i]/10,revealed[i].length/2,...counts(revealed[i]),...claims[i].map(c=>c/3))
    }
    const start=x.length
    for(let j=0;j<window;j++){
      const event=history.at(-1-j)
      if(!event){x.push(...Array(19).fill(0));continue}
      const [actor,a]=event
      const [move,arg]=a.split(':')
      x.push(...events.map(m=>+(move===m)),...roles.map(r=>+(r===arg)),
        relative(actor)/n,/^\d+$/.test(arg)?relative(arg)/n:-1)
    }
    const features=lstm
      ? [...x.slice(0,start+4*19),...mask,...context(x,start,Math.min(history.length,window))]
      : x.concat(mask)
    const h=second(first(features).map(Math.tanh)).map(Math.tanh)
    const seen=counts([...hand,...pool,...revealed.flat()])
    const beliefs=heads.map((head,j)=>{
      const size=2-revealed[absolute(j+1)].length
      const logits=head(h)
      if(priorScale)needed.forEach((counts,k)=>{
        let ways=1
        for(let i=0;i<counts.length;i++){
          const left=3-seen[i]
          if(counts[i]===1)ways*=left
          if(counts[i]===2)ways*=left*(left-1)/2
        }
        logits[k]+=priorScale*Math.log(Math.max(1,ways))
      })
      return softmax(logits,hands.map((cards,k)=>!size||
        (cards.length===size&&needed[k].every((v,i)=>v+seen[i]<=3))))
    })
    const probs=softmax(moves(h.concat(beliefs.flat())),mask)
    return {beliefs,options:Object.fromEntries(legal.map((a,i)=>[a,probs[indices[i]]]))}
  }
}
