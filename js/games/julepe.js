"use strict";
/* ================= JULEPE ================= */
function initJulepe(){
  G={type:"julepe",players:makePlayers(4),dealer:rnd(4),trumpCard:null,trumpSuit:null,
     bids:[null,null,null,null],bidOrder:[],bidPos:0,phase:"bid",goers:[],trick:[],
     turn:0,tricksWon:[0,0,0,0],capturedPts:[0,0,0,0],busy:false,over:false,roundOver:false,selIdx:null,status:""};
  G.scoreboardHTML=()=>G.players.map((p,i)=>'<span class="score-chip'+(G.turn===i&&!G.over?" active":"")+'">'
    +esc(p.name)+" <b>"+p.score+"</b></span>").join("")
    +'<span class="score-chip">Triunfo <b>'+(G.trumpSuit?SUIT_NAME[G.trumpSuit]:"—")+'</b></span>'
    +'<span class="score-chip">Partida a <b>120</b></span>';
  G.bodyHTML=()=>{
    const bidLabel=i=>G.bids[i]===null?"":G.bids[i]?" · ¡Voy!":" · Paso";
    const sel=G.phase==="play"&&G.turn===0&&!G.busy&&G.selIdx!==null?G.players[0].hand[G.selIdx]:null;
    const trickHTML=G.trick.length?G.trick.map((t,i)=>'<div class="trick-slot">'
      +cardHTML(t.card,{cls:"table-card anim-in",style:"--rot:"+((i%3)-1)*4+"deg"})+'<div class="who">'+esc(G.players[t.p].name)+"</div></div>").join("")
      :'<div style="color:var(--muted)">'+(G.phase==="bid"?"Cantando Voy o Paso…":"La baza está vacía")+"</div>";
    const bidding=G.phase==="bid"&&G.bidOrder[G.bidPos]===0&&!G.busy;
    return '<div class="table">'+opponentsHTML(G.players,G.phase==="play"?G.turn:-1,(p,i)=>[bidLabel(i).replace(" · ",""),G.phase==="play"&&G.goers.includes(i)?G.tricksWon[i]+" bazas":""].filter(Boolean).join(" · "))
      +'<div class="center-zone"><div class="pile">'
      +(G.trumpCard?cardHTML(G.trumpCard,{cls:"table-card"}):"")
      +'<div class="lbl">Triunfo</div></div><div class="trick">'+trickHTML+"</div></div></div>"
      +myZoneHTML("Tu mano"+bidLabel(0),
        bidding?"¿vas o pasas?":G.phase==="play"&&G.turn===0?"tu turno":"espera tu turno",
        handHTML(G.players[0].hand,{selectedIdx:G.selIdx,onclick:"julepePlay"}),
        sel?"":(bidding?'<button type="button" class="btn primary big" onclick="App.julepeBid(true)">¡Voy!</button>'
               +'<button type="button" class="btn big" onclick="App.julepeBid(false)">Paso</button>':"")
        +'<button type="button" class="btn" onclick="App.sortHand()">Ordenar mi mano</button>')
      +(sel?playBarHTML(cardName(sel),
        '<button type="button" class="btn primary big" onclick="App.julepeConfirm()">Echar esta carta</button>'
        +cancelBtn("julepeCancelSel")):"");
  };
  julepeNewMano(session);
}
function julepeNewMano(tok){
  const deck=spanishDeck();
  G.players.forEach(p=>p.hand=[]);
  for(let k=0;k<4;k++)for(const p of G.players)p.hand.push(deck.pop());
  G.selIdx=null;
  G.trumpCard=deck.pop();G.trumpSuit=G.trumpCard.s;
  G.bids=[null,null,null,null];
  G.bidOrder=[1,2,3,0].map(k=>(G.dealer+k)%4);
  G.bidPos=0;G.phase="bid";G.goers=[];G.trick=[];G.over=false;G.roundOver=false;
  G.tricksWon=[0,0,0,0];G.capturedPts=[0,0,0,0];
  setStatus("Triunfo: <b>"+cardName(G.trumpCard)+"</b>. Reparte "+(G.dealer===0?"tú":esc(G.players[G.dealer].name))
    +". Canta primero "+(G.bidOrder[0]===0?"tú":esc(G.players[G.bidOrder[0]].name))+".");
  render();
  julepeBidStep(tok);
}
async function julepeBidStep(tok){
  while(alive(tok)&&G.phase==="bid"&&G.bidPos<4){
    const p=G.bidOrder[G.bidPos];
    if(p===0){G.busy=false;render();return}
    G.busy=true;render();
    await sleep(800);if(!alive(tok))return;
    const strength=julepeHandStrength(G.players[p].hand,G.trumpSuit);
    const goersSoFar=G.bids.filter(b=>b===true).length;
    let threshold=17;
    if(G.bidPos===3&&goersSoFar===0)threshold=13;
    if(goersSoFar>=2)threshold=19;
    G.bids[p]=aiSlips()?Math.random()<.5:strength>=threshold;
    setStatus(esc(G.players[p].name)+" canta <b>"+(G.bids[p]?"¡Voy!":"Paso")+"</b>.");
    G.bidPos++;render();
  }
  if(alive(tok)&&G.phase==="bid")julepeStartPlay(tok);
}
async function julepeStartPlay(tok){
  G.goers=G.bidOrder.filter(p=>G.bids[p]);
  G.busy=true;render();
  await sleep(700);if(!alive(tok))return;
  if(G.goers.length===0){
    setStatus("Todos pasan: se repite la mano con nuevo triunfo.");
    render();await sleep(1200);if(!alive(tok))return;
    G.dealer=(G.dealer+1)%4;julepeNewMano(tok);return;
  }
  if(G.goers.length===1){
    const p=G.goers[0];
    const bote=G.players[p].hand.reduce((a,c)=>a+briscaPts(c),0)+10;
    G.players[p].score+=bote;
    julepeEndMano(tok,{sole:p,bote});
    return;
  }
  G.phase="play";G.turn=G.goers[0];
  setStatus("Van "+G.goers.map(p=>p===0?"tú":esc(G.players[p].name)).join(", ")
    +". Sale "+(G.turn===0?"tú":esc(G.players[G.turn].name))+".");
  G.busy=false;render();
  if(G.turn!==0)julepeAI(tok);
}
async function julepeAI(tok){
  while(alive(tok)&&!G.over&&!G.roundOver&&G.phase==="play"&&G.turn!==0){
    G.busy=true;render();
    await sleep(850);if(!alive(tok))return;
    const p=G.turn;
    const idx=trickAIChoose(G.players[p].hand,G.trick,G.trumpSuit,true,
      {playersInTrick:G.goers.length,mustWinTrick:G.tricksWon[p]===0&&G.players[p].hand.length<=2});
    await julepePlayCard(p,idx,tok);
  }
  if(alive(tok)){G.busy=false;render()}
}
async function julepePlayCard(p,idx,tok){
  const card=G.players[p].hand.splice(idx,1)[0];
  G.trick.push({p,card});sfx.play();
  if(G.trick.length<G.goers.length){
    const pos=G.goers.indexOf(p);
    G.turn=G.goers[(pos+1)%G.goers.length];
    setStatus((p===0?"Juegas":esc(G.players[p].name)+" juega")+" el <b>"+cardName(card)+"</b>.");
    render();return;
  }
  G.busy=true;render();
  await sleep(1100);if(!alive(tok))return;
  const winner=G.trick[trickWinnerIdx(G.trick,G.trumpSuit)].p;
  let pts=G.trick.reduce((a,t)=>a+briscaPts(t.card),0);
  G.tricksWon[winner]++;
  const lastTrick=G.goers.every(g=>G.players[g].hand.length===0);
  if(lastTrick)pts+=10;
  G.capturedPts[winner]+=pts;
  G.trick=[];G.turn=winner;
  setStatus((winner===0?"Te llevas":esc(G.players[winner].name)+" se lleva")+" la baza ("+pts+" tantos"
    +(lastTrick?", con las 10 de últimas":"")+").");
  render();
  if(lastTrick){await sleep(700);if(!alive(tok))return;julepeEndMano(tok,{});return}
  G.busy=false;render();
}
function julepeEndMano(tok,info){
  G.busy=false;G.roundOver=true;
  const bote=info.bote!==undefined?info.bote:G.capturedPts.reduce((a,b)=>a+b,0);
  const rows=G.players.map((p,i)=>{
    let delta=0,note="pasa";
    if(info.sole===i){delta=bote;note="va solo y se lleva el bote"}
    else if(G.goers.includes(i)){
      if(G.tricksWon[i]===0){delta=-bote;note="¡julepe! sin baza, pierde el bote"}
      else{delta=G.capturedPts[i];note=G.tricksWon[i]+" baza"+(G.tricksWon[i]===1?"":"s")}
      p.score+=delta;
    }
    return [esc(p.name)+" ("+note+")",(delta>=0?"+":"")+delta+" → <b>"+p.score+"</b>"];
  });
  if(G.goers.some(p=>G.tricksWon[p]===0)&&info.sole===undefined)shout("¡Julepe!");
  render();
  const top=Math.max(...G.players.map(p=>p.score));
  const leaders=G.players.filter(p=>p.score===top);
  if(top>=120&&leaders.length===1){
    G.over=true;
    const champ=G.players.findIndex(p=>p.score===top);
    if(champ===0)sfx.win();else sfx.lose();
    resultModal(champ===0?"¡Has ganado el Julepe!":"Gana "+esc(G.players[champ].name)+" la partida",
      resultRows(rows),
      [{label:"Nueva partida",fn:()=>{closeModal();G.players.forEach(p=>p.score=0);G.dealer=(G.dealer+1)%4;julepeNewMano(session)}},
       {label:"Cambiar de juego",cls:"",fn:()=>{closeModal();App.home()}}]);
  }else{
    resultModal("Fin de la mano · bote "+bote,resultRows(rows),
      [{label:"Siguiente mano",fn:()=>{closeModal();G.dealer=(G.dealer+1)%4;julepeNewMano(session)}}]);
  }
}
