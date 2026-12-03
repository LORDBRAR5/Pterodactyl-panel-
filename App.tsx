import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Keyboard, Pressable, StatusBar, StyleSheet, Text, TextInput,
  View, useWindowDimensions
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './src/lib/supabase';

const C = { bg:'#070A12', panel:'#101725', panel2:'#151F30', line:'#26364C', cyan:'#53E6FF', violet:'#9B7BFF', pink:'#FF5DAB', white:'#F3F7FF', muted:'#8292A9', green:'#63E6B2', red:'#FF647C' };
const COLORS = ['#53E6FF','#FF5DAB','#A58BFF','#75E6A5','#FFC66D','#7CA8FF','#FF8C69','#D5F36B'];
const clamp = (n:number,min:number,max:number) => Math.max(min,Math.min(max,n));
type Player = { id:string; name:string; x:number; y:number; hp:number; score:number; color:string; };
type Bullet = { id:number; x:number; y:number; vx:number; vy:number; life:number; };
const makeId = () => Math.random().toString(36).slice(2,10).toUpperCase();

export default function App() {
  const { width, height } = useWindowDimensions();
  const arenaW = Math.max(260, width - 28);
  const arenaH = Math.max(170, height - 190);
  const id = useRef(makeId()).current;
  const [name,setName] = useState('ROOKIE');
  const [code,setCode] = useState('');
  const [room,setRoom] = useState('');
  const [playing,setPlaying] = useState(false);
  const [connecting,setConnecting] = useState(false);
  const [error,setError] = useState('');
  const [players,setPlayers] = useState<Player[]>([]);
  const [playerCount,setPlayerCount] = useState(1);
  const [hp,setHp] = useState(100);
  const [score,setScore] = useState(0);
  const [kills,setKills] = useState(0);
  const [dashReady,setDashReady] = useState(true);
  const [leaderboard,setLeaderboard] = useState<any[]>([]);
  const [frame,setFrame] = useState(0);
  const channelRef = useRef<RealtimeChannel|null>(null);
  const remoteRef = useRef<Record<string,Player>>({});
  const keys = useRef({up:false,down:false,left:false,right:false,fire:false});
  const game = useRef({x:0,y:0,hp:100,score:0,kills:0,lastShot:0,lastSync:0,lastDash:0,lastHit:0,bullets:[] as Bullet[],nextBullet:0});
  const bounds = useMemo(()=>({w:arenaW,h:arenaH}),[arenaW,arenaH]);

  const loadBoard = useCallback(async () => {
    const { data } = await supabase.from('vanta_leaderboard').select('callsign,score,kills,wins,updated_at').order('score',{ascending:false}).limit(8);
    if (data) setLeaderboard(data);
  },[]);
  useEffect(()=>{ loadBoard(); },[loadBoard]);

  const leave = useCallback(async () => {
    setPlaying(false);
    const g = game.current;
    if (room && (g.score > 0 || g.kills > 0)) {
      await supabase.from('vanta_leaderboard').insert({callsign:name.slice(0,16),score:g.score,kills:g.kills,wins:0});
      loadBoard();
    }
    if (channelRef.current) {
      await supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }
    remoteRef.current = {};
    setPlayers([]);
    setRoom('');
    setPlayerCount(1);
    setHp(100);
    setScore(0);
    setKills(0);
  },[room,name,loadBoard]);

  const connect = useCallback(async (roomCode:string) => {
    Keyboard.dismiss();
    setError('');
    setConnecting(true);
    const clean = roomCode.replace(/[^0-9A-Z]/gi,'').toUpperCase().slice(0,6);
    if (clean.length !== 6) { setError('ROOM CODE MUST BE 6 CHARACTERS'); setConnecting(false); return; }
    if (channelRef.current) await supabase.removeChannel(channelRef.current);
    game.current = {x:arenaW*(0.25+Math.random()*0.5),y:arenaH*(0.25+Math.random()*0.5),hp:100,score:0,kills:0,lastShot:0,lastSync:0,lastDash:0,lastHit:0,bullets:[],nextBullet:0};
    remoteRef.current = {};
    const channel = supabase.channel('vanta-arena-'+clean,{config:{broadcast:{self:false},presence:{key:id}}});
    channel
      .on('broadcast',{event:'state'},({payload})=>{
        if (!payload || payload.id === id) return;
        const p:Player = {id:String(payload.id),name:String(payload.name||'PILOT').slice(0,16),x:clamp(Number(payload.x)||0,0,1)*arenaW,y:clamp(Number(payload.y)||0,0,1)*arenaH,hp:clamp(Number(payload.hp)||0,0,100),score:Number(payload.score)||0,color:String(payload.color||COLORS[0])};
        remoteRef.current[p.id]=p;
      })
      .on('broadcast',{event:'hit'},({payload})=>{
        if (payload?.target !== id) return;
        const g=game.current; const hitAt=Date.now();
        if(hitAt-g.lastHit>450){g.lastHit=hitAt;g.hp=Math.max(0,g.hp-22);setHp(g.hp);
          if(g.hp<=0){g.hp=100;g.x=arenaW*(0.25+Math.random()*0.5);g.y=arenaH*(0.25+Math.random()*0.5);setHp(100);}}

      })
      .on('presence',{event:'sync'},()=>{
        const state=channel.presenceState();
        const onlineIds=new Set(Object.values(state).flatMap((items:any)=>items.map((entry:any)=>String(entry.id))));
        Object.keys(remoteRef.current).forEach(rid=>{if(!onlineIds.has(rid)) delete remoteRef.current[rid];});
        setPlayerCount(Object.keys(state).length);
      })
      .subscribe(async status=>{
        if(status==='SUBSCRIBED'){
          channelRef.current=channel;
          await channel.track({id,name:name.trim().slice(0,16)||'ROOKIE',color:COLORS[parseInt(id.slice(0,2),36)%COLORS.length]});
          setRoom(clean);
          setConnecting(false);
          setPlaying(true);
        } else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'){
          setError('CONNECTION FAILED. CHECK INTERNET AND TRY AGAIN.');
          setConnecting(false);
        }
      });
  },[id,name,arenaW,arenaH]);

  useEffect(()=>{
    if(!playing || !channelRef.current) return;
    let raf=0;
    let last=0;
    let lastRender=0;
    const tick=(now:number)=>{
      const dt=Math.min(34,now-(last||now)); last=now;
      const g=game.current;
      const speed=0.22*dt;
      const dx=(keys.current.right?1:0)-(keys.current.left?1:0);
      const dy=(keys.current.down?1:0)-(keys.current.up?1:0);
      const norm=Math.hypot(dx,dy)||1;
      g.x=clamp(g.x+(dx/norm)*speed,16,bounds.w-16);
      g.y=clamp(g.y+(dy/norm)*speed,16,bounds.h-16);
      if(keys.current.fire && now-g.lastShot>310){
        g.lastShot=now;
        const targets=Object.values(remoteRef.current);
        const target=targets.sort((a,b)=>Math.hypot(a.x-g.x,a.y-g.y)-Math.hypot(b.x-g.x,b.y-g.y))[0];
        let vx=0,vy=-1;
        if(target){const d=Math.hypot(target.x-g.x,target.y-g.y)||1;vx=(target.x-g.x)/d;vy=(target.y-g.y)/d;}
        g.bullets.push({id:++g.nextBullet,x:g.x,y:g.y,vx:vx*0.55,vy:vy*0.55,life:850});
      }
      g.bullets=g.bullets.map(b=>({...b,x:b.x+b.vx*dt,y:b.y+b.vy*dt,life:b.life-dt})).filter(b=>b.life>0&&b.x>0&&b.x<bounds.w&&b.y>0&&b.y<bounds.h);
      for(const b of g.bullets){
        for(const p of Object.values(remoteRef.current)){
          if(Math.hypot(p.x-b.x,p.y-b.y)<19){
            g.score+=10;setScore(g.score);if(p.hp<=22){g.kills+=1;setKills(g.kills);}
            channelRef.current?.send({type:'broadcast',event:'hit',payload:{target:p.id,from:id}});
            b.life=0;break;
          }
        }
      }
      if(now-g.lastSync>85){
        g.lastSync=now;
        channelRef.current?.send({type:'broadcast',event:'state',payload:{id,name:name.trim().slice(0,16)||'ROOKIE',x:g.x/bounds.w,y:g.y/bounds.h,hp:g.hp,score:g.score,color:COLORS[parseInt(id.slice(0,2),36)%COLORS.length]}});
        const state=channelRef.current?.presenceState()||{};
        setPlayerCount(Math.max(1,Object.keys(state).length));
      }
      if(now-lastRender>33){lastRender=now;setPlayers(Object.values(remoteRef.current));setFrame(v=>v+1);}
      raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(raf);
  },[playing,bounds,id,name]);

  const dash=()=>{
    const now=Date.now(); if(now-game.current.lastDash<1500)return;
    game.current.lastDash=now;
    const dx=(keys.current.right?1:0)-(keys.current.left?1:0);
    const dy=(keys.current.down?1:0)-(keys.current.up?1:0);
    const n=Math.hypot(dx,dy)||1;
    game.current.x=clamp(game.current.x+(dx/n)*82,16,bounds.w-16);
    game.current.y=clamp(game.current.y+(dy/n)*82,16,bounds.h-16);
    setDashReady(false);setTimeout(()=>setDashReady(true),1500);
    Haptics.selectionAsync().catch(()=>{});
  };

  const makeRoom=()=>connect(makeId().slice(0,6));
  const joinRoom=()=>connect(code);
  const control=(key:keyof typeof keys.current,active:boolean)=>{keys.current[key]=active;};
  const localX=game.current.x||arenaW/2, localY=game.current.y||arenaH/2;

  if (!playing) return (
    <LinearGradient colors={['#080D19','#0A1020','#101027']} style={s.screen}>
      <StatusBar hidden />
      <View style={s.top}><View><Text style={s.kicker}>NEON COMBAT NETWORK</Text><Text style={s.logo}>VANTA<Text style={s.logoDot}>.</Text></Text><Text style={s.tagline}>RIFT RUNNERS // SEASON ZERO</Text></View><View style={s.online}><View style={s.dot}/><Text style={s.onlineText}>REALTIME ARENA</Text></View></View>
      <View style={s.lobby}>
        <View style={s.hero}><Text style={s.heroEyebrow}>ENTER THE RIFT</Text><Text style={s.heroTitle}>MOVE FAST.{ '\n' }HIT HARD.</Text><Text style={s.heroCopy}>A neon arena. No loadouts. Just movement, timing and skill.</Text></View>
        <View style={s.form}>
          <Text style={s.label}>CALLSIGN</Text>
          <TextInput value={name} onChangeText={setName} maxLength={16} autoCapitalize="characters" placeholder="YOUR NAME" placeholderTextColor="#58677D" style={s.input}/>
          <Pressable disabled={connecting} onPress={makeRoom} style={({pressed})=>[s.primary,pressed&&s.pressed,connecting&&s.disabled]}><LinearGradient colors={['#4EDFFB','#7D9CFF']} style={s.primaryFill}>{connecting?<ActivityIndicator color="#06101A"/>:<Text style={s.primaryText}>CREATE ARENA  ↗</Text>}</LinearGradient></Pressable>
          <View style={s.joinRow}><TextInput value={code} onChangeText={v=>setCode(v.toUpperCase().replace(/[^0-9A-Z]/g,'').slice(0,6))} maxLength={6} autoCapitalize="characters" placeholder="ROOM CODE" placeholderTextColor="#58677D" style={[s.input,s.codeInput]}/><Pressable disabled={connecting||code.length!==6} onPress={joinRoom} style={[s.joinButton,(connecting||code.length!==6)&&s.disabled]}><Text style={s.joinText}>JOIN</Text></Pressable></View>
          {!!error&&<Text style={s.error}>{error}</Text>}
        </View>
        <View style={s.board}>
          <View style={s.boardHead}><Text style={s.boardTitle}>TOP PILOTS</Text><Pressable onPress={loadBoard}><Text style={s.refresh}>REFRESH ↻</Text></Pressable></View>
          {leaderboard.length?leaderboard.slice(0,4).map((p,i)=><View key={i} style={s.rankRow}><Text style={s.rank}>0{i+1}</Text><Text style={s.rankName}>{p.callsign}</Text><Text style={s.rankScore}>{p.score} PTS</Text></View>):<Text style={s.empty}>No ranked runs yet. Make the first move.</Text>}
        </View>
      </View>
      <View style={s.footer}><Text style={s.footerText}>VANTA ARENA ENGINE  •  2D REALTIME</Text><Text style={s.footerText}>ANDROID 7+</Text></View>
    </LinearGradient>
  );

  return (
    <LinearGradient colors={['#070A12','#0A1120']} style={s.screen}>
      <StatusBar hidden />
      <View style={s.gameTop}>
        <View><Text style={s.gameBrand}>VANTA<Text style={s.logoDot}>.</Text></Text><Text style={s.roomLabel}>ROOM {room}</Text></View>
        <View style={s.stat}><Text style={s.statValue}>{score}</Text><Text style={s.statLabel}>SCORE</Text></View>
        <View style={s.stat}><Text style={s.statValue}>{kills}</Text><Text style={s.statLabel}>KILLS</Text></View>
        <View style={s.stat}><Text style={s.statValue}>{playerCount}/8</Text><Text style={s.statLabel}>PILOTS</Text></View>
        <Pressable onPress={leave} style={s.leave}><Text style={s.leaveText}>EXIT</Text></Pressable>
      </View>
      <View style={[s.arena,{width:arenaW,height:arenaH}]}>
        <View style={s.gridLines}/>
        <View style={[s.core,{left:arenaW/2-36,top:arenaH/2-36}]}/>
        <View style={[s.coreRing,{left:arenaW/2-58,top:arenaH/2-58}]}/>
        {players.map(p=><View key={p.id} style={[s.pilot,{left:p.x-11,top:p.y-11,backgroundColor:p.color,shadowColor:p.color}]}><Text style={s.pilotLabel}>{p.name.slice(0,8)}</Text></View>)}
        {game.current.bullets.map(b=><View key={b.id} style={[s.bullet,{left:b.x-3,top:b.y-3}]}/>)}
        <View style={[s.localPilot,{left:localX-12,top:localY-12}]}><View style={s.localCore}/><View style={s.localGlow}/><Text style={s.youLabel}>YOU</Text></View>
        <View style={s.arenaHint}><Text style={s.arenaHintText}>PULSE CANNON  •  AUTO TARGET</Text></View>
      </View>
      <View style={s.controls}>
        <View style={s.dpad}>
          <Pressable onPressIn={()=>control('up',true)} onPressOut={()=>control('up',false)} style={[s.padButton,s.padUp]}><Text style={s.padText}>▲</Text></Pressable>
          <Pressable onPressIn={()=>control('left',true)} onPressOut={()=>control('left',false)} style={[s.padButton,s.padLeft]}><Text style={s.padText}>◀</Text></Pressable>
          <View style={s.padCenter}><View style={s.padCenterDot}/></View>
          <Pressable onPressIn={()=>control('right',true)} onPressOut={()=>control('right',false)} style={[s.padButton,s.padRight]}><Text style={s.padText}>▶</Text></Pressable>
          <Pressable onPressIn={()=>control('down',true)} onPressOut={()=>control('down',false)} style={[s.padButton,s.padDown]}><Text style={s.padText}>▼</Text></Pressable>
        </View>
        <View style={s.actionGroup}>
          <Pressable onPressIn={()=>control('fire',true)} onPressOut={()=>control('fire',false)} style={s.fire}><Text style={s.fireIcon}>✦</Text><Text style={s.actionLabel}>FIRE</Text></Pressable>
          <Pressable onPress={dash} style={[s.dash,!dashReady&&s.dashOff]}><Text style={s.dashIcon}>↗</Text><Text style={s.actionLabel}>DASH</Text></Pressable>
        </View>
      </View>
      <View style={s.healthLine}><Text style={s.healthLabel}>HULL</Text><View style={s.healthTrack}><View style={[s.healthFill,{width:`${hp}%`}]}/></View><Text style={s.healthPct}>{hp}%</Text><Text style={s.netStatus}>● LIVE</Text></View>
    </LinearGradient>
  );
}

