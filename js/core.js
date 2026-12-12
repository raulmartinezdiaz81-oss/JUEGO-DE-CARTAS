"use strict";
/* ================= utilidades ================= */
const $=s=>document.querySelector(s);
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const rnd=n=>Math.floor(Math.random()*n);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

/* sonido opcional */
let soundOn=true,audioCtx=null;
let difficulty="normal";
const AI_MISTAKE={tranquilo:.38,normal:.14,fuerte:0};
function aiSlips(){return Math.random()<(AI_MISTAKE[difficulty]||0)}
function beep(freq,dur,type,vol,when){
  if(!soundOn||typeof window==="undefined")return;
  try{
    audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();
    if(audioCtx.state==="suspended")audioCtx.resume();
    const t=audioCtx.currentTime+(when||0),o=audioCtx.createOscillator(),g=audioCtx.createGain();
    o.type=type||"sine";o.frequency.value=freq;
    g.gain.setValueAtTime(vol||.08,t);g.gain.exponentialRampToValueAtTime(.0001,t+(dur||.12));
    o.connect(g).connect(audioCtx.destination);o.start(t);o.stop(t+(dur||.12)+.02);
  }catch(e){}
}
const sfx={
  play(){ /* golpe seco de carta sobre el tapete */
    if(soundOn){try{
      audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();
      if(audioCtx.state==="suspended")audioCtx.resume();
      const len=audioCtx.sampleRate*.07,buf=audioCtx.createBuffer(1,len,audioCtx.sampleRate),d=buf.getChannelData(0);
      for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);
      const src=audioCtx.createBufferSource();src.buffer=buf;
      const f=audioCtx.createBiquadFilter();f.type="bandpass";f.frequency.value=1800;
      const g=audioCtx.createGain();g.gain.value=.5;
      src.connect(f).connect(g).connect(audioCtx.destination);src.start();
    }catch(e){}}
    beep(300,.07,"triangle",.05);
  },
  draw(){beep(340,.08,"sine",.06)},
  win(){[523,659,784,1047].forEach((f,i)=>beep(f,.22,"triangle",.09,i*.13))},
  lose(){[392,330,262].forEach((f,i)=>beep(f,.25,"sine",.08,i*.16))},
  shout(){beep(880,.16,"square",.05);beep(1175,.2,"square",.05,.12)},
  bad(){beep(180,.16,"sawtooth",.05)}
};
function shout(word){
  if(typeof document==="undefined")return;
  const el=$("#shout");$("#shout-word").textContent=word;el.classList.add("show");sfx.shout();
  clearTimeout(shout._t);shout._t=setTimeout(()=>el.classList.remove("show"),1250);
}

/* ================= baraja española (40) ================= */
const SUITS=["oros","copas","espadas","bastos"];
const SUIT_NAME={oros:"Oros",copas:"Copas",espadas:"Espadas",bastos:"Bastos"};
const SUIT_COLOR={oros:"#b97e04",copas:"#a93226",espadas:"#24507e",bastos:"#2e6b34"};
const RANKS=[1,2,3,4,5,6,7,10,11,12];               /* sin 8 ni 9: tras el 7 va la Sota */
const seqOf=r=>RANKS.indexOf(r);
const rankLabel=r=>r===1?"As":r===10?"Sota":r===11?"Caballo":r===12?"Rey":String(r);
const cardName=c=>rankLabel(c.r)+" de "+SUIT_NAME[c.s].toLowerCase();
function spanishDeck(){
  const d=[];for(const s of SUITS)for(const r of RANKS)d.push({s,r,id:s+"-"+r});
  return shuffle(d);
}
const BRISCA_PTS={1:11,3:10,12:4,11:3,10:2};
const briscaPts=c=>BRISCA_PTS[c.r]||0;
const STRENGTH={1:10,3:9,12:8,11:7,10:6,7:5,6:4,5:3,4:2,2:1};
const escobaVal=c=>c.r<=7?c.r:c.r-2;                 /* Sota 8, Caballo 9, Rey 10 */
const chinchonVal=c=>Math.min(c.r,10);               /* figuras valen 10 */
const piramideVal=c=>c.r;                            /* Sota 10, Caballo 11, Rey 12 */

