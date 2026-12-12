"use strict";
/* ================= KLONDIKE ESPAÑOLA ================= */
const suitGroup=s=>(s==="oros"||s==="copas")?"calido":"frio";
const klondikeCanColumn=(card,destTop)=>!destTop?card.r===12
  :(seqOf(destTop.r)===seqOf(card.r)+1&&suitGroup(destTop.s)!==suitGroup(card.s));
function initKlondike(){
  const deck=spanishDeck();
  const columns=[];
  for(let c=0;c<7;c++){
    const col=[];
    for(let k=0;k<=c;k++){const card=deck.pop();col.push({...card,face:k===c})}
    columns.push(col);
  }
  G={type:"klondike",columns,stock:deck,waste:[],
     foundations:{oros:[],copas:[],espadas:[],bastos:[]},
     selected:null,moves:0,history:[],hintIds:[],over:false,stuck:false,
     status:"Sube cada palo del As al Rey, carta a carta, como tú quieras."};
  G.scoreboardHTML=()=>{
    const up=SUITS.reduce((a,s)=>a+G.foundations[s].length,0);
    return '<span class="score-chip">Bases <b>'+up+" / 40</b></span>"
      +'<span class="score-chip">Movimientos <b>'+G.moves+"</b></span>"
      +'<span class="score-chip">Mazo <b>'+G.stock.length+"</b></span>";
  };
  G.bodyHTML=()=>{
    const wasteTop=G.waste[G.waste.length-1];
    const selCls=(src,col,idx)=>{
      const s=G.selected;
      return s&&s.src===src&&s.col===col&&(src!=="col"||idx>=s.idx)?" selected":"";
    };
    const foundations=SUITS.map(s=>{
      const pile=G.foundations[s],top=pile[pile.length-1];
      const inner=top?cardHTML(top,{cls:"table-card"+selCls("foundation",s,0)+"",
          onclick:"App.klondikeFoundation('"+s+"')"})
        :emptySlotHTML("As","table-card","App.klondikeFoundation('"+s+"')");
      return '<div class="pile">'+inner+'<div class="foundation-lbl">'+SUIT_NAME[s]+" · "+pile.length+"/10</div></div>";
    }).join("");
    const cols=G.columns.map((col,ci)=>{
      if(!col.length)return '<div class="column">'+emptySlotHTML("Rey","","App.klondikeEmpty("+ci+")")+"</div>";
      return '<div class="column">'+col.map((card,i)=>{
        const cls=(i===0?"":card.face?" stacked":" stacked-down")+selCls("col",ci,i)+"";
        return cardHTML(card,{faceDown:!card.face,cls:cls,onclick:"App.klondikeCard("+ci+","+i+")",
          aria:card.face?cardName(card):"carta boca abajo"});
      }).join("")+"</div>";
    }).join("");
    return '<div class="table"><div class="sol-top">'
      +deckHTML(G.stock.length,"App.klondikeStock()",G.stock.length?"Mazo · robar":"Dar la vuelta")
      +'<div class="pile">'+(wasteTop?cardHTML(wasteTop,{cls:"table-card anim-in"+selCls("waste",0,0)+"",
          onclick:"App.klondikeWaste()"}):emptySlotHTML("","table-card"))
      +'<div class="foundation-lbl">Descarte</div></div>'
      +foundations+"</div>"
      +'<div class="columns">'+cols+"</div></div>"
      +'<div class="actions">'
      +'<button type="button" class="btn" '+(G.history.length?"":"disabled")+' onclick="App.klondikeUndo()">Deshacer</button>'
      +"</div>";
  };
  render();
}
function klondikeSnapshot(){
  G.history.push(JSON.stringify({columns:G.columns,stock:G.stock,waste:G.waste,
    foundations:G.foundations,moves:G.moves}));
  if(G.history.length>200)G.history.shift();
}
const klondikeCanFoundation=c=>G.foundations[c.s].length===seqOf(c.r);
function klondikeValidSeq(col,idx){
  for(let i=idx;i<col.length;i++){
    if(!col[i].face)return false;
    if(i>idx&&!(seqOf(col[i-1].r)===seqOf(col[i].r)+1&&suitGroup(col[i-1].s)!==suitGroup(col[i].s)))return false;
  }
  return true;
}
function klondikeSelectedCards(){
  const s=G.selected;if(!s)return[];
  if(s.src==="waste")return G.waste.length?[G.waste[G.waste.length-1]]:[];
  if(s.src==="foundation"){const p=G.foundations[s.col];return p.length?[p[p.length-1]]:[]}
  return G.columns[s.col].slice(s.idx);
}
function klondikeRemoveSelected(){
  const s=G.selected;
  if(s.src==="waste")G.waste.pop();
  else if(s.src==="foundation")G.foundations[s.col].pop();
  else{
    G.columns[s.col].splice(s.idx);
    const col=G.columns[s.col];
    if(col.length&&!col[col.length-1].face)col[col.length-1].face=true;
  }
  G.selected=null;
}
function klondikeAfterMove(msg){
  G.moves++;G.hintIds=[];sfx.play();
  const up=SUITS.reduce((a,s)=>a+G.foundations[s].length,0);
  if(up===40){
    G.over=true;setStatus("¡Solitario completado!");render();sfx.win();shout("¡Victoria!");
    resultModal("¡Has ganado el Klondike!","<p>Las 40 cartas están en las bases en "+G.moves+" movimientos.</p>",
      [{label:"Otra partida",fn:()=>{closeModal();initKlondike()}},
       {label:"Cambiar de juego",cls:"",fn:()=>{closeModal();App.home()}}]);
    return;
  }
  G.stuck=!klondikeAnyMove();
  setStatus(G.stuck?"<b>Sin movimientos.</b> Puedes deshacer o empezar otra partida.":msg);
  render();
}
function klondikeMoves(){
  const moves=[];
  const wasteTop=G.waste[G.waste.length-1];
  const tryCard=(card,from)=>{
    if(klondikeCanFoundation(card))moves.push({card,from,to:"base"});
    G.columns.forEach((col,ci)=>{
      const dest=col[col.length-1];
      if(klondikeCanColumn(card,dest&&dest.face?dest:null))moves.push({card,from,to:"col",col:ci});
    });
  };
  if(wasteTop)tryCard(wasteTop,"descarte");
  G.columns.forEach((col,ci)=>{
    for(let i=0;i<col.length;i++){
      if(!col[i].face||!klondikeValidSeq(col,i))continue;
      const card=col[i];
      if(i===col.length-1&&klondikeCanFoundation(card))moves.push({card,from:"columna "+(ci+1),to:"base"});
      G.columns.forEach((dest,di)=>{
        if(di===ci)return;
        const top=dest[dest.length-1];
        if(!top&&i===0)return; /* mover la columna entera a un hueco no aporta */
        if(klondikeCanColumn(card,top&&top.face?top:null))moves.push({card,from:"columna "+(ci+1),to:"col",col:di});
      });
    }
  });
  return moves;
}
function klondikeAnyMove(){
  if(klondikeMoves().length)return true;
  /* cualquier carta del mazo/descarte puede llegar a ser la superior */
  const reachable=G.stock.concat(G.waste);
  return reachable.some(card=>klondikeCanFoundation(card)
    ||G.columns.some(col=>{const t=col[col.length-1];return klondikeCanColumn(card,t&&t.face?t:null)}));
}