const s=StyleSheet.create({
  screen:{flex:1,paddingHorizontal:14,paddingTop:8,paddingBottom:6},
  top:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:8},
  kicker:{color:C.cyan,fontSize:8,fontWeight:'900',letterSpacing:2.4},logo:{color:C.white,fontSize:34,fontWeight:'900',letterSpacing:5,lineHeight:38},logoDot:{color:C.cyan},tagline:{color:C.muted,fontSize:8,letterSpacing:2,fontWeight:'800'},
  online:{flexDirection:'row',alignItems:'center',gap:7,borderWidth:1,borderColor:'#254452',paddingHorizontal:10,paddingVertical:7,borderRadius:20},dot:{width:6,height:6,borderRadius:3,backgroundColor:C.green},onlineText:{color:C.green,fontSize:8,fontWeight:'900',letterSpacing:1.2},
  lobby:{flex:1,flexDirection:'row',gap:14,minHeight:0},hero:{flex:1,justifyContent:'center',paddingHorizontal:10},heroEyebrow:{color:C.violet,fontSize:10,fontWeight:'900',letterSpacing:3,marginBottom:10},heroTitle:{color:C.white,fontSize:36,fontWeight:'900',lineHeight:37,letterSpacing:1},heroCopy:{color:C.muted,fontSize:11,lineHeight:17,marginTop:10,maxWidth:240},
  form:{width:'35%',minWidth:190,justifyContent:'center',backgroundColor:'#111A2A',borderColor:C.line,borderWidth:1,borderRadius:15,padding:13},label:{color:C.muted,fontSize:8,fontWeight:'900',letterSpacing:1.8,marginBottom:6},input:{height:40,borderRadius:8,borderWidth:1,borderColor:C.line,backgroundColor:'#0A1220',color:C.white,paddingHorizontal:11,fontSize:12,fontWeight:'800',letterSpacing:1},primary:{marginTop:9,borderRadius:9,overflow:'hidden'},primaryFill:{height:42,alignItems:'center',justifyContent:'center'},primaryText:{color:'#06121B',fontSize:11,fontWeight:'900',letterSpacing:1.2},pressed:{opacity:.75},disabled:{opacity:.45},joinRow:{flexDirection:'row',gap:7,marginTop:8},codeInput:{flex:1,minWidth:0},joinButton:{height:40,paddingHorizontal:17,justifyContent:'center',alignItems:'center',backgroundColor:'#202C40',borderRadius:8,borderWidth:1,borderColor:'#3A4D68'},joinText:{color:C.white,fontSize:10,fontWeight:'900',letterSpacing:1.2},error:{color:C.red,fontSize:9,marginTop:7,fontWeight:'800'},
  board:{width:'24%',minWidth:140,justifyContent:'center',backgroundColor:'#0D1421',borderColor:C.line,borderWidth:1,borderRadius:15,padding:12},boardHead:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:10},boardTitle:{color:C.white,fontSize:9,fontWeight:'900',letterSpacing:1.4},refresh:{color:C.cyan,fontSize:8,fontWeight:'900'},rankRow:{flexDirection:'row',alignItems:'center',paddingVertical:7,borderTopWidth:1,borderTopColor:'#1B2A3D'},rank:{color:C.violet,fontSize:9,fontWeight:'900',width:22},rankName:{color:C.white,fontSize:10,fontWeight:'800',flex:1},rankScore:{color:C.cyan,fontSize:9,fontWeight:'900'},empty:{color:C.muted,fontSize:10,lineHeight:15},
  footer:{height:17,flexDirection:'row',justifyContent:'space-between',alignItems:'flex-end'},footerText:{color:'#52627A',fontSize:7,fontWeight:'900',letterSpacing:1.2},
  gameTop:{height:44,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},gameBrand:{color:C.white,fontSize:20,fontWeight:'900',letterSpacing:3},roomLabel:{color:C.muted,fontSize:7,letterSpacing:1.4,fontWeight:'800'},stat:{alignItems:'center',minWidth:38},statValue:{color:C.white,fontSize:15,fontWeight:'900'},statLabel:{color:C.muted,fontSize:7,letterSpacing:1,fontWeight:'800'},leave:{paddingHorizontal:13,paddingVertical:8,borderRadius:8,borderWidth:1,borderColor:'#633347'},leaveText:{color:C.pink,fontSize:9,fontWeight:'900',letterSpacing:1},
  arena:{alignSelf:'center',borderRadius:13,overflow:'hidden',borderWidth:1,borderColor:'#2B4760',backgroundColor:'#0A1321'},gridLines:{...StyleSheet.absoluteFillObject,opacity:.5,backgroundColor:'transparent',borderWidth:1,borderColor:'#162A40'},core:{position:'absolute',width:72,height:72,borderRadius:36,borderWidth:1,borderColor:'#35617B',backgroundColor:'#11263A',opacity:.7},coreRing:{position:'absolute',width:116,height:116,borderRadius:58,borderWidth:1,borderColor:'#1E3D55'},pilot:{position:'absolute',width:22,height:22,borderRadius:11,borderWidth:2,borderColor:'#E7F8FF',alignItems:'center',justifyContent:'center',shadowOpacity:.8,shadowRadius:9,elevation:5},pilotLabel:{position:'absolute',top:23,color:C.white,fontSize:7,fontWeight:'900',backgroundColor:'#07101E',paddingHorizontal:4,borderRadius:3,overflow:'hidden'},bullet:{position:'absolute',width:6,height:6,borderRadius:3,backgroundColor:C.cyan,shadowColor:C.cyan,shadowOpacity:1,shadowRadius:7,elevation:4},localPilot:{position:'absolute',width:24,height:24,borderRadius:12,backgroundColor:C.cyan,borderWidth:2,borderColor:'#E9FDFF',alignItems:'center',justifyContent:'center',shadowColor:C.cyan,shadowOpacity:1,shadowRadius:13,elevation:8},localCore:{width:6,height:6,borderRadius:3,backgroundColor:'#06202B'},localGlow:{position:'absolute',width:34,height:34,borderRadius:17,borderWidth:1,borderColor:'#6DEEFF',opacity:.5},youLabel:{position:'absolute',top:25,color:C.cyan,fontSize:7,fontWeight:'900',letterSpacing:1},arenaHint:{position:'absolute',bottom:7,left:9},arenaHintText:{color:'#617D98',fontSize:7,fontWeight:'900',letterSpacing:1.3},
  controls:{flex:1,minHeight:75,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:8},dpad:{width:126,height:88,position:'relative'},padButton:{position:'absolute',width:38,height:28,backgroundColor:'#17263A',borderRadius:7,borderWidth:1,borderColor:'#30465F',alignItems:'center',justifyContent:'center'},padUp:{left:44,top:0},padDown:{left:44,bottom:0},padLeft:{left:2,top:30},padRight:{right:2,top:30},padText:{color:'#A9C4DA',fontSize:13,fontWeight:'900'},padCenter:{position:'absolute',left:45,top:31,width:36,height:26,alignItems:'center',justifyContent:'center'},padCenterDot:{width:8,height:8,borderRadius:4,backgroundColor:'#304B68'},
  actionGroup:{flexDirection:'row',alignItems:'center',gap:12},fire:{width:66,height:66,borderRadius:33,backgroundColor:'#17364A',borderWidth:2,borderColor:C.cyan,alignItems:'center',justifyContent:'center',shadowColor:C.cyan,shadowOpacity:.4,shadowRadius:9},fireIcon:{color:C.cyan,fontSize:24,lineHeight:27},dash:{width:54,height:54,borderRadius:27,backgroundColor:'#2A2148',borderWidth:1,borderColor:C.violet,alignItems:'center',justifyContent:'center'},dashOff:{opacity:.35},dashIcon:{color:'#C7B9FF',fontSize:19,lineHeight:21},actionLabel:{color:C.white,fontSize:7,fontWeight:'900',letterSpacing:1},
  healthLine:{height:19,flexDirection:'row',alignItems:'center',gap:8},healthLabel:{color:C.muted,fontSize:7,fontWeight:'900',letterSpacing:1},healthTrack:{height:5,flex:1,backgroundColor:'#202B3C',borderRadius:4,overflow:'hidden'},healthFill:{height:5,backgroundColor:C.green,borderRadius:4},healthPct:{color:C.green,fontSize:8,fontWeight:'900',width:25},netStatus:{color:C.green,fontSize:8,fontWeight:'900',letterSpacing:1}
});