/* símbolos de palo en SVG */
function suitSVG(s){
  if(s==="oros")return '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" fill="#f2b705" stroke="#a86e02" stroke-width="6"/><circle cx="50" cy="50" r="30" fill="#ffd94d" stroke="#c98d06" stroke-width="3"/><path d="M50 30l6 13 14 2-10 10 2 14-12-7-12 7 2-14-10-10 14-2z" fill="#c98d06"/></svg>';
  if(s==="copas")return '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M22 14h56c0 26-11 40-28 40S22 40 22 14z" fill="#d9a441" stroke="#8a5a08" stroke-width="4"/><path d="M22 24c-9 1-13 8-9 15 3 6 10 8 15 5M78 24c9 1 13 8 9 15-3 6-10 8-15 5" fill="none" stroke="#8a5a08" stroke-width="5"/><rect x="45" y="54" width="10" height="18" fill="#b97e04"/><path d="M30 86h40l-5-12H35z" fill="#d9a441" stroke="#8a5a08" stroke-width="4"/><circle cx="50" cy="33" r="7" fill="#a93226"/></svg>';
  if(s==="espadas")return '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4l7 14v44H43V18z" fill="#cfdbe8" stroke="#24507e" stroke-width="4"/><path d="M50 10v50" stroke="#7d99b5" stroke-width="3"/><rect x="28" y="62" width="44" height="9" rx="4" fill="#d9a441" stroke="#8a5a08" stroke-width="3"/><rect x="45" y="71" width="10" height="16" rx="3" fill="#5d4037"/><circle cx="50" cy="92" r="6" fill="#d9a441" stroke="#8a5a08" stroke-width="3"/></svg>';
  return '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M42 96c-4-30-2-58 6-84 2-6 12-6 14 1 6 24 4 54-2 83z" fill="#7a4a21" stroke="#4c2c10" stroke-width="4"/><circle cx="47" cy="34" r="5" fill="#4c2c10"/><circle cx="57" cy="52" r="5" fill="#4c2c10"/><circle cx="48" cy="70" r="5" fill="#4c2c10"/><path d="M52 12c8-8 20-8 26-2-6 8-16 11-26 8z" fill="#2e6b34"/></svg>';
}
const PIP_POS={
  1:[[50,50]],2:[[50,24],[50,76]],3:[[50,22],[50,50],[50,78]],
  4:[[30,24],[70,24],[30,76],[70,76]],
  5:[[30,22],[70,22],[50,50],[30,78],[70,78]],
  6:[[30,20],[70,20],[30,50],[70,50],[30,80],[70,80]],
  7:[[30,18],[70,18],[50,34],[30,52],[70,52],[30,82],[70,82]]
};
function figureSVG(c){
  const col=SUIT_COLOR[c.s];
  if(c.r===10) /* Sota: paje de pie con el palo */
    return '<svg viewBox="0 0 100 110" aria-hidden="true">'
      +'<circle cx="42" cy="22" r="13" fill="#f2c79b" stroke="#8a5a33" stroke-width="2.5"/>'
      +'<path d="M28 16q14-14 28 0l-3-9H31z" fill="'+col+'"/>'
      +'<path d="M28 40q14-8 28 0l5 38H23z" fill="'+col+'"/>'
      +'<path d="M42 40v38" stroke="rgba(255,255,255,.55)" stroke-width="4"/>'
      +'<path d="M56 46l16 12M28 46L14 60" stroke="#f2c79b" stroke-width="8" stroke-linecap="round"/>'
      +'<path d="M31 78l-3 26M53 78l3 26" stroke="#33404f" stroke-width="9" stroke-linecap="round"/>'
      +'<g transform="translate(62,52) scale(.34)">'+suitSVG(c.s).replace(/<\/?svg[^>]*>/g,"")+'</g></svg>';
  if(c.r===11) /* Caballo: jinete a caballo */
    return '<svg viewBox="0 0 100 110" aria-hidden="true">'
      +'<path d="M14 78q-4-26 14-34l18-8 8-16 10 4-4 14q22 2 28 16 4 12-4 24l-8-2q2-10-4-16H38q-8 8-8 18z" fill="#8a5a33"/>'
      +'<path d="M54 20l6-12 6 10-4 10z" fill="#6e4525"/><circle cx="60" cy="30" r="3" fill="#241608"/>'
      +'<path d="M20 96l4-18M78 96l-4-18" stroke="#6e4525" stroke-width="8" stroke-linecap="round"/>'
      +'<circle cx="42" cy="16" r="10" fill="#f2c79b" stroke="#8a5a33" stroke-width="2.5"/>'
      +'<path d="M31 12q11-11 22 0l-2-7H33z" fill="'+col+'"/>'
      +'<path d="M33 28q9-5 18 0l3 22H30z" fill="'+col+'"/>'
      +'<path d="M51 34l14 8" stroke="#f2c79b" stroke-width="7" stroke-linecap="round"/>'
      +'<g transform="translate(64,30) scale(.32)">'+suitSVG(c.s).replace(/<\/?svg[^>]*>/g,"")+'</g></svg>';
  /* Rey: corona, barba y manto */
  return '<svg viewBox="0 0 100 110" aria-hidden="true">'
    +'<path d="M26 34l4-20 12 12 8-16 8 16 12-12 4 20z" fill="#f2b705" stroke="#a86e02" stroke-width="3"/>'
    +'<circle cx="50" cy="46" r="15" fill="#f2c79b" stroke="#8a5a33" stroke-width="2.5"/>'
    +'<path d="M37 52q13 26 26 0l-4 22q-9 6-18 0z" fill="#e8e2d4"/>'
    +'<circle cx="44" cy="44" r="2.4" fill="#241608"/><circle cx="56" cy="44" r="2.4" fill="#241608"/>'
    +'<path d="M22 104q4-30 28-32 24 2 28 32z" fill="'+col+'"/>'
    +'<path d="M50 74v30" stroke="#f2b705" stroke-width="5"/>'
    +'<g transform="translate(66,66) scale(.3)">'+suitSVG(c.s).replace(/<\/?svg[^>]*>/g,"")+'</g></svg>';
}
/* carta española: opts {cls,onclick,aria,faceDown} */
function cardHTML(c,opts){
  opts=opts||{};
  const cls="card "+(c?"suit-"+c.s+" ":"")+(opts.cls||"");
  const tag=opts.onclick?"button":"div";
  const attrs=(opts.onclick?' type="button" onclick="'+opts.onclick+'"':"")
    +' class="'+cls+'" role="img" aria-label="'+esc(opts.aria||(c?cardName(c):"carta"))+'"'
    +(opts.style?' style="'+opts.style+'"':"");
  if(opts.faceDown||!c)return "<"+tag+attrs.replace(cls,cls+" back"+(opts.blue?" blue":""))+"></"+tag+">";
  const corner='<span class="corner"><span class="num">'+c.r+'</span>'+suitSVG(c.s)+'</span>'
    +'<span class="corner br"><span class="num">'+c.r+'</span>'+suitSVG(c.s)+'</span>';
  let body;
  if(c.r>=10){
    body='<span class="fig">'+figureSVG(c)+'<span class="fig-name">'+rankLabel(c.r).toUpperCase()+'</span></span>';
  }else{
    body=PIP_POS[c.r].map(p=>'<span class="pip'+(c.r===1?" big":"")+'" style="left:'+p[0]+'%;top:'+p[1]+'%">'+suitSVG(c.s)+'</span>').join("");
  }
  return "<"+tag+attrs+">"+corner+body+"</"+tag+">";
}
function emptySlotHTML(label,cls,onclick){
  const tag=onclick?"button":"div";
  return "<"+tag+(onclick?' type="button" onclick="'+onclick+'"':"")+' class="card empty-slot '+(cls||"")+'" aria-label="'+esc(label||"hueco vacío")+'">'+esc(label||"")+"</"+tag+">";
}


