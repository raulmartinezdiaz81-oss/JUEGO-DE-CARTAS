"use strict";
/* ================= acciones del jugador ================= */
const INIT={brisca:initBrisca,escoba:initEscoba,chinchon:initChinchon,cinquillo:initCinquillo,
  julepe:initJulepe,uno:initUno,klondike:initKlondike,cuatroases:initCuatroAses,piramide:initPiramide};
const App={
  home(){session++;G=null;closeModal();render()},
  open(id){session++;closeModal();INIT[id]()},
  restart(){if(!G)return;const t=G.type;session++;closeModal();INIT[t]()},
  rules(){
    const meta=GAMES.find(g=>g.id===G.type);
    showModal("<h2>Reglas · "+meta.title+'</h2><div class="rules">'+RULES[G.type]+"</div>"
      +'<div class="actions"><button type="button" class="btn primary big" onclick="App.closeModal()">A jugar</button></div>');
  },
  closeModal(){closeModal()},
  toggleSound(){soundOn=!soundOn;render();if(soundOn)sfx.play()},
  setDifficulty(d){difficulty=d;sfx.draw();render()},
  sortHand(){
    if(!G||!G.players)return;
    const hand=G.players[0].hand;
    if(G.type==="uno")hand.sort((a,b)=>UNO_COLORS.indexOf(a.color)-UNO_COLORS.indexOf(b.color)
      ||unoPoints(a)-unoPoints(b));
    else hand.sort((a,b)=>SUITS.indexOf(a.s)-SUITS.indexOf(b.s)||seqOf(a.r)-seqOf(b.r));
    G.selIdx=null;if(G.selTable)G.selTable=[];
    sfx.draw();render();
  },
  resultAction(i){const b=G&&G.resultButtons&&G.resultButtons[i];if(b)b.fn()},

  /* Brisca */
  briscaRivals(n){session++;initBrisca({rivals:n})},
  briscaPlay(i){
    if(!G||G.type!=="brisca"||G.turn!==0||G.busy||G.over)return;
    if(G.selIdx===i){App.briscaConfirm();return}
    G.selIdx=i;sfx.draw();render();
  },
  briscaCancelSel(){if(G){G.selIdx=null;render()}},
  briscaConfirm(){
    if(!G||G.type!=="brisca"||G.turn!==0||G.busy||G.over||G.selIdx===null)return;
    const i=G.selIdx,hand=G.players[0].hand,card=hand[i];
    const legal=legalTrickCards(hand,G.trick,G.trumpSuit,G.deck.length===0);
    if(!legal.includes(card)){
      sfx.bad();
      setStatus("<b>Esa no puede salir.</b> En el arrastre final hay que asistir al palo y montar si se puede; si no tienes el palo, debes triunfar.");
      render();return;
    }
    G.selIdx=null;G.canteOffer=null;G.busy=true;
    briscaPlayCard(0,i,session).then(()=>{if(G&&G.type==="brisca"&&G.turn!==0&&!G.over)briscaAdvance(session);
      else if(G&&G.type==="brisca"){G.busy=false;render()}});
  },
  briscaCantar(){
    if(!G||G.type!=="brisca"||G.over)return;
    if(G.canteOffer&&G.turn===0){
      const offer=G.canteOffer;G.canteOffer=null;
      G.players[0].sung.push(offer.suit);
      G.players[0].score+=offer.val;
      shout("¡"+offer.val+"!");
      setStatus("¡Cantas <b>"+offer.val+"</b> en "+SUIT_NAME[offer.suit].toLowerCase()+"! Se suman a tus tantos.");
    }else{
      sfx.bad();
      setStatus("<b>Ahora no hay canto.</b> Se canta al ganar una baza teniendo Rey y Caballo del mismo palo, antes de echar la siguiente carta.");
    }
    render();
  },
  briscaChange(){
    if(!G||G.type!=="brisca"||G.over)return;
    if(briscaDoChange(0)){
      G.selIdx=null;sfx.play();
      setStatus("Has cambiado el triunfo: ahora bajo el mazo queda el <b>"+cardName(G.trumpCard)+"</b>.");
    }else{
      sfx.bad();
      setStatus(G.deck.includes(G.trumpCard)
        ?"<b>No puedes cambiarlo:</b> hace falta el 7 de triunfo si el triunfo es As, Tres o figura, o el 2 de triunfo si es carta baja."
        :"<b>Ya no:</b> el triunfo ya se ha robado del mazo.");
    }
    render();
  },

  /* Escoba */
  escobaPlay(i){
    if(!G||G.type!=="escoba"||G.turn!==0||G.busy||G.over)return;
    G.selIdx=G.selIdx===i?null:i;G.selTable=[];sfx.draw();render();
  },
  escobaTable(i){
    if(!G||G.type!=="escoba"||G.turn!==0||G.busy||G.selIdx===null)return;
    const id=G.table[i].id;
    G.selTable=G.selTable.includes(id)?G.selTable.filter(x=>x!==id):G.selTable.concat([id]);
    sfx.draw();render();
  },
  escobaRecoger(){
    if(!G||G.type!=="escoba"||G.turn!==0||G.busy||G.selIdx===null)return;
    const card=G.players[0].hand[G.selIdx];
    const subset=G.table.filter(c=>G.selTable.includes(c.id));
    if(!subset.length){
      sfx.bad();setStatus("<b>Marca primero</b> las cartas de la mesa que te llevas con el "+cardName(card)+".");
      render();return;
    }
    const sum=escobaVal(card)+subset.reduce((a,c)=>a+escobaVal(c),0);
    if(sum!==15){
      sfx.bad();
      setStatus("<b>Eso no suma 15.</b> Cuenta otra vez y marca la combinación buena, o deja tu carta en la mesa si no hay captura.");
      render();return;
    }
    const i=G.selIdx;G.selIdx=null;G.selTable=[];G.busy=true;
    escobaApply(0,i,subset,session);
    if(G.turn===1&&!G.roundOver)escobaAI(session);
    else{G.busy=false;render()}
  },
  escobaDejar(){
    if(!G||G.type!=="escoba"||G.turn!==0||G.busy||G.selIdx===null)return;
    const card=G.players[0].hand[G.selIdx];
    if(captureSubsets(G.table,escobaVal(card)).length){
      sfx.bad();
      setStatus("<b>Con el "+cardName(card)+" sí hay captura</b> que suma 15, y capturar es obligado. Marca las cartas de la mesa y recógelas.");
      render();return;
    }
    const i=G.selIdx;G.selIdx=null;G.selTable=[];G.busy=true;
    escobaApply(0,i,null,session);
    if(G.turn===1&&!G.roundOver)escobaAI(session);
    else{G.busy=false;render()}
  },
  escobaCancel(){if(G){G.selIdx=null;G.selTable=[];render()}},

  /* Chinchón */
  chinchonDraw(source){
    if(!G||G.type!=="chinchon"||G.turn!==0||G.busy||G.phase!=="draw"||G.over)return;
    const card=chinchonDrawFrom(0,source);
    G.phase="discard";G.selIdx=null;sfx.draw();
    setStatus("Robas el <b>"+cardName(card)+"</b>. Te toca descartar.");
    render();
  },
  chinchonDiscard(i){
    if(!G||G.type!=="chinchon"||G.turn!==0||G.busy||G.phase!=="discard"||G.over)return;
    if(G.selIdx===i){App.chinchonConfirm();return}
    G.selIdx=i;sfx.draw();render();
  },
  chinchonConfirm(){App.chinchonDoDiscard(false)},
  chinchonTryClose(){App.chinchonDoDiscard(true)},
  chinchonDoDiscard(close){
    if(!G||G.type!=="chinchon"||G.turn!==0||G.busy||G.phase!=="discard"||G.over||G.selIdx===null)return;
    const i=G.selIdx,card=G.players[0].hand[i];
    if(card.id===G.forbiddenId){
      sfx.bad();setStatus("<b>Esa no:</b> no puedes descartar la carta que acabas de robar del descarte.");render();return;
    }
    const rest=G.players[0].hand.filter((_,j)=>j!==i);
    if(close&&!isChinchon(rest)&&chinchonEval(rest).loose>5){
      sfx.bad();
      setStatus("<b>Todavía no puedes cerrar:</b> te quedan más de 5 puntos sueltos. Descarta normal o prueba con otra carta.");
      render();return;
    }
    G.selIdx=null;
    chinchonApplyDiscard(0,i,close,session);
    if(G.turn!==0&&!G.roundOver)chinchonAI(session);
  },
  chinchonCancel(){if(G){G.selIdx=null;render()}},

  /* Cinquillo */
  cinquilloPlay(i){
    if(!G||G.type!=="cinquillo"||G.turn!==0||G.busy||G.over)return;
    if(G.selIdx===i){App.cinquilloConfirm();return}
    G.selIdx=i;sfx.draw();render();
  },
  cinquilloCancelSel(){if(G){G.selIdx=null;render()}},
  cinquilloConfirm(){
    if(!G||G.type!=="cinquillo"||G.turn!==0||G.busy||G.over||G.selIdx===null)return;
    const i=G.selIdx,card=G.players[0].hand[i];
    if(!cinquilloPlayable(G.players[0].hand,G.table,G.firstMove).includes(card)){
      sfx.bad();
      setStatus(G.firstMove?"<b>La salida es el 5 de oros.</b>"
        :"<b>Esa carta no encaja todavía.</b> Cada palo crece desde su 5 hacia arriba y hacia abajo.");
      render();return;
    }
    G.selIdx=null;G.busy=true;
    cinquilloApply(0,i,session);
    if(G.turn!==0&&!G.roundOver)cinquilloAI(session);
    else{G.busy=false;render()}
  },
  cinquilloPass(){
    if(!G||G.type!=="cinquillo"||G.turn!==0||G.busy||G.over)return;
    if(cinquilloPlayable(G.players[0].hand,G.table,G.firstMove).length){
      sfx.bad();setStatus("<b>No puedes pasar:</b> tienes carta válida y estás obligado a jugar.");render();return;
    }
    setStatus("Pasas. Le toca a "+esc(G.players[1].name)+".");
    G.selIdx=null;G.turn=1;G.busy=true;render();
    cinquilloAI(session);
  },

  /* Julepe */
  julepeBid(go){
    if(!G||G.type!=="julepe"||G.phase!=="bid"||G.bidOrder[G.bidPos]!==0)return;
    G.bids[0]=go;G.bidPos++;
    setStatus(go?"Cantas <b>¡Voy!</b>":"Cantas <b>Paso</b>.");
    render();
    julepeBidStep(session);
  },
  julepePlay(i){
    if(!G||G.type!=="julepe"||G.phase!=="play"||G.turn!==0||G.busy||G.over)return;
    if(G.selIdx===i){App.julepeConfirm();return}
    G.selIdx=i;sfx.draw();render();
  },
  julepeCancelSel(){if(G){G.selIdx=null;render()}},
  julepeConfirm(){
    if(!G||G.type!=="julepe"||G.phase!=="play"||G.turn!==0||G.busy||G.over||G.selIdx===null)return;
    const i=G.selIdx,hand=G.players[0].hand,card=hand[i];
    if(!legalTrickCards(hand,G.trick,G.trumpSuit,true).includes(card)){
      sfx.bad();
      setStatus("<b>Esa no puede salir.</b> Hay que asistir al palo y montar si se puede; si no tienes el palo, debes triunfar.");
      render();return;
    }
    G.selIdx=null;G.busy=true;
    julepePlayCard(0,i,session).then(()=>{
      if(G&&G.type==="julepe"&&G.phase==="play"&&G.turn!==0&&!G.over&&!G.roundOver)julepeAI(session);
      else if(G&&G.type==="julepe"){G.busy=false;render()}
    });
  },

  /* UNO */
  unoPlay(i){
    if(!G||G.type!=="uno"||G.turn!==0||G.busy||G.over)return;
    if(G.phase==="drawn"){
      if(G.players[0].hand[i].id===G.drawnId)App.unoConfirm(i);
      else{setStatus("Solo puedes jugar la carta robada o pasar.");render()}
      return;
    }
    if(G.selIdx===i){App.unoConfirm(i);return}
    G.selIdx=i;sfx.draw();render();
  },
  unoCancelSel(){if(G){G.selIdx=null;render()}},
  unoConfirm(i){
    if(!G||G.type!=="uno"||G.turn!==0||G.busy||G.over)return;
    if(i===undefined)i=G.selIdx;
    if(i===null||i===undefined)return;
    const hand=G.players[0].hand,card=hand[i],top=G.discard[G.discard.length-1];
    G.selIdx=null;
    if(!unoPlayable(card,top,G.activeColor,hand)){
      sfx.bad();
      setStatus(card.kind==="mas4"
        ?"<b>No puedes jugar el +4:</b> tienes cartas del color activo ("+G.activeColor+")."
        :"<b>Esa carta no encaja.</b> Debe coincidir en color ("+G.activeColor+"), número o símbolo.");
      render();return;
    }
    if(card.kind==="comodin"||card.kind==="mas4"){
      G.pendingWild=i;
      unoPickColor(col=>{
        const idx=G.players[0].hand.findIndex(c=>c.id===card.id);
        G.busy=true;
        unoDoPlay(0,idx,col,session).then(()=>{if(G&&G.type==="uno"&&G.turn!==0&&!G.roundOver)unoAI(session)});
      });
      return;
    }
    G.busy=true;
    unoDoPlay(0,i,null,session).then(()=>{if(G&&G.type==="uno"&&G.turn!==0&&!G.roundOver)unoAI(session)});
  },
  unoColor(col){
    closeModal();
    if(G&&G.colorCallback){const cb=G.colorCallback;G.colorCallback=null;cb(col)}
  },
  unoDraw(){
    if(!G||G.type!=="uno"||G.turn!==0||G.busy||G.phase!=="play"||G.over)return;
    const top=G.discard[G.discard.length-1];
    if(G.players[0].hand.some(c=>unoPlayable(c,top,G.activeColor,G.players[0].hand))){
      sfx.bad();setStatus("<b>Tienes carta que encaja:</b> en el UNO hay que jugarla antes de robar.");render();return;
    }
    G.selIdx=null;unoDrawCards(0,1);sfx.draw();
    const drawn=G.players[0].hand[G.players[0].hand.length-1];
    if(drawn&&unoPlayable(drawn,top,G.activeColor,G.players[0].hand)){
      G.phase="drawn";G.drawnId=drawn.id;
      setStatus("Robas el <b>"+unoName(drawn)+"</b>.");
      render();
    }else{
      setStatus("Robas el <b>"+unoName(drawn)+"</b>, que no encaja. Pasas el turno.");
      G.turn=unoNext(0);G.busy=true;render();
      const tok=session;
      setTimeout(()=>{if(alive(tok)&&G.type==="uno"&&!G.roundOver)unoAI(tok)},750);
    }
  },
  unoPlayDrawn(){
    if(!G||G.phase!=="drawn")return;
    const idx=G.players[0].hand.findIndex(c=>c.id===G.drawnId);
    if(idx>=0)App.unoConfirm(idx);
  },
  unoPassDrawn(){
    if(!G||G.phase!=="drawn")return;
    G.phase="play";G.drawnId=null;G.unoArmed=false;
    setStatus("Pasas. Le toca a "+esc(G.players[unoNext(0)].name)+".");
    G.turn=unoNext(0);G.busy=true;render();
    unoAI(session);
  },
  unoShout(){
    if(G&&G.unoPending&&G.unoResolve)G.unoResolve(true);
  },
  unoArm(){
    if(!G||G.type!=="uno")return;
    G.unoArmed=true;shout("¡UNO!");
    setStatus("¡UNO cantado! Ahora juega tu carta.");
    render();
  },

  /* Klondike */
  klondikeStock(){
    if(!G||G.type!=="klondike"||G.over)return;
    klondikeSnapshot();G.selected=null;
    if(G.stock.length){G.waste.push(G.stock.pop());klondikeAfterMove("Robas una carta del mazo.")}
    else if(G.waste.length){G.stock=G.waste.reverse();G.waste=[];klondikeAfterMove("Das la vuelta al descarte y sigues robando.")}
    else{G.history.pop();setStatus("No quedan cartas en el mazo ni en el descarte.");render()}
  },
  klondikeWaste(){
    if(!G||G.type!=="klondike"||!G.waste.length)return;
    if(G.selected&&G.selected.src==="waste"){App.klondikeFoundation(G.waste[G.waste.length-1].s);return}
    G.selected={src:"waste"};G.hintIds=[];render();
  },
  klondikeCard(col,idx){
    if(!G||G.type!=="klondike"||G.over)return;
    const column=G.columns[col],card=column[idx];
    if(G.selected&&!(G.selected.src==="col"&&G.selected.col===col)){
      App.klondikeMoveToColumn(col);return;
    }
    if(G.selected&&G.selected.src==="col"&&G.selected.col===col&&G.selected.idx===idx){
      if(idx===column.length-1){App.klondikeFoundation(card.s);return}
      G.selected=null;render();return;
    }
    if(!card.face){setStatus("Esa carta está boca abajo.");render();return}
    if(!klondikeValidSeq(column,idx)){
      sfx.bad();setStatus("<b>Ese grupo no se puede mover:</b> debe bajar en secuencia alternando oros/copas con espadas/bastos.");render();return;
    }
    G.selected={src:"col",col,idx};G.hintIds=[];render();
  },
  klondikeEmpty(col){
    if(!G||G.type!=="klondike")return;
    if(G.selected)App.klondikeMoveToColumn(col);
    else{setStatus("A un hueco vacío solo puede ir un Rey.");render()}
  },
  klondikeMoveToColumn(col){
    const cards=klondikeSelectedCards();
    if(!cards.length)return;
    const dest=G.columns[col],top=dest[dest.length-1];
    if(!klondikeCanColumn(cards[0],top&&top.face?top:null)){
      sfx.bad();
      setStatus(top?"<b>No encaja:</b> en columnas se baja en secuencia alternando grupo de palos (oros/copas ↔ espadas/bastos)."
                    :"<b>A un hueco vacío solo puede ir un Rey.</b>");
      render();return;
    }
    klondikeSnapshot();
    klondikeRemoveSelected();
    cards.forEach(c=>dest.push(c));
    klondikeAfterMove("Mueves el <b>"+cardName(cards[0])+"</b> a la columna "+(col+1)+".");
  },
  klondikeFoundation(suit){
    if(!G||G.type!=="klondike"||G.over)return;
    if(!G.selected){
      if(G.foundations[suit].length){G.selected={src:"foundation",col:suit};render()}
      else{setStatus("La base de "+SUIT_NAME[suit].toLowerCase()+" empieza con el As.");render()}
      return;
    }
    const cards=klondikeSelectedCards();
    if(cards.length!==1){sfx.bad();setStatus("A la base solo sube una carta cada vez.");render();return}
    const card=cards[0];
    if(card.s!==suit||!klondikeCanFoundation(card)){
      sfx.bad();
      setStatus("<b>Todavía no sube:</b> la base de "+SUIT_NAME[card.s].toLowerCase()+" espera el "
        +rankLabel(RANKS[G.foundations[card.s].length])+".");
      render();return;
    }
    klondikeSnapshot();
    klondikeRemoveSelected();
    G.foundations[suit].push(card);
    klondikeAfterMove("Subes el <b>"+cardName(card)+"</b> a su base.");
  },
  klondikeUndo(){
    if(!G||G.type!=="klondike"||!G.history.length)return;
    const s=JSON.parse(G.history.pop());
    G.columns=s.columns;G.stock=s.stock;G.waste=s.waste;G.foundations=s.foundations;G.moves=s.moves;
    G.selected=null;G.hintIds=[];G.over=false;G.stuck=false;
    setStatus("Movimiento deshecho.");render();
  },

  /* Cuatro Ases */
  asesCard(col){
    if(!G||G.type!=="cuatroases"||G.over)return;
    if(G.selected===col){
      const top=G.columns[col][G.columns[col].length-1];
      App.asesFoundation(top.s);return;
    }
    if(G.selected!==null){App.asesMoveTo(col);return}
    G.selected=col;G.hintIds=[];render();
  },
  asesEmpty(col){
    if(!G||G.type!=="cuatroases")return;
    if(G.selected!==null)App.asesMoveTo(col);
    else{setStatus("Selecciona primero la carta superior de una columna.");render()}
  },
  asesMoveTo(col){
    const from=G.selected,card=G.columns[from][G.columns[from].length-1];
    const dest=G.columns[col],top=dest[dest.length-1];
    if(!asesCanStack(card,top)){
      sfx.bad();
      setStatus("<b>No encaja:</b> sobre otra columna solo va el mismo palo un número menor (o a una columna vacía).");
      render();return;
    }
    asesSnapshot();
    G.columns[from].pop();dest.push(card);
    asesAfterMove("Mueves el <b>"+cardName(card)+"</b> a la columna "+(col+1)+".");
  },
  asesFoundation(suit){
    if(!G||G.type!=="cuatroases"||G.over)return;
    if(G.selected===null){setStatus("Selecciona primero una carta superior.");render();return}
    const from=G.selected,card=G.columns[from][G.columns[from].length-1];
    if(card.s!==suit||!asesCanFoundation(card)){
      sfx.bad();
      setStatus("<b>Todavía no sube:</b> la base de "+SUIT_NAME[card.s].toLowerCase()+" espera el "
        +rankLabel(RANKS[G.foundations[card.s].length])+".");
      render();return;
    }
    asesSnapshot();
    G.columns[from].pop();G.foundations[suit].push(card);
    asesAfterMove("Subes el <b>"+cardName(card)+"</b> a su base.");
  },
  asesDeal(){
    if(!G||G.type!=="cuatroases"||!G.deck.length||G.over)return;
    asesSnapshot();
    for(let c=0;c<4&&G.deck.length;c++)G.columns[c].push(G.deck.pop());
    asesAfterMove("Nueva fila repartida. Quedan "+G.deck.length+" en el mazo.");
  },
  asesUndo(){
    if(!G||G.type!=="cuatroases"||!G.history.length)return;
    const s=JSON.parse(G.history.pop());
    G.columns=s.columns;G.deck=s.deck;G.foundations=s.foundations;G.moves=s.moves;
    G.selected=null;G.hintIds=[];G.over=false;G.stuck=false;
    setStatus("Movimiento deshecho.");render();
  },

  /* Pirámide */
  piramidePick(key){
    if(!G||G.type!=="piramide"||G.over)return;
    const card=piramideCardOf(key);
    if(!card)return;
    if(G.selected.includes(key)){
      G.selected=G.selected.filter(k=>k!==key);render();return;
    }
    G.selected.push(key);G.hintKeys=[];
    const sum=G.selected.reduce((a,k)=>a+piramideVal(piramideCardOf(k)),0);
    if(sum===12){
      piramideSnapshot();
      const names=G.selected.map(k=>cardName(piramideCardOf(k)));
      for(const k of G.selected){
        if(k==="waste")G.waste.pop();
        else{const parts=k.split("-");G.rows[+parts[1]][+parts[2]]=null}
      }
      G.selected=[];
      piramideAfterMove("Retiras "+names.join(" + ")+" (suma 12).");
    }else if(sum>12){
      sfx.bad();G.selected=[];
      setStatus("<b>Te pasas de 12.</b> Selección anulada; prueba otra combinación.");
      render();
    }else{
      setStatus("Carta marcada. Toca otra libre para completar el 12, o tócala de nuevo para soltarla.");
      render();
    }
  },
  piramideDraw(){
    if(!G||G.type!=="piramide"||!G.stock.length||G.over)return;
    piramideSnapshot();G.selected=[];
    G.waste.push(G.stock.pop());
    piramideAfterMove("Robas el <b>"+cardName(G.waste[G.waste.length-1])+"</b> al descarte.");
  },
  piramideRecycle(){
    if(!G||G.type!=="piramide"||G.stock.length||!G.waste.length||G.recycles<=0)return;
    piramideSnapshot();G.selected=[];
    G.stock=G.waste.reverse();G.waste=[];G.recycles--;
    piramideAfterMove("Das la vuelta al descarte. Te quedan "+G.recycles+" vueltas.");
  },
  piramideUndo(){
    if(!G||G.type!=="piramide"||!G.history.length)return;
    const s=JSON.parse(G.history.pop());
    G.rows=s.rows;G.stock=s.stock;G.waste=s.waste;G.recycles=s.recycles;G.moves=s.moves;
    G.selected=[];G.hintKeys=[];G.over=false;G.stuck=false;
    setStatus("Movimiento deshecho.");render();
  }
};
if(typeof window!=="undefined")window.App=App;
if(typeof document!=="undefined")render();
if(typeof module!=="undefined"&&module.exports){
  module.exports={SUITS,RANKS,spanishDeck,briscaPts,STRENGTH,escobaVal,chinchonVal,piramideVal,
    unoDeck,unoPlayable,unoAIChoose,unoBestColor,unoPoints,trickWinnerIdx,legalTrickCards,
    trickAIChoose,captureSubsets,escobaAIChoose,chinchonEval,chinchonBestDiscard,isChinchon,
    cinquilloPlayable,cinquilloAIChoose,julepeHandStrength,seqOf,chinchonPotential};
}
