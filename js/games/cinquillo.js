"use strict";
/* ================= CINQUILLO ================= */
function initCinquillo(){
  G={type:"cinquillo",players:makePlayers(4),table:{},turn:0,firstMove:true,busy:false,over:false,roundOver:false,selIdx:null,status:""};
  G.scoreboardHTML=()=>G.players.map((p,i)=>'<span class="score-chip'+(G.turn===i&&!G.over?" active":"")+'">'
    +esc(p.name)+" <b>"+p.score+"</b> penalización</span>").join("")
    +'<span class="score-chip">Fin al llegar alguien a <b>30</b></span>';
  G.bodyHTML=()=>{
    const sel=G.turn===0&&!G.busy&&G.selIdx!==null?G.players[0].hand[G.selIdx]:null;
    const rows=SUITS.map(s=>{
      const t=G.table[s];
      const slots=RANKS.map((r,seq)=>{
        const card={s,r,id:s+"-"+r};
        const placed=t&&seq>=t.low&&seq<=t.high;
        return placed?cardHTML(card):emptySlotHTML("","",null);
      }).join("");
      return '<div class="suit-row"><div class="suit-lbl">'+suitSVG(s)+"<span>"+SUIT_NAME[s]+"</span></div>"
        +'<div class="slots">'+slots+"</div></div>";
    }).join("");
    const canPass=G.turn===0&&!G.busy&&!G.over;
    return '<div class="table">'+opponentsHTML(G.players,G.turn)
      +"<div>"+rows+"</div></div>"
      +myZoneHTML("Tu mano",G.turn===0?"tu turno":"turno de "+esc(G.players[G.turn].name),
        handHTML(G.players[0].hand,{handCls:"dense",selectedIdx:G.selIdx,onclick:"cinquilloPlay"}),
        sel?"":'<button type="button" class="btn big" '+(canPass?"":"disabled")+' onclick="App.cinquilloPass()">Paso</button>'
        +'<button type="button" class="btn" onclick="App.sortHand()">Ordenar mi mano</button>')
      +(sel?playBarHTML(cardName(sel),
        '<button type="button" class="btn primary big" onclick="App.cinquilloConfirm()">Echar esta carta</button>'
        +cancelBtn("cinquilloCancelSel")):"");
  };
  cinquilloNewRound(session);
}
function cinquilloNewRound(tok){
  const deck=spanishDeck();
  G.players.forEach(p=>p.hand=[]);
  for(let k=0;k<10;k++)for(const p of G.players)p.hand.push(deck.pop());
  G.selIdx=null;
  G.table={oros:null,copas:null,espadas:null,bastos:null};
  G.firstMove=true;G.over=false;G.roundOver=false;
  G.turn=G.players.findIndex(p=>p.hand.some(c=>c.s==="oros"&&c.r===5));
  setStatus("El 5 de oros lo "+(G.turn===0?"tienes <b>tú</b>.":"tiene <b>"+esc(G.players[G.turn].name)+"</b>."));
  render();
  if(G.turn!==0)cinquilloAI(tok);
}
async function cinquilloAI(tok){
  while(alive(tok)&&!G.over&&!G.roundOver&&G.turn!==0){
    G.busy=true;render();
    await sleep(720);if(!alive(tok))return;
    const p=G.turn;
    const idx=cinquilloAIChoose(G.players[p].hand,G.table,G.firstMove);
    if(idx<0){
      setStatus(esc(G.players[p].name)+" no puede jugar y <b>pasa</b>.");
      G.turn=(p+1)%4;render();
    }else{
      cinquilloApply(p,idx,tok);
    }
  }
  if(alive(tok)){G.busy=false;render()}
}
function cinquilloApply(p,idx,tok){
  const card=G.players[p].hand.splice(idx,1)[0];
  const t=G.table[card.s];
  if(!t)G.table[card.s]={low:seqOf(card.r),high:seqOf(card.r)};
  else if(seqOf(card.r)<t.low)t.low=seqOf(card.r);
  else t.high=seqOf(card.r);
  G.firstMove=false;sfx.play();
  setStatus((p===0?"Juegas":esc(G.players[p].name)+" juega")+" el <b>"+cardName(card)+"</b>."
    +(G.players[p].hand.length===1?" ¡Le queda una!":""));
  if(G.players[p].hand.length===0){cinquilloEndRound(p);return}
  G.turn=(p+1)%4;render();
}
function cinquilloEndRound(winner){
  G.busy=false;G.roundOver=true;
  const rows=G.players.map((p,i)=>{
    const pen=p.hand.length;p.score+=pen;
    return [esc(p.name)+(i===winner?" (gana la ronda)":""),"+"+pen+" → <b>"+p.score+"</b>"];
  });
  render();
  const matchOver=G.players.some(p=>p.score>=30);
  if(matchOver){
    G.over=true;
    const min=Math.min(...G.players.map(p=>p.score));
    const champ=G.players.findIndex(p=>p.score===min);
    if(champ===0)sfx.win();else sfx.lose();
    resultModal(champ===0?"¡Has ganado el Cinquillo!":"Gana "+esc(G.players[champ].name)+" la partida",
      resultRows(rows),
      [{label:"Nueva partida",fn:()=>{closeModal();G.players.forEach(p=>p.score=0);cinquilloNewRound(session)}},
       {label:"Cambiar de juego",cls:"",fn:()=>{closeModal();App.home()}}]);
  }else{
    if(winner===0)sfx.win();
    resultModal(winner===0?"¡Te has quedado sin cartas!":"Gana la ronda "+esc(G.players[winner].name),
      resultRows(rows),
      [{label:"Siguiente ronda",fn:()=>{closeModal();cinquilloNewRound(session)}}]);
  }
}