/* ================= UNO (108 cartas) ================= */
const UNO_COLORS=["rojo","azul","verde","amarillo"];
const UNO_COLOR_HEX={rojo:"#d72600",azul:"#0956bf",verde:"#379711",amarillo:"#e8a100"};
function unoDeck(){
  const d=[];let n=0;
  for(const col of UNO_COLORS){
    d.push({color:col,kind:"num",value:0,id:"uno-"+(n++)});
    for(let v=1;v<=9;v++)for(let k=0;k<2;k++)d.push({color:col,kind:"num",value:v,id:"uno-"+(n++)});
    for(const kind of ["salta","reversa","mas2"])for(let k=0;k<2;k++)d.push({color:col,kind,id:"uno-"+(n++)});
  }
  for(let k=0;k<4;k++)d.push({color:"comodin",kind:"comodin",id:"uno-"+(n++)});
  for(let k=0;k<4;k++)d.push({color:"comodin",kind:"mas4",id:"uno-"+(n++)});
  return shuffle(d);
}
const unoName=c=>c.kind==="num"?c.value+" "+c.color:c.kind==="salta"?"Salta "+c.color:c.kind==="reversa"?"Reversa "+c.color:c.kind==="mas2"?"+2 "+c.color:c.kind==="comodin"?"Comodín":"+4";
const unoPoints=c=>c.kind==="num"?c.value:(c.kind==="comodin"||c.kind==="mas4")?50:20;
function unoSymbol(c,big){
  if(c.kind==="num")return String(c.value);
  if(c.kind==="mas2")return "+2";
  if(c.kind==="mas4")return "+4";
  if(c.kind==="salta")return '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="36" fill="none" stroke="currentColor" stroke-width="13"/><path d="M25 75L75 25" stroke="currentColor" stroke-width="13"/></svg>';
  if(c.kind==="reversa")return '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M28 34h44M60 18l16 16-16 16M72 68H28M40 52L24 68l16 16" fill="none" stroke="currentColor" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  return "";
}
function unoCardHTML(c,opts){
  opts=opts||{};
  const cls="card uno "+(c?c.color:"")+" "+(opts.cls||"");
  const tag=opts.onclick?"button":"div";
  const attrs=(opts.onclick?' type="button" onclick="'+opts.onclick+'"':"")
    +' class="'+cls+'" role="img" aria-label="'+esc(opts.aria||(c?unoName(c):"carta"))+'"'
    +(opts.style?' style="'+opts.style+'"':"");
  if(opts.faceDown||!c)return "<"+tag+attrs.replace("card uno","card back blue")+'><span class="center" style="color:#fff;font-size:calc(var(--w)*.3)">UNO</span></'+tag+">";
  const cornerTxt=c.kind==="num"?c.value:c.kind==="mas2"?"+2":c.kind==="mas4"?"+4":c.kind==="salta"?"⊘":c.kind==="reversa"?"⇄":"★";
  const corner='<span class="corner"><span class="num">'+cornerTxt+'</span></span>'
    +'<span class="corner br"><span class="num">'+cornerTxt+'</span></span>';
  let center;
  if(c.kind==="comodin")center='<span class="wild-quad"></span>';
  else if(c.kind==="mas4")center='<span class="wild-quad"></span><span class="center on-wild">+4</span>';
  else center='<span class="oval"></span><span class="center">'+unoSymbol(c)+'</span>';
  return "<"+tag+attrs+">"+corner+center+"</"+tag+">";
}
/* ¿puede jugarse? +4 solo sin carta del color activo */
function unoPlayable(card,top,activeColor,hand){
  if(card.kind==="comodin")return true;
  if(card.kind==="mas4")return !hand.some(c=>c.color===activeColor);
  if(card.color===activeColor)return true;
  if(card.kind==="num"&&top.kind==="num"&&card.value===top.value)return true;
  if(card.kind!=="num"&&card.kind===top.kind)return true;
  return false;
}
function unoAIChoose(hand,top,activeColor,nextHandSize){
  const opts=hand.map((c,i)=>({c,i})).filter(x=>unoPlayable(x.c,top,activeColor,hand));
  if(!opts.length)return -1;
  if(aiSlips()&&opts.length>1)return opts[rnd(opts.length)].i;
  const score=x=>{
    let s=unoPoints(x.c);
    if(x.c.kind==="mas4")s=nextHandSize<=2?95:8;          /* guardar el +4 salvo urgencia */
    else if(x.c.kind==="comodin")s=nextHandSize<=2?70:12;
    else if(x.c.kind==="mas2"||x.c.kind==="salta")s+=nextHandSize<=3?40:14;
    else if(x.c.kind==="reversa")s+=10;
    if(x.c.color===activeColor)s+=4;
    return s;
  };
  opts.sort((a,b)=>score(b)-score(a));
  return opts[0].i;
}
function unoBestColor(hand){
  let best="rojo",n=-1;
  for(const col of UNO_COLORS){const k=hand.filter(c=>c.color===col).length;if(k>n){n=k;best=col}}
  return best;
}

/* ================= lógica de bazas (Brisca / Julepe) ================= */
/* trick: [{p,card}] en orden de juego. Devuelve índice dentro de trick del ganador */
function trickWinnerIdx(trick,trumpSuit){
  const lead=trick[0].card.s;let best=0;
  const cat=c=>c.s===trumpSuit?2:c.s===lead?1:0;
  for(let i=1;i<trick.length;i++){
    const a=trick[i].card,b=trick[best].card;
    if(cat(a)>cat(b)||(cat(a)===cat(b)&&STRENGTH[a.r]>STRENGTH[b.r]))best=i;
  }
  return best;
}
/* cartas legales: si mustFollow, asistir al palo y montar si se puede;
   sin palo, triunfar si se puede (y montar el triunfo si se puede) */
