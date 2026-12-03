export type Role = 'CREWMATE' | 'IMPOSTOR';
export type Phase = 'lobby' | 'playing' | 'meeting' | 'results';
export type Room = { id:string; name:string; x:number; y:number; w:number; h:number };
export type Task = { id:string; room:string; label:string; x:number; y:number; done:boolean };
export type Player = { id:string; name:string; color:string; x:number; y:number; role:Role; alive:boolean; isBot:boolean; tasksDone:number; };
export type Game = { phase:Phase; players:Player[]; tasks:Task[]; localId:string; seconds:number; votes:Record<string,string>; meetingReason:string; result:string; completed:number; total:number; };

export const COLORS = ['#59D8E8','#FF806E','#B69CFF','#F4C56C','#73D6A0','#E68BC6','#8CAEFF','#D2E36F'];
export const MAP_W = 900, MAP_H = 560;
export const ROOMS:Room[] = [
 {id:'bridge',name:'BRIDGE',x:335,y:24,w:230,h:116},
 {id:'comms',name:'COMMS',x:40,y:185,w:205,h:130},
 {id:'reactor',name:'REACTOR',x:350,y:195,w:200,h:150},
 {id:'lab',name:'LAB',x:655,y:185,w:205,h:130},
 {id:'storage',name:'STORAGE',x:40,y:405,w:205,h:120},
 {id:'medbay',name:'MED BAY',x:350,y:410,w:200,h:115},
 {id:'engine',name:'ENGINE',x:655,y:405,w:205,h:120}
];
const TASKS:Task[] = [
 {id:'t1',room:'comms',label:'ALIGN SIGNAL',x:142,y:245,done:false},
 {id:'t2',room:'reactor',label:'STABILIZE CORE',x:450,y:270,done:false},
 {id:'t3',room:'lab',label:'SCAN SAMPLE',x:755,y:245,done:false},
 {id:'t4',room:'storage',label:'ROUTE CARGO',x:142,y:465,done:false},
 {id:'t5',room:'medbay',label:'CALIBRATE',x:450,y:465,done:false},
 {id:'t6',room:'engine',label:'REPAIR NODE',x:755,y:465,done:false}
];
const dist=(a:Player,b:Task|Player)=>Math.hypot(a.x-b.x,a.y-b.y);
const pick=<T,>(a:T[])=>a[Math.floor(Math.random()*a.length)];
export function createGame(name:string,cosmetic:number,botCount=5):Game {
 const local:Player={id:'you',name:name.trim().slice(0,14)||'ROOKIE',color:COLORS[cosmetic%COLORS.length],x:450,y:285,role:'CREWMATE',alive:true,isBot:false,tasksDone:0};
 const bots=Array.from({length:botCount},(_,i)=>({id:'bot'+i,name:['NOVA','PIXEL','MISO','KODA','LUMA','ORBIT','ECHO'][i%7],color:COLORS[(i+1)%COLORS.length],x:450+Math.cos(i*1.1)*110,y:285+Math.sin(i*1.1)*90,role:'CREWMATE' as Role,alive:true,isBot:true,tasksDone:0}));
 const players=[local,...bots]; players[Math.floor(Math.random()*players.length)].role='IMPOSTOR';
 return {phase:'playing',players,tasks:TASKS.map(t=>({...t})),localId:'you',seconds:0,votes:{},meetingReason:'',result:'',completed:0,total:TASKS.length*players.filter(p=>p.role==='CREWMATE').length};
}
export function movePlayer(g:Game,dx:number,dy:number,dt:number):Game {
 const p=g.players.find(x=>x.id===g.localId); if(!p||!p.alive||g.phase!=='playing')return g;
 const n=Math.hypot(dx,dy)||1;p.x=Math.max(22,Math.min(MAP_W-22,p.x+dx/n*dt*.19));p.y=Math.max(22,Math.min(MAP_H-22,p.y+dy/n*dt*.19));return {...g,players:[...g.players]};
}
export function nearestTask(g:Game):Task|undefined {
 const p=g.players.find(x=>x.id===g.localId); if(!p)return;
 return g.tasks.filter(t=>!t.done).sort((a,b)=>dist(p,a)-dist(p,b))[0];
}
export function doTask(g:Game):Game {
 if(g.phase!=='playing')return g; const p=g.players.find(x=>x.id===g.localId);if(!p||p.role!=='CREWMATE')return g;
 const t=g.tasks.filter(x=>!x.done).sort((a,b)=>dist(p,a)-dist(p,b))[0];
 if(!t||dist(p,t)>76)return g;t.done=true;p.tasksDone++;g.completed++;
 return checkWin({...g,players:[...g.players],tasks:[...g.tasks]});
}
export function reportBody(g:Game):Game {
 if(g.phase!=='playing')return g;
 return {...g,phase:'meeting',meetingReason:'EMERGENCY MEETING',votes:{}};
}
export function simulateBots(g:Game,dt:number):Game {
 if(g.phase!=='playing')return g;
 g.seconds+=dt;
 for(const p of g.players.filter(x=>x.isBot&&x.alive)){
  if(p.role==='IMPOSTOR'){
   const victim=g.players.find(x=>x.id==='you'&&x.alive);
   if(victim&&dist(p,victim)<35&&g.seconds>14){victim.alive=false;return {...g,players:[...g.players],phase:'meeting',meetingReason:'BODY REPORTED',votes:{}};}
  } else {
   const t=g.tasks.filter(x=>!x.done).sort((a,b)=>dist(p,a)-dist(p,b))[0];
   if(t){const d=dist(p,t);if(d<17){t.done=true;p.tasksDone++;g.completed++;}else{p.x+=(t.x-p.x)/d*Math.min(45,dt*24);p.y+=(t.y-p.y)/d*Math.min(45,dt*24);}}
  }
 }
 return checkWin({...g,players:[...g.players],tasks:[...g.tasks]});
}
export function castVote(g:Game,target:string):Game {
 if(g.phase!=='meeting')return g;
 const votes={...g.votes,you:target};
 const bots=g.players.filter(p=>p.isBot&&p.alive);
 for(const b of bots){const suspects=g.players.filter(p=>p.alive&&p.id!==b.id);votes[b.id]=pick(suspects).id;}
 const counts:Record<string,number>={};Object.values(votes).forEach(id=>{counts[id]=(counts[id]||0)+1;});
 const max=Math.max(...Object.values(counts));const top=Object.keys(counts).filter(id=>counts[id]===max);
 if(top.length===1){const e=g.players.find(p=>p.id===top[0]);if(e)e.alive=false;}
 const impostors=g.players.filter(p=>p.alive&&p.role==='IMPOSTOR').length;
 const crew=g.players.filter(p=>p.alive&&p.role==='CREWMATE').length;
 const result=impostors===0?'CREWMATES WIN':impostors>=crew?'IMPOSTORS WIN':'NO ONE WAS EJECTED';
 return {...g,players:[...g.players],votes,phase:'results',result};
}
export function checkWin(g:Game):Game {
 const imp=g.players.filter(p=>p.alive&&p.role==='IMPOSTOR').length;
 const crew=g.players.filter(p=>p.alive&&p.role==='CREWMATE').length;
 if(imp===0)return {...g,phase:'results',result:'CREWMATES WIN'};
 if(imp>=crew)return {...g,phase:'results',result:'IMPOSTORS WIN'};
 if(g.completed>=g.total)return {...g,phase:'results',result:'CREWMATES WIN'};
 return g;
}
