"use strict";
/* ================= CHINCHÓN ================= */
function initChinchon(){
  G={type:"chinchon",players:makePlayers(3),alive:[true,true,true],dealer:rnd(3),
     deck:[],discard:[],turn:0,phase:"draw",forbiddenId:null,selIdx:null,
     turns:0,busy:false,over:false,roundOver:false,status:""};
  G.scoreboardHTML=()=>G.players.map((p,i)=>'<span class="score-chip'+(G.turn===i&&!G.over?" active":"")+'">'
    +esc(p.name)+" <b>"+p.score+"</b>"+(G.alive[i]?"":" · eliminado")+"</span>").join("")
    +'<span class="score-chip">Eliminación a <b>100</b></span>';
  G.bodyHTML=()=>{
    const top=G.discard[G.discard.length-1];
    const myTurn=G.turn===0&&!G.busy&&!G.over;
    const sel=myTurn&&G.phase==="discard"&&G.selIdx!==null?G.players[0].hand[G.selIdx]:null;
    const hint=!myTurn?"turno de "+esc(G.players[G.turn].name):G.phase==="draw"?"tu turno · robar":"tu turno · descartar";
    return '<div class="table">'+opponentsHTML(G.players,G.turn,(p,i)=>G.alive[i]?"":"eliminado")
      +'<div class="center-zone">'
      +deckHTML(G.deck.length,myTurn&&G.phase==="draw"?"App.chinchonDraw('deck')":null,"Mazo · robar")
      +'<div class="pile">'+(top?cardHTML(top,{cls:"table-card anim-in",onclick:myTurn&&G.phase==="draw"?"App.chinchonDraw('discard')":null}):emptySlotHTML("","table-card"))
      +'<div class="lbl">Descarte'+(myTurn&&G.phase==="draw"?" · robar":"")+"</div></div>"
      +"</div></div>"
      +myZoneHTML("Tu mano",hint,
        handHTML(G.players[0].hand,{handCls:"dense",selectedIdx:G.selIdx,onclick:"chinchonDiscard"}),
        sel?"":'<button type="button" class="btn" onclick="App.sortHand()">Ordenar mi mano</button>')
      +(sel?playBarHTML("Descartar el "+cardName(sel),
        '<button type="button" class="btn primary big" onclick="App.chinchonConfirm()">Descartar</button>'
        +'<button type="button" class="btn danger big" onclick="App.chinchonTryClose()">Cerrar</button>'
        +cancelBtn("chinchonCancel")):"");
  };
  chinchonNewRound(session);
}
function chinchonSortHand(){G.players[0].hand.sort((a,b)=>SUITS.indexOf(a.s)-SUITS.indexOf(b.s)||seqOf(a.r)-seqOf(b.r))}
function chinchonNextAlive(from){
  let n=from;
  do{n=(n+1)%3}while(!G.alive[n]);
  return n;
}
function chinchonNewRound(tok){
  G.deck=spanishDeck();G.discard=[];G.turns=0;G.selIdx=null;G.forbiddenId=null;G.over=false;G.roundOver=false;
  G.players.forEach((p,i)=>{p.hand=[];if(G.alive[i])for(let k=0;k<7;k++)p.hand.push(G.deck.pop())});
  G.discard.push(G.deck.pop());
  G.turn=chinchonNextAlive(G.dealer);G.phase="draw";
  setStatus("Nueva ronda. Reparte "+(G.dealer===0?"tú":esc(G.players[G.dealer].name))+". "
    +(G.turn===0?"Empiezas tú.":"Empieza "+esc(G.players[G.turn].name)+"."));
  render();
  if(G.turn!==0)chinchonAI(tok);
}
function chinchonDrawFrom(p,source){
  if(source==="discard"){
    const card=G.discard.pop();
    G.players[p].hand.push(card);
    G.forbiddenId=p===0?card.id:G.forbiddenId;
    return card;
  }
  if(!G.deck.length){
    const top=G.discard.pop();
    G.deck=shuffle(G.discard);G.discard=[top];
  }
  const card=G.deck.pop();
  G.players[p].hand.push(card);
  if(p===0)G.forbiddenId=null;
  return card;
}
async function chinchonAI(tok){
  while(alive(tok)&&!G.over&&!G.roundOver&&G.turn!==0){
    G.busy=true;render();
    await sleep(900);if(!alive(tok))return;
    const p=G.turn,hand=G.players[p].hand,top=G.discard[G.discard.length-1];
    const currentLoose=chinchonEval(hand).loose;
    let takeDiscard=false;
    if(top){
      const sim=hand.concat([top]);
      const best=chinchonBestDiscard(sim,top.id);
      takeDiscard=best&&(best.loose<currentLoose||best.chinchon
        ||(best.loose===currentLoose&&chinchonPotential(sim)>chinchonPotential(hand)+1));
    }
    const drawn=chinchonDrawFrom(p,takeDiscard?"discard":"deck");
    setStatus(esc(G.players[p].name)+(takeDiscard?" roba el <b>"+cardName(drawn)+"</b> del descarte.":" roba del mazo."));
    render();
    await sleep(850);if(!alive(tok))return;
    let best=chinchonBestDiscard(hand,takeDiscard?drawn.id:null);
    if(aiSlips()){
      const allowed=hand.map((c,i)=>i).filter(i=>hand[i].id!==(takeDiscard?drawn.id:null));
      const i=allowed[rnd(allowed.length)],rest=hand.filter((_,j)=>j!==i);
      best={i,loose:chinchonEval(rest).loose,chinchon:isChinchon(rest)};
    }
    /* si la ronda se alarga, la IA rompe su juego de vez en cuando para no atascarla */
    if(G.turns>45&&best.loose>5&&Math.random()<0.4){
      const options=hand.map((c,i)=>i).filter(i=>hand[i].id!==(takeDiscard?drawn.id:null));
      const i=options[rnd(options.length)];
      const rest=hand.filter((_,j)=>j!==i);
      best={i,loose:chinchonEval(rest).loose,chinchon:isChinchon(rest)};
    }
    const close=best.chinchon||(best.loose<=5&&(best.loose<=2||G.turns>=10));
    chinchonApplyDiscard(p,best.i,close,tok);
  }
  if(alive(tok)){G.busy=false;render()}
}
function chinchonApplyDiscard(p,idx,close,tok){
  const card=G.players[p].hand.splice(idx,1)[0];
  G.discard.push(card);G.selIdx=null;G.forbiddenId=null;G.turns++;
  sfx.play();
  if(isChinchon(G.players[p].hand)){chinchonEndRound(p,true,tok);return}
  if(close){chinchonEndRound(p,false,tok);return}
  setStatus((p===0?"Descartas":esc(G.players[p].name)+" descarta")+" el <b>"+cardName(card)+"</b>.");
  G.turn=chinchonNextAlive(p);G.phase="draw";
  render();
}
function chinchonEndRound(closer,isChinch,token){
  G.busy=false;G.roundOver=true;
  if(isChinch){
    G.over=true;shout("¡Chinchón!");
    if(closer===0)sfx.win();else sfx.lose();
    render();
    resultModal(closer===0?"¡Chinchón! ¡Has ganado!":"¡Chinchón de "+esc(G.players[closer].name)+"!",
      "<p>Escalera de siete del mismo palo: gana la partida directamente.</p>"
      +resultRows(G.players.map(p=>[esc(p.name),p.score+" pts"])),
      [{label:"Nueva partida",fn:()=>{closeModal();initChinchon()}},
       {label:"Cambiar de juego",cls:"",fn:()=>{closeModal();App.home()}}]);
    return;
  }
  const loose=G.players.map((p,i)=>G.alive[i]?chinchonEval(p.hand).loose:0);
  const delta=G.players.map((p,i)=>{
    if(!G.alive[i])return 0;
    if(i===closer)return loose[i]===0?-10:loose[i]-5;
    return loose[i];
  });
  G.players.forEach((p,i)=>p.score+=delta[i]);
  const newlyOut=G.players.map((p,i)=>G.alive[i]&&p.score>=100);
  newlyOut.forEach((out,i)=>{if(out)G.alive[i]=false});
  render();
  shout(closer===0?"¡Cierro!":"¡Cierra "+G.players[closer].name+"!");
  const rows=resultRows(G.players.map((p,i)=>[
    esc(p.name)+(i===closer?" (cierra con "+loose[i]+")":"")+(!G.alive[i]&&newlyOut[i]?" · eliminado":""),
    (delta[i]>=0?"+":"")+delta[i]+" → <b>"+p.score+"</b>"]));
  const aliveCount=G.alive.filter(Boolean).length;
  if(aliveCount<=1){
    G.over=true;
    let winner=G.alive.findIndex(Boolean);
    if(winner<0)winner=G.players.map((p,i)=>i).sort((a,b)=>G.players[a].score-G.players[b].score)[0];
    if(winner===0)sfx.win();else sfx.lose();
    resultModal(winner===0?"¡Has ganado el Chinchón!":"Gana "+esc(G.players[winner].name),rows,
      [{label:"Nueva partida",fn:()=>{closeModal();initChinchon()}},
       {label:"Cambiar de juego",cls:"",fn:()=>{closeModal();App.home()}}]);
  }else{
    resultModal("Fin de la ronda",rows,
      [{label:"Siguiente ronda",fn:()=>{closeModal();G.dealer=chinchonNextAlive(G.dealer);chinchonNewRound(session)}}]);
  }
}