function legalTrickCards(hand,trick,trumpSuit,mustFollow){
  if(!trick.length||!mustFollow)return hand.slice();
  const lead=trick[0].card.s;
  const winCard=trick[trickWinnerIdx(trick,trumpSuit)].card;
  const follow=hand.filter(c=>c.s===lead);
  if(follow.length){
    if(winCard.s===lead){
      const beat=follow.filter(c=>STRENGTH[c.r]>STRENGTH[winCard.r]);
      if(beat.length)return beat;
    }
    return follow;
  }
  const trumps=hand.filter(c=>c.s===trumpSuit);
  if(trumps.length){
    if(winCard.s===trumpSuit){
      const beat=trumps.filter(c=>STRENGTH[c.r]>STRENGTH[winCard.r]);
      if(beat.length)return beat;
    }
    return trumps;
  }
  return hand.slice();
}
/* IA de bazas: caza tantos, guarda triunfos y ases/treses */
function trickAIChoose(hand,trick,trumpSuit,mustFollow,opts){
  opts=opts||{};
  const legal=legalTrickCards(hand,trick,trumpSuit,mustFollow);
  if(aiSlips()&&legal.length>1)return hand.indexOf(legal[rnd(legal.length)]);
  const inLegal=c=>legal.includes(c);
  const trickPts=trick.reduce((a,t)=>a+briscaPts(t.card),0);
  const isLast=opts.playersInTrick?trick.length===opts.playersInTrick-1:false;
  const desperado=opts.mustWinTrick; /* julepe sin baza todavía */
  const cost=c=>briscaPts(c)*2+(c.s===trumpSuit?14:0)+STRENGTH[c.r]*.7;
  if(!trick.length){
    /* salir: carta baja sin tantos y sin triunfo; si solo quedan triunfos, el menor */
    const sorted=legal.slice().sort((a,b)=>cost(a)-cost(b));
    const safe=sorted.find(c=>c.s!==trumpSuit&&briscaPts(c)===0);
    return hand.indexOf(safe||sorted[0]);
  }
  const winIdx=trickWinnerIdx(trick,trumpSuit);
  const winCard=trick[winIdx].card;
  const wouldWin=c=>{
    const t=trick.concat([{p:-1,card:c}]);
    return trickWinnerIdx(t,trumpSuit)===t.length-1;
  };
  const winners=legal.filter(wouldWin).sort((a,b)=>cost(a)-cost(b));
  const wantWin=desperado||trickPts>=10||(isLast&&trickPts>=4)||(trickPts>=2&&winners.length&&cost(winners[0])<=8);
  if(winners.length&&wantWin){
    /* no malgastar el As/Tres de triunfo por una baza pobre si quedan cartas */
    const w=winners[0];
    if(!(w.s===trumpSuit&&briscaPts(w)>=10&&trickPts<14&&hand.length>2&&!desperado))return hand.indexOf(w);
  }
  if(winners.length&&isLast&&trickPts>0&&cost(winners[0])<=20)return hand.indexOf(winners[0]);
  /* soltar lo que menos duele: sin tantos, sin triunfo, valor bajo; guardar parejas de cante */
  const pairSuits=new Set();
  for(const s of SUITS)if(hand.some(c=>c.s===s&&c.r===12)&&hand.some(c=>c.s===s&&c.r===11))pairSuits.add(s);
  const dumpScore=c=>{
    let s=cost(c);
    if(pairSuits.has(c.s)&&(c.r===12||c.r===11))s+=30;
    if(c.s===trumpSuit)s+=18;
    return s;
  };
  const sorted=legal.slice().sort((a,b)=>dumpScore(a)-dumpScore(b));
  return hand.indexOf(sorted[0]);
}

/* ================= Escoba: subconjuntos que suman 15 ================= */
function captureSubsets(table,value){
  const need=15-value,out=[];
  const rec=(start,chosen,sum)=>{
    if(sum===need){if(chosen.length)out.push(chosen.slice());return}
    if(sum>need)return;
    for(let i=start;i<table.length;i++){chosen.push(table[i]);rec(i+1,chosen,sum+escobaVal(table[i]));chosen.pop()}
  };
  rec(0,[],0);
  return out;
}
function escobaCaptureScore(subset,tableLen){
  let s=subset.length*3;
  if(subset.length===tableLen)s+=100;                              /* escoba */
  if(subset.some(c=>c.s==="oros"&&c.r===7))s+=40;                  /* siete de oros */
  s+=subset.filter(c=>c.s==="oros").length*9;
  s+=subset.filter(c=>c.r===7).length*5;
  return s;
}
function escobaAIChoose(hand,table){
  if(aiSlips()){
    const i=rnd(hand.length),subs=captureSubsets(table,escobaVal(hand[i]));
    return {i,subset:subs.length?subs[rnd(subs.length)]:null};
  }
  let best=null;
  hand.forEach((card,i)=>{
    for(const sub of captureSubsets(table,escobaVal(card))){
      const s=escobaCaptureScore(sub,table.length)+(card.s==="oros"?2:0);
      if(!best||s>best.s)best={i,subset:sub,s};
    }
  });
  if(best)return best;
  /* soltar: evitar dejar un 15 fácil al rival, no soltar oros ni sietes */
  let bestDrop=null;
  hand.forEach((card,i)=>{
    const newTable=table.concat([card]);
    let risk=0;
    for(let v=1;v<=10;v++)if(captureSubsets(newTable,v).length)risk++;
    let s=risk*10+escobaVal(card);
    if(card.s==="oros")s+=25;
    if(card.r===7)s+=18;
    if(card.s==="oros"&&card.r===7)s+=100;
    if(!bestDrop||s<bestDrop.s)bestDrop={i,subset:null,s};
  });
  return bestDrop;
}

