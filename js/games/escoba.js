"use strict";
/* ================= LA ESCOBA ================= */
function initEscoba(){
  const meta=(G&&G.type==="escoba")?G.meta:{dealer:rnd(2)};
  G={type:"escoba",meta,players:makePlayers(2),dealer:meta.dealer,busy:false,over:false,
     deck:[],table:[],captured:[[],[]],escobas:[0,0],lastCapturer:-1,turn:0,starter:0,selIdx:null,selTable:[],roundOver:false,status:""};
  G.scoreboardHTML=()=>G.players.map((p,i)=>'<span class="score-chip'+(G.turn===i&&!G.over?" active":"")+'">'+esc(p.name)
      +" <b>"+p.score+"</b> pts · "+G.captured[i].length+" cartas · "+G.escobas[i]+" escobas</span>").join("")
    +'<span class="score-chip">Partida a <b>21</b></span>';
  G.bodyHTML=()=>{
    const picking=G.selIdx!==null&&G.turn===0&&!G.busy;
    const tableHTML=G.table.length?G.table.map((c,i)=>cardHTML(c,{cls:"table-card"
        +(G.selTable.includes(c.id)?" selected":""),style:"--rot:"+((i%3)-1)*3+"deg",
        onclick:picking?"App.escobaTable("+i+")":null})).join("")
      :'<div style="color:var(--muted)">Mesa limpia</div>';
    const sel=picking?G.players[0].hand[G.selIdx]:null;
    return '<div class="table">'+opponentsHTML(G.players,G.turn,(p,i)=>G.captured[i].length+" capturadas")
      +'<div class="center-zone">'+deckHTML(G.deck.length,null,"Mazo")
      +'<div><div class="trick">'+tableHTML+'</div><div class="foundation-lbl">Cartas en la mesa</div></div></div></div>'
      +myZoneHTML("Tu mano",G.turn===0&&!G.busy?(sel?"toca las de la mesa que te llevas con ella":"tu turno"):"turno de "+esc(G.players[1].name),
        handHTML(G.players[0].hand,{selectedIdx:G.selIdx,onclick:"escobaPlay"}),
        sel?"":'<button type="button" class="btn" onclick="App.sortHand()">Ordenar mi mano</button>')
      +(sel?playBarHTML(cardName(sel),
        '<button type="button" class="btn primary big" onclick="App.escobaRecoger()">Recoger</button>'
        +'<button type="button" class="btn big" onclick="App.escobaDejar()">Dejarla</button>'
        +cancelBtn("escobaCancel")):"");
  };
  escobaNewMano(session);
}
function escobaNewMano(tok){
  G.deck=spanishDeck();G.table=[];G.captured=[[],[]];G.escobas=[0,0];G.lastCapturer=-1;G.selIdx=null;G.selTable=[];G.over=false;G.roundOver=false;
  for(let k=0;k<3;k++)for(const p of G.players)p.hand.push(G.deck.pop());
  for(let k=0;k<4;k++)G.table.push(G.deck.pop());
  G.starter=1-G.dealer;G.turn=G.starter;
  const sum=G.table.reduce((a,c)=>a+escobaVal(c),0);
  let msg=(G.dealer===0?"Repartes tú. ":"Reparte "+esc(G.players[1].name)+". ");
  if(sum===15||sum===30){
    const n=sum/15;G.escobas[G.dealer]+=n;G.captured[G.dealer].push(...G.table);G.table=[];
    G.lastCapturer=G.dealer;
    msg+="Las cuatro de la mesa suman "+sum+": <b>escoba de mano</b> para "+(G.dealer===0?"ti":""+esc(G.players[1].name))+(n===2?" (¡dos escobas!)":"")+". ";
    shout("¡Escoba de mano!");
  }
  msg+=G.turn===0?"Empiezas tú.":"Empieza "+esc(G.players[1].name)+".";
  setStatus(msg);render();
  if(G.turn!==0)escobaAI(tok);
}
async function escobaAI(tok){
  while(alive(tok)&&!G.over&&!G.roundOver&&G.turn===1){
    G.busy=true;render();
    await sleep(950);if(!alive(tok))return;
    const choice=escobaAIChoose(G.players[1].hand,G.table);
    escobaApply(1,choice.i,choice.subset,tok);
  }
  if(alive(tok)){G.busy=false;render()}
}
function escobaApply(p,idx,subset,tok){
  const card=G.players[p].hand.splice(idx,1)[0];
  const isFinalPlay=G.deck.length===0&&G.players[0].hand.length+G.players[1].hand.length===0;
  const who=p===0?"Has jugado":esc(G.players[p].name)+" juega";
  if(subset&&subset.length){
    G.captured[p].push(card,...subset);
    G.table=G.table.filter(c=>!subset.includes(c));
    G.lastCapturer=p;
    let msg=who+" el <b>"+cardName(card)+"</b> y se lleva "+subset.map(c=>cardName(c)).join(" + ")+".";
    if(G.table.length===0&&!isFinalPlay){
      G.escobas[p]++;msg+=" <b>¡Escoba!</b>";shout("¡Escoba!");
    }else if(G.table.length===0&&isFinalPlay){
      msg+=" Mesa limpia en la última captura: no cuenta escoba.";
    }
    setStatus(msg);sfx.play();
  }else{
    G.table.push(card);
    setStatus(who+" el <b>"+cardName(card)+"</b> y lo deja en la mesa.");
    sfx.draw();
  }
  G.selIdx=null;G.selTable=[];
  if(G.players[0].hand.length===0&&G.players[1].hand.length===0){
    if(G.deck.length){
      for(let k=0;k<3;k++)for(const pl of G.players)pl.hand.push(G.deck.pop());
      G.turn=G.starter;
      setStatus(G.status+" Nuevo reparto de tres. "+(G.turn===0?"Sales tú.":"Sale "+esc(G.players[1].name)+"."));
      render();
      return;
    }
    escobaEndMano(tok);return;
  }
  G.turn=1-p;render();
}
function escobaEndMano(tok){
  G.roundOver=true;
  let restMsg="";
  if(G.table.length){
    const dest=G.lastCapturer>=0?G.lastCapturer:G.dealer;
    G.captured[dest].push(...G.table);
    restMsg="Las cartas que quedaban van a "+(dest===0?"ti":esc(G.players[1].name))+" (último que capturó).";
    G.table=[];
  }
  const stats=[0,1].map(i=>({
    escobas:G.escobas[i],cartas:G.captured[i].length,
    oros:G.captured[i].filter(c=>c.s==="oros").length,
    siete:G.captured[i].some(c=>c.s==="oros"&&c.r===7)
  }));
  const pts=[stats[0].escobas,stats[1].escobas];
  if(stats[0].cartas!==stats[1].cartas)pts[stats[0].cartas>stats[1].cartas?0:1]++;
  if(stats[0].oros!==stats[1].oros)pts[stats[0].oros>stats[1].oros?0:1]++;
  if(stats[0].siete)pts[0]++;else if(stats[1].siete)pts[1]++;
  G.players[0].score+=pts[0];G.players[1].score+=pts[1];
  render();
  const rows=resultRows([
    ["Escobas",stats[0].escobas+" — "+stats[1].escobas],
    ["Cartas capturadas",stats[0].cartas+" — "+stats[1].cartas+(stats[0].cartas===stats[1].cartas?" (empate, sin punto)":"")],
    ["Oros",stats[0].oros+" — "+stats[1].oros+(stats[0].oros===stats[1].oros?" (empate, sin punto)":"")],
    ["Siete de oros",stats[0].siete?"para ti":"para "+esc(G.players[1].name)],
    ["Puntos de la mano","+"+pts[0]+" — +"+pts[1]],
    ["Marcador","<b>"+G.players[0].score+" — "+G.players[1].score+"</b>"]
  ])+(restMsg?'<p style="color:var(--muted)">'+restMsg+"</p>":"");
  const matchOver=(G.players[0].score>=21||G.players[1].score>=21)&&G.players[0].score!==G.players[1].score;
  if(matchOver){
    G.over=true;
    const youWin=G.players[0].score>G.players[1].score;
    if(youWin)sfx.win();else sfx.lose();
    resultModal(youWin?"¡Has ganado la Escoba!":"Gana "+esc(G.players[1].name)+" la partida",rows,
      [{label:"Nueva partida",fn:()=>{closeModal();G.players.forEach(p=>p.score=0);G.dealer=1-G.dealer;G.meta.dealer=G.dealer;escobaNewMano(session)}},
       {label:"Cambiar de juego",cls:"",fn:()=>{closeModal();App.home()}}]);
  }else{
    resultModal("Fin de la mano",rows,
      [{label:"Siguiente mano",fn:()=>{closeModal();G.dealer=1-G.dealer;G.meta.dealer=G.dealer;escobaNewMano(session)}}]);
  }
}
