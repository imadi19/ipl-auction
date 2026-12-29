const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const TEAMS=['CSK','MI','RCB','KKR','SRH','RR','DC','PBKS','GT','LSG'];
const PURSE=12000, MAX_SQUAD=25, MAX_OS=8, TIMERS=[5,10,15]; // money in lakh
// name|role|base(lakh)|overseas  -- edit this list as you like
const PLAYERS=`Virat Kohli|Batter|200
Rohit Sharma|Batter|200
Jasprit Bumrah|Bowler|200
MS Dhoni|Keeper|200
Rishabh Pant|Keeper|200
Hardik Pandya|All-rounder|200
Suryakumar Yadav|Batter|200
Shubman Gill|Batter|200
KL Rahul|Keeper|200
Shreyas Iyer|Batter|200
Jos Buttler|Keeper|200|1
Rashid Khan|Bowler|200|1
Travis Head|Batter|200|1
Heinrich Klaasen|Keeper|200|1
Pat Cummins|All-rounder|200|1
Mitchell Starc|Bowler|200|1
Nicholas Pooran|Keeper|200|1
Sunil Narine|All-rounder|200|1
Ravindra Jadeja|All-rounder|200
Yashasvi Jaiswal|Batter|200
Sanju Samson|Keeper|200
Ruturaj Gaikwad|Batter|200
Axar Patel|All-rounder|200
Kuldeep Yadav|Bowler|200
Yuzvendra Chahal|Bowler|200
Mohammed Siraj|Bowler|200
Arshdeep Singh|Bowler|200
Mohammed Shami|Bowler|200
Abhishek Sharma|All-rounder|200
Trent Boult|Bowler|200|1
Josh Hazlewood|Bowler|200|1
Phil Salt|Keeper|200|1
Sam Curran|All-rounder|200|1
Kagiso Rabada|Bowler|200|1
Tilak Varma|Batter|150
Rinku Singh|Batter|150
Ishan Kishan|Keeper|150
Varun Chakravarthy|Bowler|150
Bhuvneshwar Kumar|Bowler|150
Marco Jansen|All-rounder|150|1
Sai Sudharsan|Batter|100
Riyan Parag|All-rounder|100
Shivam Dube|All-rounder|100
Washington Sundar|All-rounder|100
Ravi Bishnoi|Bowler|100
Matheesha Pathirana|Bowler|100|1
Rajat Patidar|Batter|75
Prabhsimran Singh|Keeper|75
Harshit Rana|Bowler|75
Mayank Yadav|Bowler|75`.split('\n').map(l=>{const[n,r,b,o]=l.split('|');return{name:n,role:r,base:+b,os:!!o}});
const rooms=new Map();
const id=n=>crypto.randomBytes(n).toString('hex');
const send=(res,d)=>res.write(`data: ${JSON.stringify(d)}\n\n`);
function view(r){return{t:'state',code:r.code,teams:r.teams,allTeams:TEAMS,secs:r.secs,started:r.started,paused:r.paused,done:r.done,
 lot:r.i<r.queue.length?r.queue[r.i]:null,n:r.i+1,total:r.queue.length,bid:r.bid,leader:r.leader,next:nextBid(r),
 left:r.deadline?Math.max(0,r.deadline-Date.now()):0,sold:r.sold,max:MAX_SQUAD,maxOs:MAX_OS,
 users:[...r.users.values()].map(u=>({pub:u.pub,name:u.name,team:u.team,purse:u.purse,voice:u.voice,online:!!u.res,host:u.pid===r.host}))}}
const all=(r,d)=>r.users.forEach(u=>u.res&&send(u.res,d));
const push=r=>all(r,view(r));
const say=(r,name,text)=>{const m={t:'chat',name,text};r.log.push(m);if(r.log.length>100)r.log.shift();all(r,m)};
function nextBid(r){if(r.i>=r.queue.length)return 0;if(!r.leader)return r.queue[r.i].base;
 const b=r.bid;return b+(b<100?5:b<200?10:b<500?20:25)}
function arm(r,ms){clearTimeout(r.timer);r.deadline=Date.now()+ms;r.timer=setTimeout(()=>sell(r),ms)}
function sell(r){clearTimeout(r.timer);const p=r.queue[r.i],u=[...r.users.values()].find(u=>u.pub===r.leader);
 if(u){u.purse-=r.bid;r.sold.push({...p,price:r.bid,team:u.team});say(r,'Auctioneer',`SOLD! ${p.name} to ${u.team} for ₹${(r.bid/100).toFixed(2)} Cr`)}
 else say(r,'Auctioneer',`${p.name} goes unsold`);
 r.i++;r.bid=0;r.leader=null;
 if(r.i>=r.queue.length){r.done=true;r.deadline=0;say(r,'Auctioneer','Auction complete')}else arm(r,r.secs*1000+3000);
 push(r)}