/* ================= Chinchón: evaluación óptima ================= */
function chinchonMelds(hand){
  const melds=[];
  for(const r of RANKS){
    const same=hand.filter(c=>c.r===r);
    if(same.length>=3){
      melds.push(same.slice(0,3));
      if(same.length===4){melds.push(same.slice());melds.push(same.slice(1));melds.push([same[0],same[1],same[3]]);melds.push([same[0],same[2],same[3]])}
    }
  }
  for(const s of SUITS){
    const cards=hand.filter(c=>c.s===s).sort((a,b)=>seqOf(a.r)-seqOf(b.r));
    for(let i=0;i<cards.length;i++){
      const run=[cards[i]];
      for(let j=i+1;j<cards.length;j++){
        if(seqOf(cards[j].r)===seqOf(run[run.length-1].r)+1){run.push(cards[j]);if(run.length>=3)melds.push(run.slice())}
        else break;
      }
    }
  }
  return melds;
}
/* busca la combinación de juegos que minimiza los puntos sueltos (no voraz) */
function chinchonEval(hand){
  const melds=chinchonMelds(hand);
  let best={loose:hand.reduce((a,c)=>a+chinchonVal(c),0),melds:[]};
  const rec=(idx,used,chosen)=>{
    const loose=hand.filter(c=>!used.has(c.id)).reduce((a,c)=>a+chinchonVal(c),0);
    if(loose<best.loose)best={loose,melds:chosen.slice()};
    for(let i=idx;i<melds.length;i++){
      if(melds[i].some(c=>used.has(c.id)))continue;
      melds[i].forEach(c=>used.add(c.id));chosen.push(melds[i]);
      rec(i+1,used,chosen);
      chosen.pop();melds[i].forEach(c=>used.delete(c.id));
    }
  };
  rec(0,new Set(),[]);
  const meldIds=new Set();best.melds.forEach(m=>m.forEach(c=>meldIds.add(c.id)));
  best.looseCards=hand.filter(c=>!meldIds.has(c.id));
  best.meldIds=meldIds;
  return best;
}
const isChinchon=hand=>hand.length===7&&hand.every(c=>c.s===hand[0].s)
  &&hand.map(c=>seqOf(c.r)).sort((a,b)=>a-b).every((v,i,a)=>i===0||v===a[i-1]+1);
/* mejor descarte IA: minimiza sueltos tras descartar (sin descartar la prohibida) */
function chinchonPotential(hand){
  let pot=0;
  for(const r of RANKS){const n=hand.filter(c=>c.r===r).length;if(n===2)pot+=2}
  for(const s of SUITS){
    const seqs=hand.filter(c=>c.s===s).map(c=>seqOf(c.r)).sort((a,b)=>a-b);
    for(let i=1;i<seqs.length;i++)if(seqs[i]===seqs[i-1]+1)pot+=2;
  }
  return pot;
}
function chinchonBestDiscard(hand,forbiddenId){
  let best=null;
  hand.forEach((card,i)=>{
    if(card.id===forbiddenId)return;
    const rest=hand.filter((_,j)=>j!==i);
    const ev=chinchonEval(rest);
    /* minimiza sueltos, conserva parejas/escaleras en formación y suelta cartas altas */
    const s=ev.loose*10-chinchonPotential(rest)*3-chinchonVal(card)+Math.random()*2;
    if(!best||s<best.s)best={i,loose:ev.loose,s,chinchon:isChinchon(rest)};
  });
  return best;
}

/* ================= Cinquillo ================= */
function cinquilloPlayable(hand,table,firstMove){
  if(firstMove)return hand.filter(c=>c.s==="oros"&&c.r===5);
  return hand.filter(c=>{
    const t=table[c.s];
    if(!t)return c.r===5;
    return seqOf(c.r)===t.low-1||seqOf(c.r)===t.high+1;
  });
}
function cinquilloAIChoose(hand,table,firstMove){
  const opts=cinquilloPlayable(hand,table,firstMove);
  if(!opts.length)return -1;
  if(aiSlips()&&opts.length>1)return hand.indexOf(opts[rnd(opts.length)]);
  const score=c=>{
    let s=0;
    /* jugar la carta que continúa una cadena propia */
    const dir=table[c.s]?(seqOf(c.r)<table[c.s].low?-1:1):0;
    if(dir&&hand.some(x=>x.s===c.s&&seqOf(x.r)===seqOf(c.r)+dir))s+=6;
    if(c.r===5)s+=2;                       /* abrir palo nuevo con el 5 */
    s+=hand.filter(x=>x.s===c.s).length;   /* deshacerse del palo más cargado */
    return s;
  };
  opts.sort((a,b)=>score(b)-score(a));
  return hand.indexOf(opts[0]);
}

/* ================= Julepe: decisión de ir ================= */
function julepeHandStrength(hand,trumpSuit){
  let s=hand.reduce((a,c)=>a+briscaPts(c),0);
  const trumps=hand.filter(c=>c.s===trumpSuit);
  s+=trumps.length*4;
  if(trumps.some(c=>c.r===1))s+=7;
  if(trumps.some(c=>c.r===3))s+=5;
  if(hand.some(c=>c.r===1&&c.s!==trumpSuit))s+=4;
  const suits=new Set(hand.map(c=>c.s));
  if(trumps.length&&suits.size<=2)s+=4;    /* fallo para triunfar */
  return s;
}

