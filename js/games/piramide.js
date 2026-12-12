"use strict";
/* ================= PIRÁMIDE SUMA 12 ================= */
function initPiramide(){
  const deck=spanishDeck();
  const rows=[];
  for(let r=0;r<5;r++){const row=[];for(let i=0;i<=r;i++)row.push(deck.pop());rows.push(row)}
  G={type:"piramide",rows,stock:deck,waste:[],selected:[],recycles:2,moves:0,
     history:[],hintKeys:[],over:false,stuck:false,
     status:"Retira cartas libres que sumen <b>12</b>. El Rey (12) se va solo; el 3 y el 4 necesitan trío."};
  G.scoreboardHTML=()=>{
    const left=G.rows.flat().filter(Boolean).length;
    return '<span class="score-chip">En la pirámide <b>'+left+"</b></span>"
      +'<span class="score-chip">Mazo <b>'+G.stock.length+"</b></span>"
      +'<span class="score-chip">Vueltas restantes <b>'+G.recycles+"</b></span>"
      +'<span class="score-chip">Movimientos <b>'+G.moves+"</b></span>";
  };
  G.bodyHTML=()=>{
    const pyr=G.rows.map((row,r)=>'<div class="pyr-row">'+row.map((card,i)=>{
      if(!card)return '<div class="card gone" aria-hidden="true"></div>';
      const key="p-"+r+"-"+i,free=piramideFree(r,i);
      const cls=(free?"":" covered")+(G.selected.includes(key)?" selected":"");
      return cardHTML(card,{cls:cls,onclick:free?"App.piramidePick('"+key+"')":null,
        aria:cardName(card)+(free?", libre":", cubierta")});
    }).join("")+"</div>").join("");
    const wasteTop=G.waste[G.waste.length-1];
    return '<div class="table"><div class="pyramid">'+pyr+"</div>"
      +'<div class="center-zone">'
      +deckHTML(G.stock.length,G.stock.length?"App.piramideDraw()":null,G.stock.length?"Mazo · robar":"Mazo vacío")
      +'<div class="pile">'+(wasteTop?cardHTML(wasteTop,{cls:"table-card anim-in"
          +(G.selected.includes("waste")?" selected":""),
          onclick:"App.piramidePick('waste')"}):emptySlotHTML("","table-card"))
      +'<div class="foundation-lbl">Descarte'+(wasteTop?" · vale "+piramideVal(wasteTop):"")+"</div></div>"
      +"</div></div>"
      +'<div class="actions">'
      +(G.stock.length?'<button type="button" class="btn primary big" onclick="App.piramideDraw()">Robar del mazo</button>'
        :G.waste.length&&G.recycles>0?'<button type="button" class="btn primary big" onclick="App.piramideRecycle()">Dar la vuelta al descarte ('+G.recycles+" restantes)</button>":"")
      +'<button type="button" class="btn" '+(G.history.length?"":"disabled")+' onclick="App.piramideUndo()">Deshacer</button>'
      +"</div>";
  };
  render();
}
function piramideFree(r,i){
  if(!G.rows[r][i])return false;
  if(r===4)return true;
  return !G.rows[r+1][i]&&!G.rows[r+1][i+1];
}
function piramideCardOf(key){
  if(key==="waste")return G.waste[G.waste.length-1];
  const parts=key.split("-");return G.rows[+parts[1]][+parts[2]];
}
function piramideAvailable(){
  const items=[];
  G.rows.forEach((row,r)=>row.forEach((card,i)=>{if(card&&piramideFree(r,i))items.push({key:"p-"+r+"-"+i,card})}));
  if(G.waste.length)items.push({key:"waste",card:G.waste[G.waste.length-1]});
  return items;
}
function piramideCombos(){
  const items=piramideAvailable(),out=[];
  const rec=(start,chosen,sum)=>{
    if(sum===12&&chosen.length){out.push(chosen.slice());return}
    if(sum>12||chosen.length===3)return;
    for(let i=start;i<items.length;i++){
      chosen.push(items[i]);rec(i+1,chosen,sum+piramideVal(items[i].card));chosen.pop();
    }
  };
  rec(0,[],0);
  return out;
}
function piramideSnapshot(){
  G.history.push(JSON.stringify({rows:G.rows,stock:G.stock,waste:G.waste,recycles:G.recycles,moves:G.moves}));
  if(G.history.length>200)G.history.shift();
}
function piramideAfterMove(msg){
  G.moves++;G.hintKeys=[];sfx.play();
  const left=G.rows.flat().filter(Boolean).length;
  if(left===0){
    G.over=true;setStatus("¡Pirámide desmontada!");render();sfx.win();shout("¡Victoria!");
    resultModal("¡Has ganado la Pirámide!","<p>Has retirado las 15 cartas en "+G.moves+" movimientos.</p>",
      [{label:"Otra partida",fn:()=>{closeModal();initPiramide()}},
       {label:"Cambiar de juego",cls:"",fn:()=>{closeModal();App.home()}}]);
    return;
  }
  G.stuck=!G.stock.length&&!(G.waste.length&&G.recycles>0)&&piramideCombos().length===0;
  setStatus(G.stuck?"<b>Sin movimientos:</b> no hay combinación que sume 12 ni vueltas al descarte. Deshaz o empieza otra.":msg);
  render();
}
