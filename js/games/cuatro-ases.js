"use strict";
/* ================= CUATRO ASES ================= */
function initCuatroAses(){
  const deck=spanishDeck();
  const columns=[[],[],[],[]];
  for(let c=0;c<4;c++)columns[c].push(deck.pop());
  G={type:"cuatroases",columns,deck,foundations:{oros:[],copas:[],espadas:[],bastos:[]},
     selected:null,moves:0,history:[],hintIds:[],over:false,stuck:false,
     status:"Sube los ases y sigue cada palo hasta el Rey. Cuando te atasques, reparte una fila."};
  G.scoreboardHTML=()=>{
    const up=SUITS.reduce((a,s)=>a+G.foundations[s].length,0);
    return '<span class="score-chip">Bases <b>'+up+" / 40</b></span>"
      +'<span class="score-chip">En el mazo <b>'+G.deck.length+"</b></span>"
      +'<span class="score-chip">Movimientos <b>'+G.moves+"</b></span>";
  };
  G.bodyHTML=()=>{
    const foundations=SUITS.map(s=>{
      const pile=G.foundations[s],top=pile[pile.length-1];
      return '<div class="pile">'+(top?cardHTML(top,{cls:"table-card",onclick:"App.asesFoundation('"+s+"')"})
        :emptySlotHTML("As","table-card","App.asesFoundation('"+s+"')"))
        +'<div class="foundation-lbl">'+SUIT_NAME[s]+" · "+pile.length+"/10</div></div>";
    }).join("");
    const cols=G.columns.map((col,ci)=>{
      if(!col.length)return '<div class="column four">'+emptySlotHTML("hueco","","App.asesEmpty("+ci+")")+"</div>";
      return '<div class="column four">'+col.map((card,i)=>{
        const isTop=i===col.length-1;
        const cls=(i===0?"":" stacked")+(isTop&&G.selected===ci?" selected":"");
        return cardHTML(card,{cls:cls,onclick:isTop?"App.asesCard("+ci+")":null});
      }).join("")+"</div>";
    }).join("");
    return '<div class="table"><div class="sol-top">'
      +deckHTML(G.deck.length,G.deck.length?"App.asesDeal()":null,G.deck.length?"Repartir fila":"Mazo agotado")
      +foundations+"</div>"
      +'<div class="columns">'+cols+"</div></div>"
      +'<div class="actions">'
      +'<button type="button" class="btn primary big" '+(G.deck.length?"":"disabled")+' onclick="App.asesDeal()">Repartir fila ('+G.deck.length+" en el mazo)</button>"
      +'<button type="button" class="btn" '+(G.history.length?"":"disabled")+' onclick="App.asesUndo()">Deshacer</button>'
      +"</div>";
  };
  render();
}
function asesSnapshot(){
  G.history.push(JSON.stringify({columns:G.columns,deck:G.deck,foundations:G.foundations,moves:G.moves}));
  if(G.history.length>200)G.history.shift();
}
const asesCanFoundation=c=>G.foundations[c.s].length===seqOf(c.r);
const asesCanStack=(card,destTop)=>!destTop||(destTop.s===card.s&&seqOf(destTop.r)===seqOf(card.r)+1);
function asesMoves(){
  const moves=[];
  G.columns.forEach((col,ci)=>{
    const top=col[col.length-1];if(!top)return;
    if(asesCanFoundation(top))moves.push({card:top,from:ci,to:"base"});
    G.columns.forEach((dest,di)=>{
      if(di===ci)return;
      const dt=dest[dest.length-1];
      if(!dt&&col.length===1)return;
      if(asesCanStack(top,dt))moves.push({card:top,from:ci,to:di});
    });
  });
  return moves;
}
function asesAfterMove(msg){
  G.moves++;G.hintIds=[];G.selected=null;sfx.play();
  const up=SUITS.reduce((a,s)=>a+G.foundations[s].length,0);
  if(up===40){
    G.over=true;setStatus("¡Los cuatro ases completados!");render();sfx.win();shout("¡Victoria!");
    resultModal("¡Has ganado Cuatro Ases!","<p>Las 40 cartas están en las bases.</p>",
      [{label:"Otra partida",fn:()=>{closeModal();initCuatroAses()}},
       {label:"Cambiar de juego",cls:"",fn:()=>{closeModal();App.home()}}]);
    return;
  }
  G.stuck=!G.deck.length&&asesMoves().length===0;
  setStatus(G.stuck?"<b>Sin movimientos</b> y sin mazo. Deshaz o empieza otra partida.":msg);
  render();
}