/* ================= catálogo y reglas ================= */
const GAMES=[
  {id:"brisca",title:"Brisca",desc:"El clásico de bazas: tantos, cantos 20/40 y arrastre final con obligación de asistir.",tag:"Española 40 · vs IA",suits:"oros copas"},
  {id:"escoba",title:"La Escoba",desc:"Suma 15, limpia la mesa y caza el siete de oros. Partida a 21 puntos.",tag:"Española 40 · vs IA",suits:"oros bastos"},
  {id:"chinchon",title:"Chinchón",desc:"Liga escaleras y tríos, cierra con 5 o menos y no llegues a 100.",tag:"Española 40 · vs 2 IA",suits:"copas espadas"},
  {id:"cinquillo",title:"Cinquillo",desc:"Abre con el 5 de oros y sé el primero en quedarte sin cartas.",tag:"Española 40 · vs 3 IA",suits:"espadas bastos"},
  {id:"julepe",title:"Julepe",desc:"Cuatro cartas, Voy o Paso, y cuidado: ir y no hacer baza es julepe.",tag:"Española 40 · vs 3 IA",suits:"bastos oros"},
  {id:"uno",title:"UNO Clásico",desc:"108 cartas oficiales: saltos, reversas, +2, comodines y el grito de ¡UNO!",tag:"UNO 108 · vs 3 IA",suits:"uno"},
  {id:"klondike",title:"Solitario Klondike",desc:"Siete columnas con la baraja española: sube cada palo del As al Rey.",tag:"Española 40 · solitario",suits:"copas oros"},
  {id:"cuatroases",title:"Cuatro Ases",desc:"Cuatro columnas y las bases del As al Rey. Reparte filas cuando te atasques.",tag:"Española 40 · solitario",suits:"espadas oros"},
  {id:"piramide",title:"Pirámide Suma 12",desc:"Desmonta la pirámide sumando 12 con cartas libres. El Rey se va solo.",tag:"Española 40 · solitario",suits:"bastos copas"}
];
const RULES={
brisca:`<ul>
<li>Baraja española de 40. Tres cartas por jugador y el triunfo descubierto bajo el mazo; la última carta que se roba es el triunfo.</li>
<li>Valores: As 11, Tres 10, Rey 4, Caballo 3, Sota 2 (120 tantos en total). Orden de fuerza: As &gt; Tres &gt; Rey &gt; Caballo &gt; Sota &gt; 7 &gt; 6 &gt; 5 &gt; 4 &gt; 2.</li>
<li>Gana la baza el triunfo más alto o, si no hay triunfo, la carta más alta del palo de salida. El ganador roba primero.</li>
<li>Mientras hay mazo no hay obligación de asistir. En el arrastre final (sin mazo) hay que asistir al palo y montar si se puede; si no tienes el palo, debes triunfar si puedes.</li>
<li><b>Cantos:</b> al ganar una baza, si tienes Rey y Caballo del mismo palo cantas 20 (40 si es el palo de triunfo) y se suman a tus tantos.</li>
<li><b>Cambio del triunfo:</b> con el 7 de triunfo si el triunfo es As, Tres o figura; con el 2 de triunfo si es carta baja. Puedes cambiarlo mientras el triunfo siga bajo el mazo.</li>
<li>Gana quien más tantos sume al final. Puedes jugar contra 1 rival o contra 3.</li></ul>`,
escoba:`<ul>
<li>Baraja de 40. Tres cartas por jugador y cuatro en la mesa. Valores: Sota 8, Caballo 9, Rey 10 y el resto su número.</li>
<li>En tu turno juegas una carta: si con cartas de la mesa suma 15, te las llevas. Si puedes capturar con la carta jugada, estás obligado a capturar.</li>
<li>Si al capturar dejas la mesa limpia haces <b>escoba</b>, salvo en la última captura de la mano, que no cuenta.</li>
<li>Si las cuatro cartas iniciales suman 15, quien reparte se anota una escoba de mano (dos si suman 30) y se las lleva.</li>
<li>Se reparten tres cartas más cada vez que se acaban las manos, hasta agotar la baraja. Las cartas que queden en la mesa van al último que capturó.</li>
<li>Puntos de la mano: cada escoba vale 1; más cartas 1; más oros 1; el siete de oros 1. Si hay empate en cartas u oros, nadie se lleva ese punto.</li>
<li>Partida a 21 puntos, con manos sucesivas y marcador acumulado.</li></ul>`,
chinchon:`<ul>
<li>Baraja de 40, siete cartas por jugador. En tu turno robas del mazo o del descarte y luego descartas una carta. No puedes descartar la carta que acabas de robar del descarte.</li>
<li>Juegos válidos: tríos o cuartetos del mismo número y escaleras de tres o más del mismo palo (tras el 7 va la Sota: 7-Sota-Caballo-Rey es escalera).</li>
<li>Las figuras valen 10 puntos sueltos y el As 1. Tu mano se evalúa siempre de la forma óptima para dejar los menos puntos sueltos posibles.</li>
<li>Puedes <b>cerrar</b> al descartar si te quedan 5 puntos sueltos o menos. Quien cierra resta 5 a sus puntos sueltos; si cierra con todo ligado (0 puntos) resta 10.</li>
<li><b>Chinchón:</b> escalera de siete cartas del mismo palo gana la partida directamente.</li>
<li>Los demás suman sus puntos sueltos. Al llegar a 100 quedas eliminado; gana el último que quede en pie. Sin reenganche.</li></ul>`,
cinquillo:`<ul>
<li>Se reparten las 40 cartas entre cuatro jugadores. Empieza quien tenga el 5 de oros y está obligado a jugarlo.</li>
<li>Cada palo se construye desde el 5: hacia arriba 6, 7, Sota, Caballo, Rey y hacia abajo 4, 3, 2, As. Para abrir un palo nuevo hace falta su 5.</li>
<li>Si tienes carta válida estás obligado a jugar; solo pasa quien no puede jugar ninguna.</li>
<li>Gana la ronda quien se quede sin cartas. Los demás suman como penalización las cartas que les queden.</li>
<li>Cuando alguien llega a 30 puntos de penalización, gana la partida quien menos tenga.</li></ul>`,
julepe:`<ul>
<li>Variante del Tute con baraja de 40: cuatro cartas por jugador y triunfo descubierto. Partida a 120 puntos.</li>
<li>Por turnos cada uno canta <b>Voy</b> o <b>Paso</b>. Quien pasa no juega la mano ni suma ni resta. Si todos pasan, se repite la mano con nuevo triunfo. Si solo va uno, se lleva el bote sin jugar.</li>
<li>Obligación de asistir al palo y montar si se puede; si no tienes el palo, debes triunfar si puedes.</li>
<li>Tantos como en el Tute: As 11, Tres 10, Rey 4, Caballo 3, Sota 2, más 10 de últimas para quien gane la última baza. El bote es la suma de tantos en juego más las 10 de últimas.</li>
<li><b>Julepe:</b> quien va y no hace ninguna baza pierde el bote entero (se le resta). Quien hace baza suma los tantos que capture.</li></ul>`,
uno:`<ul>
<li>Baraja oficial de 108 cartas, siete por jugador. La primera carta del descarte manda: si es Salta, Reversa o +2, su efecto se aplica al primer jugador; si sale un +4 se devuelve y se saca otra.</li>
<li>Hay que coincidir en color, número o símbolo. El comodín vale siempre y eliges color. El <b>+4 solo puede jugarse si no tienes ninguna carta del color activo</b>.</li>
<li>Salta pierde el turno al siguiente; Reversa cambia el sentido (con dos jugadores actúa como Salta); +2 y +4 hacen robar y perder el turno. Sin acumular +2 sobre +2.</li>
<li>Si no puedes jugar, robas una carta; si encaja, puedes jugarla en el acto o pasar.</li>
<li>Al quedarte con una carta debes gritar <b>¡UNO!</b> con el botón. Si un rival te pilla sin cantar, robas 2.</li>
<li>Quien gana la ronda suma las cartas de los rivales: números su valor, acciones 20 y comodines 50. Partida a 500 puntos.</li></ul>`,
klondike:`<ul>
<li>Baraja española de 40: siete columnas de 1 a 7 cartas, solo la última descubierta, y el resto en el mazo.</li>
<li>Las bases se construyen por palo del As al Rey: As, 2, 3, 4, 5, 6, 7, Sota, Caballo, Rey.</li>
<li>En las columnas se baja en secuencia alternando grupo de palos: oros y copas forman un grupo, espadas y bastos el otro. Por ejemplo, un 6 de copas va sobre un 7 de espadas.</li>
<li>A un hueco vacío solo puede ir un Rey. Se roba de una en una y el descarte se puede reciclar.</li>
<li>Toca una carta para seleccionarla y toca el destino. Doble toque sube a la base. Tienes deshacer.</li></ul>`,
cuatroases:`<ul>
<li>Cuatro columnas y las cuatro bases por palo, del As al Rey en secuencia española (tras el 7 va la Sota).</li>
<li>Solo se mueve la carta superior de cada columna: a su base si es la siguiente de su palo, a una columna vacía, o sobre una carta del mismo palo un número mayor (un 6 de oros sobre el 7 de oros).</li>
<li>Cuando te atasques, reparte una fila nueva: una carta sobre cada columna, hasta agotar la baraja.</li>
<li>Ganas si subes las 40 cartas a las bases. Toca una carta y luego el destino; doble toque la sube a la base.</li></ul>`,
piramide:`<ul>
<li>Pirámide de cinco filas (15 cartas). Una carta está libre cuando las dos que la cubren ya se han retirado.</li>
<li>Valores: el número de la carta, Sota 10, Caballo 11 y Rey 12. Retira cartas libres (de la pirámide o la superior del descarte) que sumen exactamente 12: el Rey se va solo, As+Caballo, 2+Sota, 5+7, 6+6…</li>
<li>En la baraja de 40 no hay 8 ni 9, así que el 3 y el 4 no tienen pareja: por eso también valen los tríos que sumen 12 (3+4+5, 4+4+4…).</li>
<li>Robas del mazo al descarte y puedes darle la vuelta al descarte un máximo de dos veces.</li>
<li>Ganas si desmontas toda la pirámide.</li></ul>`
};

