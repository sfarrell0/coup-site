const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}})
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',dateStyle:'short'})

export default {
 async fetch(req,env){
  const url=new URL(req.url)
  if(url.pathname!=='/api/scores')return env.ASSETS.fetch(req)
  if(req.method==='POST' && req.headers.get('Origin')!==url.origin)return reply({error:'Invalid origin'},403)
  if(!env.BOARD)return reply({error:'Leaderboard unavailable'},503)
  return env.BOARD.get(env.BOARD.idFromName('global')).fetch(req)
 }
}

export class Scoreboard {
 constructor(ctx){
  this.store=ctx.storage
  this.sql=ctx.storage.sql
  this.sql.exec('CREATE TABLE IF NOT EXISTS results(id TEXT PRIMARY KEY, player TEXT, at INTEGER)')
  this.sql.exec('CREATE INDEX IF NOT EXISTS recent ON results(player,at)')
  this.sql.exec(`CREATE TABLE IF NOT EXISTS scores(
    player TEXT, nick TEXT, players INTEGER, period TEXT, games INTEGER, wins INTEGER,
    streak INTEGER, best INTEGER, PRIMARY KEY(players,period,player))`)
 }
 async fetch(req){
  const q=new URL(req.url).searchParams
  if(req.method==='GET'){
   const players=Number(q.get('players'))
   if(![2,4].includes(players))return reply({error:'Invalid mode'},400)
   const period=q.get('period')==='all'?'all':today.format(Date.now())
   const sort=q.get('sort')
   const order=sort==='rate'?'1.0*wins/games DESC,wins DESC':sort==='best'?'best DESC,wins DESC':'wins DESC,best DESC'
   const viewer=req.headers.get('X-Coup-Player')
   const rows=this.sql.exec(`SELECT player,nick,games,wins,best FROM scores
     WHERE players=? AND period=? AND games>=?
     ORDER BY ${order},games ASC,nick COLLATE NOCASE LIMIT 50`,players,period,sort==='rate'?5:1)
   return reply({rows:rows.toArray().map(({player,...row})=>player===viewer?{...row,mine:true}:row)})
  }
  if(req.method!=='POST')return reply({error:'Invalid method'},405)
  if(!req.headers.get('Content-Type')?.startsWith('application/json')||Number(req.headers.get('Content-Length')||0)>1024)
   return reply({error:'Invalid request'},400)
  const body=await req.json().catch(()=>null)
  if(!body||typeof body.nick!=='string'||!/^[A-Za-z0-9_-]{1,14}$/.test(body.nick)||
     ![2,4].includes(body.players)||typeof body.win!=='boolean'||
     ![body.player,body.id].every(x=>typeof x==='string'&&uuid.test(x)))return reply({error:'Invalid score'},400)
  const {id,player,nick,players,win}=body
  const now=Date.now()
  const result=this.store.transactionSync(()=>{
   if(this.sql.exec('SELECT 1 FROM results WHERE id=?',id).toArray().length)return 200
   if(this.sql.exec('SELECT COUNT(*) AS total FROM results WHERE player=? AND at>?',player,now-60000).toArray()[0].total>=15)return 429
   this.sql.exec('INSERT INTO results VALUES (?,?,?)',id,player,now)
   for(const period of ['all',today.format(now)]){
    this.sql.exec(`INSERT INTO scores VALUES(?,?,?,?,1,?,?,?)
      ON CONFLICT(players,period,player) DO UPDATE SET
      nick=excluded.nick,games=games+1,wins=wins+excluded.wins,
      best=max(best,(streak+1)*excluded.wins),streak=(streak+1)*excluded.wins`,
      player,nick,players,period,+win,+win,+win)
   }
   return 201
  })
  return result===429?reply({error:'Too many scores'},429):reply({saved:true},result)
 }
}
