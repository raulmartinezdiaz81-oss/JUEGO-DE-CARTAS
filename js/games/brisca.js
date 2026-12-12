"use strict";
/* ================= BRISCA ================= */
function initBrisca(opts){
  opts=opts||{};
  const meta=(G&&G.type==="brisca")?G.meta:{wins:0,games:0};
  const rivals=opts.rivals||(G&&G.type==="brisca"?G.rivals:1);
  const players=makePlayers(rivals+1);
  const deck=spanishDeck();
  for(let k=0;k<3;k++)for(const p of players)p.hand.push(deck.pop());
  players.forEach(p=>{p.tricks=0;p.sung=[]});
  G={type:"brisca",meta,rivals,players,deck,trumpCard:deck[0],trumpSuit:deck[0].s,
     trick:[],leader:0,turn:0,busy:false,over:false,lastWinner:-1,selIdx:null,canteOffer:null,
     status:"Triunfo: <b>"+SUIT_NAME[deck[0].s].toLowerCase()+"</b> ("+cardName(deck[0])+"). Sales tú."};
  G.scoreboardHTML=()=>players.map((p,i)=>'<span class="score-chip'+(G.turn===i&&!G.over?" active":"")+'">'+esc(p.name)+" <b>"+p.score+"</b> tantos</span>").join("")
    +'<span class="score-chip">Triunfo <b>'+SUIT_NAME[G.trumpSuit]+"</b></span>"
    +'<span class="score-chip">Mazo <b>'+G.deck.length+"</b></span>"
    +(G.deck.length===0?'<span class="score-chip">Arrastre final</span>':"");
  G.bodyHTML=()=>{
    const trickHTML=G.trick.length?G.trick.map((t,i)=>'<div class="trick-slot'+(i===G.lastWinner?" winner":"")+'">'
      +cardHTML(t.card,{cls:"table-card anim-in",style:"--rot:"+((i%3)-1)*4+"deg"})+'<div class="who">'+esc(players[t.p].name)+"</div></div>").join("")
      :'<div class="meta" style="color:var(--muted)">La baza está vacía</div>';
    const deckZone=G.deck.length
      ?'<div class="pile"><span class="trump-under"><span class="trump-card">'+cardHTML(G.trumpCard,{cls:"table-card"})+'</span>'
        +'<span class="deck-card">'+cardHTML(null,{faceDown:true,cls:"table-card"})+'</span></span>'
        +'<div class="lbl">Mazo ('+G.deck.length+") · triunfo "+cardName(G.trumpCard)+"</div></div>"
      :'<div class="pile">'+emptySlotHTML("sin mazo","table-card")+'<div class="lbl">Arrastre final</div></div>';
    const sel=G.selIdx!==null&&G.turn===0&&!G.busy?players[0].hand[G.selIdx]:null;
    const rivalBtns='<button type="button" class="btn'+(rivals===1?" primary":"")+'" onclick="App.briscaRivals(1)">1 rival</button>'
      +'<button type="button" class="btn'+(rivals===3?" primary":"")+'" onclick="App.briscaRivals(3)">3 rivales</button>';
    return '<div class="table">'+opponentsHTML(players,G.turn,p=>p.tricks+" bazas")
      +'<div class="center-zone">'+deckZone+'<div class="trick">'+trickHTML+"</div></div></div>"
      +myZoneHTML("Tu mano",G.turn===0&&!G.busy?"tu turno":"turno de "+esc(players[G.turn].name),
        handHTML(players[0].hand,{selectedIdx:G.selIdx,onclick:"briscaPlay"}),
        sel?"":rivalBtns
        +'<button type="button" class="btn" onclick="App.briscaCantar()">¡Cantar!</button>'
        +'<button type="button" class="btn" onclick="App.briscaChange()">Cambiar el triunfo</button>'
        +'<button type="button" class="btn" onclick="App.sortHand()">Ordenar mi mano</button>')
      +(sel?playBarHTML(cardName(sel),
        '<button type="button" class="btn primary big" onclick="App.briscaConfirm()">Echar esta carta</button>'
        +cancelBtn("briscaCancelSel")):"");
  };
  render();
}
function briscaExchanger(hand){
  const t=G.trumpCard;
  const need=(t.r===1||t.r===3||t.r>=10)?7:2;
  return hand.find(c=>c.s===G.trumpSuit&&c.r===need)||null;
}
function briscaDoChange(p){
  const hand=G.players[p].hand;
  const need=(G.trumpCard.r===1||G.trumpCard.r===3||G.trumpCard.r>=10)?7:2;
  const idx=hand.findIndex(c=>c.s===G.trumpSuit&&c.r===need);
  if(idx<0||!G.deck.includes(G.trumpCard))return false;
  const old=G.trumpCard;
  G.deck[0]=hand[idx];G.trumpCard=hand[idx];hand[idx]=old;
  return true;
}
async function briscaAdvance(tok){
  while(alive(tok)&&!G.over&&G.turn!==0){
    G.busy=true;render();
    await sleep(850);if(!alive(tok))return;
    const p=G.turn,hand=G.players[p].hand;
    if(briscaDoChange(p)){setStatus(esc(G.players[p].name)+" cambia el triunfo.");render();await sleep(650);if(!alive(tok))return}
    const idx=trickAIChoose(hand,G.trick,G.trumpSuit,G.deck.length===0,{playersInTrick:G.players.length});
    await briscaPlayCard(p,idx,tok);
  }
  if(alive(tok)){G.busy=false;render()}
}
async function briscaPlayCard(p,idx,tok){
  const card=G.players[p].hand.splice(idx,1)[0];
  G.trick.push({p,card});G.lastWinner=-1;sfx.play();
  if(G.trick.length<G.players.length){
    G.turn=(p+1)%G.players.length;
    setStatus(p===0?"Has jugado el <b>"+cardName(card)+"</b>.":esc(G.players[p].name)+" juega el <b>"+cardName(card)+"</b>.");
    render();return;
  }
  /* baza completa */
  G.busy=true;render();
  await sleep(1150);if(!alive(tok))return;
  const wi=trickWinnerIdx(G.trick,G.trumpSuit);
  const winner=G.trick[wi].p;
  const pts=G.trick.reduce((a,t)=>a+briscaPts(t.card),0);
  G.players[winner].score+=pts;G.players[winner].tricks++;
  G.lastWinner=wi;render();
  await sleep(650);if(!alive(tok))return;
  G.trick=[];G.lastWinner=-1;G.leader=winner;G.turn=winner;
  for(let k=0;k<G.players.length&&G.deck.length;k++){
    G.players[(winner+k)%G.players.length].hand.push(G.deck.pop());
  }
  /* canto 20/40 al ganar la baza */
  let canteMsg="";
  for(const s of SUITS){
    const h=G.players[winner].hand;
    if(h.some(c=>c.s===s&&c.r===12)&&h.some(c=>c.s===s&&c.r===11)&&!G.players[winner].sung.includes(s)){
      const val=s===G.trumpSuit?40:20;
      if(winner===0){G.canteOffer={suit:s,val:val}}   /* cantas tú si te das cuenta, antes de echar */
      else{
        G.players[winner].sung.push(s);
        G.players[winner].score+=val;
        canteMsg=" ¡Canta <b>"+val+"</b> en "+SUIT_NAME[s].toLowerCase()+"!";
        shout("¡"+val+"!");
      }
    }
  }
  const who=winner===0?"Te llevas":esc(G.players[winner].name)+" se lleva";
  setStatus(who+" la baza ("+pts+" tantos)."+canteMsg+(G.deck.length===0&&G.players[0].hand.length?" <b>Arrastre final.</b>":""));
  if(G.players.every(pl=>pl.hand.length===0)){briscaEnd();return}
  G.busy=false;render();
}
function briscaEnd(){
  G.over=true;G.busy=false;render();
  const sorted=G.players.map((p,i)=>({p,i})).sort((a,b)=>b.p.score-a.p.score);
  const tie=sorted.length>1&&sorted[0].p.score===sorted[1].p.score;
  G.meta.games++;
  if(!tie&&sorted[0].i===0){G.meta.wins++;sfx.win()}else if(!tie)sfx.lose();
  const title=tie?"Empate a "+sorted[0].p.score+" tantos":sorted[0].i===0?"¡Has ganado la Brisca!":"Gana "+esc(sorted[0].p.name);
  resultModal(title,resultRows(G.players.map(p=>[esc(p.name),p.score+" tantos · "+p.tricks+" bazas"]))
    +'<div class="row"><span>Partidas ganadas por ti</span><b>'+G.meta.wins+" de "+G.meta.games+"</b></div>",
    [{label:"Otra partida",fn:()=>{closeModal();initBrisca()}},{label:"Cambiar de juego",cls:"",fn:()=>{closeModal();App.home()}}]);
}