/* ================= armazón de la app ================= */
let G=null;               /* estado del juego actual */
let session=0;            /* invalida bucles IA al reiniciar/salir */
const alive=tok=>tok===session&&G;
function setStatus(html){if(G)G.status=html}
function render(){
  if(typeof document==="undefined")return;
  $("#app").innerHTML=G?gameShellHTML():homeHTML();
}
function homeHTML(){
  const fan=[{s:"oros",r:1},{s:"copas",r:12},{s:"espadas",r:11},{s:"bastos",r:7}]
    .map(c=>cardHTML(c)).join("");
  const tiles=GAMES.map(g=>{
    const suits=g.suits==="uno"
      ?'<span style="color:#ff8a75">●</span> <span style="color:#7db3ff">●</span> <span style="color:#8fe388">●</span> <span style="color:#ffd94d">●</span>'
      :g.suits.split(" ").map(s=>'<span style="display:inline-block;width:22px;height:22px;vertical-align:-4px">'+suitSVG(s)+"</span>").join(" ");
    return '<button type="button" class="tile'+(g.id==="uno"?" uno":"")+'" onclick="App.open(\''+g.id+'\')">'
      +'<span class="suits">'+suits+'</span><h3>'+g.title+'</h3><p>'+g.desc+'</p>'
      +'<span class="tag">'+g.tag+'</span></button>';
  }).join("");
  return '<section class="hero"><div class="hero-text">'
    +'<h1>La mesa está <em>servida</em></h1>'
    +'<p>Nueve juegos con baraja española de verdad y reglas oficiales, como en la mesa de casa: ninguna carta viene marcada ni nadie te dice cuál echar. La levantas tú, la piensas y la juegas tú.</p></div>'
    +'<div class="fan" aria-hidden="true">'+fan+'</div></section>'
    +'<div class="difficulty"><span class="lbl">Rivales:</span>'
    +[["tranquilo","Tranquilos"],["normal","Normales"],["fuerte","Fuertes"]].map(d=>
      '<button type="button" class="btn'+(difficulty===d[0]?" on":"")+'" onclick="App.setDifficulty(\''+d[0]+'\')">'+d[1]+"</button>").join("")
    +'<span class="lbl" style="font-weight:600">los tranquilos se despistan a veces; los fuertes no perdonan</span></div>'
    +'<div class="tiles">'+tiles+'</div>'
    +'<p class="home-note">Toca una carta de tu mano para levantarla y vuelve a tocarla (o pulsa el botón) para echarla; si te arrepientes, toca otra. Cada juego trae sus reglas dentro, marcador y reinicio.</p>';
}
function gameShellHTML(){
  const meta=GAMES.find(g=>g.id===G.type);
  return '<div class="topbar">'
    +'<button type="button" class="btn icon-btn" aria-label="Volver a los juegos" onclick="App.home()">←</button>'
    +'<h2>'+meta.title+'</h2>'
    +'<button type="button" class="btn" onclick="App.rules()">Reglas</button>'
    +'<button type="button" class="btn icon-btn" aria-label="Sonido" onclick="App.toggleSound()">'+(soundOn?"🔊":"🔇")+'</button>'
    +'<button type="button" class="btn primary" onclick="App.restart()">Reiniciar</button>'
    +'</div>'
    +'<div class="scoreboard">'+(["klondike","cuatroases","piramide"].includes(G.type)?"":'<span class="score-chip">Rivales <b>'+difficulty+'</b></span>')+G.scoreboardHTML()+'</div>'
    +'<div class="status" role="status">'+G.status+'</div>'
    +G.bodyHTML();
}
function showModal(html){$("#modal-root").innerHTML='<div class="modal-bg" onclick="if(event.target===this)App.closeModal()"><div class="modal" role="dialog" aria-modal="true">'+html+'</div></div>'}
function closeModal(){$("#modal-root").innerHTML=""}
function resultModal(title,lines,buttons){
  G.resultButtons=buttons;
  showModal("<h2>"+title+'</h2><div class="result-lines">'+lines+"</div>"
    +'<div class="actions">'+buttons.map((b,i)=>'<button type="button" class="btn '+(b.cls||"primary")+' big" onclick="App.resultAction('+i+')">'+b.label+"</button>").join("")+"</div>");
}
const resultRows=rows=>rows.map(r=>'<div class="row"><span>'+r[0]+"</span><b>"+r[1]+"</b></div>").join("");