function join(r,name){const pid=id(16);r.users.set(pid,{pid,pub:id(4),name:String(name||'Player').slice(0,20),team:null,purse:PURSE,voice:false,res:null});return pid}
function act(b){
 if(b.type==='create'){const code=id(3).toUpperCase();const q=[...PLAYERS].sort(()=>Math.random()-.5).sort((a,c)=>c.base-a.base);
  const r={code,secs:15,teams:[...TEAMS],users:new Map(),queue:q,i:0,bid:0,leader:null,sold:[],log:[],started:false,paused:false,done:false,deadline:0,touched:Date.now()};
  rooms.set(code,r);const pid=join(r,b.name);r.host=pid;return{code,pid}}
 const r=rooms.get(String(b.code||'').toUpperCase());if(!r)return{error:'Room not found. Check the code.'};
 r.touched=Date.now();
 if(b.type==='join'){if(r.users.size>=20)return{error:'Room is full'};return{code:r.code,pid:join(r,b.name)}}
 const u=r.users.get(b.pid);if(!u)return{error:'Please join again'};
 const host=u.pid===r.host;
 if(b.type==='team'){if(u.team)return{error:'You already have a team'};
  if(!r.teams.includes(b.team)||[...r.users.values()].some(x=>x.team===b.team))return{error:'That team is taken'};u.team=b.team}
 else if((b.type==='count'||b.type==='toggle')&&host){
  if(r.started)return{error:'Teams are locked once the auction starts'};
  let next;
  if(b.type==='count'){const n=+b.n,taken=TEAMS.filter(t=>[...r.users.values()].some(x=>x.team===t));
   if(!Number.isInteger(n)||n<2||n>10)return{error:'Choose 2 to 10 teams'};
   if(n<taken.length)return{error:'More friends have picked teams than that. Remove a team first.'};
   const keep=[...taken,...r.teams.filter(t=>!taken.includes(t)),...TEAMS.filter(t=>!r.teams.includes(t))].slice(0,n);
   next=TEAMS.filter(t=>keep.includes(t))}
  else{if(!TEAMS.includes(b.team))return{error:'Unknown team'};
   next=TEAMS.filter(t=>t===b.team?!r.teams.includes(t):r.teams.includes(t));
   if(next.length<2)return{error:'Keep at least 2 teams'};
   r.users.forEach(x=>{if(x.team&&!next.includes(x.team))x.team=null})}
  r.teams=next}
 else if(b.type==='timer'&&host){if(!TIMERS.includes(b.secs))return{error:'Choose 5, 10 or 15 seconds'};r.secs=b.secs}
 else if(b.type==='start'&&host&&!r.started){r.started=true;arm(r,r.secs*1000)}
 else if(b.type==='pause'&&host&&r.started&&!r.done){r.paused=!r.paused;
  if(r.paused){r.remain=r.deadline-Date.now();clearTimeout(r.timer);r.deadline=0}else arm(r,Math.max(r.remain,3000))}
 else if(b.type==='skip'&&host&&r.started&&!r.done&&!r.paused){sell(r)}
 else if(b.type==='bid'){
  if(!r.started||r.paused||r.done)return{error:'Bidding is closed'};
  if(!u.team)return{error:'Pick a team first'};
  if(r.leader===u.pub)return{error:'You are already the top bidder'};
  if(b.amount!==nextBid(r))return{error:'Price changed. Bid again.'};
  const mine=r.sold.filter(s=>s.team===u.team),p=r.queue[r.i];
  if(b.amount>u.purse)return{error:'Not enough purse'};
  if(mine.length>=MAX_SQUAD||(p.os&&mine.filter(s=>s.os).length>=MAX_OS))return{error:'Squad limit reached'};
  r.bid=b.amount;r.leader=u.pub;arm(r,r.secs*1000)}
 else if(b.type==='chat'){const t=String(b.text||'').trim().slice(0,300);if(t)say(r,u.name+(u.team?` (${u.team})`:''),t);return{}}
 else if(b.type==='voice'){u.voice=!!b.on}
 else if(b.type==='signal'){const to=[...r.users.values()].find(x=>x.pub===b.to);if(to&&to.res)send(to.res,{t:'signal',from:u.pub,data:b.data});return{}}
 push(r);return{}}
http.createServer((req,res)=>{
 const url=new URL(req.url,'http://x');
 if(url.pathname==='/events'){const r=rooms.get(url.searchParams.get('code')),u=r&&r.users.get(url.searchParams.get('pid'));
  if(!u){res.writeHead(404);return res.end()}
  res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','X-Accel-Buffering':'no'});
  if(u.res)u.res.end();u.res=res;send(res,{t:'hello',pub:u.pub,log:r.log});push(r);
  const beat=setInterval(()=>res.write(': ping\n\n'),20000);
  req.on('close',()=>{clearInterval(beat);if(u.res===res){u.res=null;u.voice=false;push(r)}});return}
 if(url.pathname==='/api'&&req.method==='POST'){let s='';req.on('data',c=>{s+=c;if(s.length>5e4)req.destroy()});
  req.on('end',()=>{let out;try{out=act(JSON.parse(s))}catch{out={error:'Bad request'}}
   res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(out))});return}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});fs.createReadStream(path.join(__dirname,'public/index.html')).pipe(res)
}).listen(process.env.PORT||3000,()=>console.log('Open http://localhost:'+(process.env.PORT||3000)));
setInterval(()=>rooms.forEach((r,c)=>{if(Date.now()-r.touched>6*36e5){clearTimeout(r.timer);rooms.delete(c)}}),6e5);
