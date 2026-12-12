"use strict";
/* ================= UNO ================= */
function initUno(){
  G={type:"uno",players:makePlayers(4,true),dealer:rnd(4),deck:[],discard:[],
     activeColor:"rojo",direction:1,turn:0,phase:"play",drawnId:null,busy:false,over:false,
     unoPending:false,unoArmed:false,unoResolve:null,pendingWild:null,roundOver:false,selIdx:null,status:""};
  G.scoreboardHTML=()=>G.players.map((p,i)=>'<span class="score-chip'+(G.turn===i&&!G.over?" active":"")+'">'
    +esc(p.name)+" <b>"+p.score+"</b></span>").join("")
    +'<span class="score-chip"><span class="color-dot" style="background:'+UNO_COLOR_HEX[G.activeColor]+'"></span>Color: <b>'+G.activeColor+'</b></span>'
    +'<span class="score-chip">Sentido <b>'+(G.direction===1?"→":"←")+'</b></span>'
    +'<span class="score-chip">Partida a <b>500</b></span>';
  G.bodyHTML=()=>{
    const top=G.discard[G.discard.length-1];
    const myTurn=G.turn===0&&!G.busy&&!G.over;
    const sel=myTurn&&G.phase==="play"&&G.selIdx!==null?G.players[0].hand[G.selIdx]:null;
    let actions="";
    if(G.unoPending)actions+='<button type="button" class="uno-shout-btn" onclick="App.unoShout()">¡UNO!</button>';
    else if(myTurn&&G.phase==="play"&&G.players[0].hand.length===2&&!G.unoArmed)
      actions+='<button type="button" class="btn danger" onclick="App.unoArm()">Cantar ¡UNO! al jugar</button>';
    if(myTurn&&G.phase==="drawn")
      actions+='<button type="button" class="btn primary big" onclick="App.unoPlayDrawn()">Jugar la robada</button>'
              +'<button type="button" class="btn big" onclick="App.unoPassDrawn()">Pasar</button>';
    else if(myTurn&&G.phase==="play"&&!sel)
      actions+='<button type="button" class="btn big" onclick="App.unoDraw()">Robar del mazo</button>'
              +'<button type="button" class="btn" onclick="App.sortHand()">Ordenar mi mano</button>';
    return '<div class="table">'+opponentsHTML(G.players,G.turn)
      +'<div class="center-zone">'
      +'<div class="pile"><span class="deck-wrap">'+unoCardHTML(null,{faceDown:true,cls:"table-card",
          onclick:myTurn&&G.phase==="play"?"App.unoDraw()":null,aria:"mazo UNO"})
        +'<span class="count">'+G.deck.length+'</span></span><div class="lbl">Mazo</div></div>'
      +'<div class="pile">'+(top?unoCardHTML(top,{cls:"table-card anim-in"}):"")
      +'<div class="lbl">Descarte · manda el '+G.activeColor+'</div></div>'
      +'<div class="direction" aria-hidden="true">'+(G.direction===1?"⟳":"⟲")+"</div>"
      +"</div></div>"
      +myZoneHTML("Tu mano",G.unoPending?"¡grita UNO antes de que te pillen!":myTurn?"tu turno":"turno de "+esc(G.players[G.turn].name),
        handHTML(G.players[0].hand,{uno:true,handCls:"wrap-hand",selectedIdx:G.selIdx,
          selected:G.drawnId?[G.drawnId]:[],onclick:"unoPlay"}),
        actions)
      +(sel?playBarHTML(unoName(sel),
        '<button type="button" class="btn primary big" onclick="App.unoConfirm()">Echar esta carta</button>'
        +cancelBtn("unoCancelSel")):"");
  };
  unoNewRound(session);
}
function unoDrawCards(p,n){
  for(let k=0;k<n;k++){
    if(!G.deck.length){
      const top=G.discard.pop();
      G.deck=shuffle(G.discard);G.discard=[top];
    }
    if(G.deck.length)G.players[p].hand.push(G.deck.pop());
  }
}
const unoNext=(p,steps)=>((p+G.direction*(steps===undefined?1:steps))%4+4)%4;
function unoNewRound(tok){
  G.deck=unoDeck();G.discard=[];G.direction=1;G.phase="play";G.drawnId=null;G.selIdx=null;
  G.unoPending=false;G.unoArmed=false;G.over=false;G.roundOver=false;
  G.players.forEach(p=>{p.hand=[];for(let k=0;k<7;k++)p.hand.push(G.deck.pop())});
  let top=G.deck.pop();
  while(top.kind==="mas4"){G.deck.unshift(top);G.deck=shuffle(G.deck);top=G.deck.pop()}
  G.discard.push(top);
  const first=(G.dealer+1)%4;
  let msg="Reparte "+(G.dealer===0?"tú":esc(G.players[G.dealer].name))+". Primera carta: <b>"+unoName(top)+"</b>. ";
  if(top.kind==="comodin"){
    G.activeColor=first===0?"rojo":unoBestColor(G.players[first].hand);
    G.turn=first;
    if(first===0){
      setStatus(msg+"Elige el color de salida.");render();
      unoPickColor(col=>{G.activeColor=col;setStatus("Color de salida: <b>"+col+"</b>. Juegas tú.");render()});
      return;
    }
    msg+=esc(G.players[first].name)+" elige color: <b>"+G.activeColor+"</b>.";
  }else{
    G.activeColor=top.color;
    if(top.kind==="salta"){G.turn=unoNext(first);msg+=(first===0?"Te saltan":esc(G.players[first].name)+" queda saltado")+". Juega "+(G.turn===0?"tú":esc(G.players[G.turn].name))+"."}
    else if(top.kind==="reversa"){G.direction=-1;G.turn=G.dealer;msg+="Cambia el sentido. Juega "+(G.turn===0?"tú":esc(G.players[G.turn].name))+"."}
    else if(top.kind==="mas2"){unoDrawCards(first,2);G.turn=unoNext(first);msg+=(first===0?"Robas 2 y pierdes el turno":esc(G.players[first].name)+" roba 2 y pierde el turno")+"."}
    else{G.turn=first;msg+="Juega "+(first===0?"tú":esc(G.players[first].name))+"."}
  }
  setStatus(msg);render();
  if(G.turn!==0)unoAI(tok);
}
function unoPickColor(cb){
  G.colorCallback=cb;
  showModal("<h2>Elige color</h2><div class=\"color-picker\">"
    +UNO_COLORS.map(col=>'<button type="button" class="color-pick" style="background:'+UNO_COLOR_HEX[col]
      +'" onclick="App.unoColor(\''+col+'\')">'+col+"</button>").join("")+"</div>");
}
async function unoAI(tok){
  while(alive(tok)&&!G.over&&!G.roundOver&&G.turn!==0){
    G.busy=true;render();
    await sleep(900);if(!alive(tok))return;
    const p=G.turn,hand=G.players[p].hand,top=G.discard[G.discard.length-1];
    const nextSize=G.players[unoNext(p)].hand.length;
    let idx=unoAIChoose(hand,top,G.activeColor,nextSize);
    if(idx<0){
      unoDrawCards(p,1);sfx.draw();
      const drawn=hand[hand.length-1];
      setStatus(esc(G.players[p].name)+" no puede jugar y roba una carta.");
      render();await sleep(700);if(!alive(tok))return;
      if(drawn&&unoPlayable(drawn,top,G.activeColor,hand)){
        await unoDoPlay(p,hand.length-1,null,tok);
      }else{
        G.turn=unoNext(p);render();
      }
    }else{
      const card=hand[idx];
      const col=(card.kind==="comodin"||card.kind==="mas4")?unoBestColor(hand.filter((_,j)=>j!==idx)):null;
      await unoDoPlay(p,idx,col,tok);
    }
  }
  if(alive(tok)){G.busy=false;render()}
}
async function unoDoPlay(p,idx,chosenColor,tok){
  const card=G.players[p].hand.splice(idx,1)[0];
  G.discard.push(card);
  G.activeColor=(card.kind==="comodin"||card.kind==="mas4")?chosenColor:card.color;
  G.phase="play";G.drawnId=null;sfx.play();
  let msg=(p===0?"Juegas":esc(G.players[p].name)+" juega")+" <b>"+unoName(card)+"</b>"
    +((card.kind==="comodin"||card.kind==="mas4")?" y elige <b>"+chosenColor+"</b>":"")+".";
  setStatus(msg);render();
  /* canto ¡UNO! */
  if(G.players[p].hand.length===1){
    if(p===0&&!G.unoArmed){
      G.unoPending=true;G.busy=true;render();
      const ok=await new Promise(res=>{
        G.unoResolve=res;
        setTimeout(()=>res(false),3000);
      });
      G.unoPending=false;G.unoResolve=null;
      if(!alive(tok))return;
      if(ok){shout("¡UNO!");setStatus("¡UNO! Bien cantado.");}
      else{
        unoDrawCards(0,2);sfx.bad();
        setStatus("¡Te han pillado sin cantar UNO! Robas 2 cartas.");
        render();await sleep(1100);if(!alive(tok))return;
      }
    }else{
      shout("¡UNO!");
      setStatus(msg+" "+(p===0?"¡UNO!":esc(G.players[p].name)+" canta <b>¡UNO!</b>"));
      render();await sleep(600);if(!alive(tok))return;
    }
  }
  G.unoArmed=false;
  if(G.players[p].hand.length===0){
    /* si la última es +2/+4, el siguiente roba antes de puntuar */
    if(card.kind==="mas2")unoDrawCards(unoNext(p),2);
    if(card.kind==="mas4")unoDrawCards(unoNext(p),4);
    unoEndRound(p);return;
  }
  let next;
  if(card.kind==="salta"){
    next=unoNext(p,2);
    setStatus(msg+" "+esc(G.players[unoNext(p)].name==="Tú"?"Te saltan":G.players[unoNext(p)].name+" queda saltado")+".");
  }else if(card.kind==="reversa"){
    G.direction*=-1;next=unoNext(p);
    setStatus(msg+" Cambia el sentido.");
  }else if(card.kind==="mas2"||card.kind==="mas4"){
    const victim=unoNext(p),n=card.kind==="mas2"?2:4;
    unoDrawCards(victim,n);
    next=unoNext(p,2);
    setStatus(msg+" "+(victim===0?"Robas "+n+" y pierdes el turno":esc(G.players[victim].name)+" roba "+n+" y pierde el turno")+".");
  }else next=unoNext(p);
  G.turn=next;G.busy=false;render();
}
function unoEndRound(winner){
  G.busy=false;G.roundOver=true;
  const gained=G.players.reduce((a,p,i)=>i===winner?a:a+p.hand.reduce((x,c)=>x+unoPoints(c),0),0);
  G.players[winner].score+=gained;
  render();
  const rows=resultRows(G.players.map((p,i)=>[
    esc(p.name)+(i===winner?" (gana la ronda, +"+gained+")":" · "+p.hand.length+" cartas en mano"),
    "<b>"+p.score+"</b>"]));
  if(G.players[winner].score>=500){
    G.over=true;
    if(winner===0)sfx.win();else sfx.lose();
    resultModal(winner===0?"¡Has ganado el UNO!":"Gana "+esc(G.players[winner].name)+" la partida",rows,
      [{label:"Nueva partida",fn:()=>{closeModal();G.players.forEach(p=>p.score=0);G.dealer=(G.dealer+1)%4;unoNewRound(session)}},
       {label:"Cambiar de juego",cls:"",fn:()=>{closeModal();App.home()}}]);
  }else{
    if(winner===0)sfx.win();
    resultModal(winner===0?"¡Ronda para ti!":"Ronda para "+esc(G.players[winner].name),rows,
      [{label:"Siguiente ronda",fn:()=>{closeModal();G.dealer=(G.dealer+1)%4;unoNewRound(session)}}]);
  }
}