/* piezas comunes de mesa */
function oppHTML(p,active,extra){
  const backs=Array.from({length:Math.min(p.hand.length,10)},()=>cardHTML(null,{faceDown:true,blue:p.blue})).join("");
  return '<div class="opp'+(active?" active":"")+'"><div class="avatar" aria-hidden="true">'+esc(p.name.charAt(0))+"</div>"
    +'<div class="who">'+esc(p.name)
    +(p.score!==undefined?' · <span class="pts">'+p.score+"</span>":"")+"</div>"
    +'<div class="backs">'+(backs||'<span class="meta">sin cartas</span>')+"</div>"
    +'<div class="meta">'+p.hand.length+" carta"+(p.hand.length===1?"":"s")+(extra?" · "+extra:"")+"</div></div>";
}
function opponentsHTML(players,turn,extraFn){
  return '<div class="opponents">'+players.slice(1).map((p,i)=>oppHTML(p,turn===i+1,extraFn?extraFn(p,i+1):"")).join("")+"</div>";
}
function handHTML(cards,opts){
  opts=opts||{};
  const n=cards.length,mid=(n-1)/2;
  const inner=cards.map((c,i)=>{
    const selected=opts.selectedIdx===i||(opts.selected&&opts.selected.includes(c.id));
    const rot=(i-mid)*(n>7?1.9:4.4),dy=Math.abs(i-mid)*2.4;
    const click=opts.onclick?'App.'+opts.onclick+"("+i+")":null;
    const style="--rot:"+rot.toFixed(1)+"deg;--dy:"+dy.toFixed(1)+"px;z-index:"+(selected?40:i+1);
    return opts.uno?unoCardHTML(c,{cls:selected?"selected":"",onclick:click,style:style})
                   :cardHTML(c,{cls:selected?"selected":"",onclick:click,style:style});
  }).join("");
  return '<div class="hand '+(opts.handCls||"")+'">'+inner+"</div>";
}
function playBarHTML(label,buttons){
  return '<div class="play-bar"><span class="sel-name">'+label+"</span>"+buttons+"</div>";
}
const cancelBtn=fn=>'<button type="button" class="btn" onclick="App.'+fn+'()">Cancelar</button>';
function myZoneHTML(title,hint,hand,actions){
  return '<section class="my-zone"><div class="my-head"><span class="who">'+title+"</span>"
    +(hint?'<span class="hint">'+hint+"</span>":"")+"</div>"+hand
    +(actions?'<div class="actions">'+actions+"</div>":"")+"</section>";
}
function deckHTML(count,onclick,label,blue){
  return '<div class="pile"><span class="deck-wrap">'
    +cardHTML(null,{faceDown:true,blue:blue,cls:"table-card",onclick:onclick,aria:label||"mazo"})
    +'<span class="count">'+count+"</span></span>"
    +'<div class="lbl">'+(label||"Mazo")+"</div></div>";
}
const AI_NAMES=["Carmen","Manolo","Lucía"];
function makePlayers(n,blue){
  const ps=[{name:"Tú",hand:[],score:0}];
  for(let i=1;i<n;i++)ps.push({name:AI_NAMES[i-1],hand:[],score:0,blue:!!blue});
  return ps;
}
