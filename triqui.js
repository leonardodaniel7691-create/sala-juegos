injectCSS(`
.score{display:flex;gap:8px;text-align:center;margin-bottom:6px}
.score div{flex:1;padding:10px 6px;border-radius:18px;background:#2a2250;border:2px solid #4b4285;font-size:.85rem;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.score div.turn{border-color:#a58bff;animation:tp 1.2s ease-in-out infinite}
@keyframes tp{50%{transform:scale(1.04)}}
.score b{display:block;font-size:1.6rem}
.wrap{position:relative;aspect-ratio:1;margin-bottom:12px}
.board{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;width:100%;height:100%}
.cell{border-radius:18px;background:#2a2250;border:2px solid #4b4285;font-size:min(16vw,5rem);font-weight:800;line-height:1;padding:0;cursor:pointer}
.cell.win{background:#6b5a10}
.cell.hint{outline:3px dashed #a58bff;outline-offset:-6px}
.pop{animation:pop .3s ease}
@keyframes pop{0%{transform:scale(.3)}70%{transform:scale(1.15)}100%{transform:scale(1)}}
.svgline{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.dl{animation:draw .5s ease forwards}
@keyframes draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
.score div{background:rgba(20,12,50,.8)}
.score div.turn{box-shadow:0 0 18px rgba(95,240,255,.7);border-color:#5ff0ff}
.cell,.nc{background:rgba(20,12,50,.85)}
.cell:hover,.nc:hover{box-shadow:0 0 14px rgba(165,139,255,.6)}
.cell.win,.nc.hit{box-shadow:0 0 16px rgba(255,80,120,.7)}
.dl{filter:drop-shadow(0 0 6px #5ff0ff)}
`);

/* ===== Juego: Triqui (módulo) ===== */
MODS.triqui=(()=>{
  const L=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const win=a=>{for(const l of L)if(a[l[0]]&&a[l[0]]==a[l[1]]&&a[l[0]]==a[l[2]])return l;return null};
  const empt=a=>a.map((v,i)=>v?-1:i).filter(i=>i>=0);
  const other=s=>s=='X'?'O':'X';
  const sym=s=>s=='X'?'❌':'⭕';
  let box,c,S,cells=[];
  const q=s=>box.querySelector(s);
  const need=()=>(S.bo+1)/2;
  const cpuSym=()=>other(S.me);
  const nameOf=s=>S.mode=='cpu'?(s==S.me?c.name():'Máquina 🤖'):(s==S.me?c.name():(c.rival()||'Rival'));

  const HTML=`
  <div class="card" id="tS">
   <div class="lbl">Modo</div>
   <div class="row"><button class="chip on" data-m="cpu">🤖 Contra la máquina</button><button class="chip" data-m="online">🌐 En línea</button></div>
   <div id="tCpu">
    <div class="lbl">Dificultad</div>
    <div class="row"><button class="chip" data-d="0">😊 Fácil</button><button class="chip on" data-d="1">🙂 Medio</button><button class="chip" data-d="2">😎 Imposible</button></div>
    <div class="lbl">Tú juegas con</div>
    <div class="row"><button class="chip on" data-s="X">❌</button><button class="chip" data-s="O">⭕</button></div>
   </div>
   <div class="lbl">Colores</div>
   <div class="row"><button class="cb on" data-c="X:Rojo">❌ Rojo</button><button class="cb" data-c="X:Azul">❌ Azul</button></div>
   <div class="row"><button class="cb" data-c="O:Rojo">⭕ Rojo</button><button class="cb on" data-c="O:Azul">⭕ Azul</button></div>
   <div class="lbl">Serie</div>
   <div class="row"><button class="chip" data-b="1">1 partida</button><button class="chip on" data-b="3">Mejor de 3</button><button class="chip" data-b="5">Mejor de 5</button></div>
   <div class="lbl">Quién empieza</div>
   <div class="row"><button class="chip on" data-f="X">❌</button><button class="chip" data-f="O">⭕</button><button class="chip" data-f="azar">🎲 Azar</button></div>
   <button class="big" id="tGo">▶ Empezar</button>
   <div class="muted" id="tMsg" style="text-align:center;margin-top:6px"></div>
  </div>
  <div class="card hide" id="tG">
   <div class="score"><div id="tP1"></div><div id="tPd"></div><div id="tP2"></div></div>
   <div class="muted" id="tSerie" style="text-align:center"></div>
   <div class="tStatus" id="tStatus"></div>
   <div class="wrap"><div class="board" id="tBoard"></div><svg class="svgline" id="tLine" viewBox="0 0 300 300"></svg></div>
   <div class="row"><button class="sec" id="tHint">💡 Pista</button><button class="sec" id="tUndo">↩️ Deshacer</button></div>
   <button class="big" id="tAgain">🔄 Siguiente partida</button>
   <button class="sec" id="tBack" style="width:100%">⚙️ Cambiar ajustes</button>
  </div>`;

  function paintCells(){
    cells.forEach((el,i)=>{el.textContent=S.b[i]?sym(S.b[i]):'';el.className='cell';el.style.color=S.b[i]?S.cfg[S.b[i]]:''});
  }
  function render(){
    q('#tP1').innerHTML=`<b style="color:${S.cfg.X}">${S.sw.X}</b>${sym('X')} ${nameOf('X')}`;
    q('#tP2').innerHTML=`<b style="color:${S.cfg.O}">${S.sw.O}</b>${sym('O')} ${nameOf('O')}`;
    q('#tPd').innerHTML=`<b>${S.dr}</b>Empates`;
    q('#tP1').classList.toggle('turn',!S.over&&S.turn=='X');
    q('#tP2').classList.toggle('turn',!S.over&&S.turn=='O');
    q('#tSerie').textContent=`Mejor de ${S.bo} · gana quien llegue a ${need()} victorias`;
    q('#tUndo').disabled=S.over||!S.moves.length||S.mode=='online';
    q('#tHint').style.display=(S.mode=='cpu'&&S.diff==0)?'':'none';
    if(!S.over){
      const mine=S.mode=='online'&&S.turn==S.me;
      q('#tStatus').innerHTML=(mine?'¡Tu turno! ':'Turno de '+nameOf(S.turn)+' ')+`<span style="color:${S.cfg[S.turn]}">${sym(S.turn)}</span>`;
    }
  }
  function newGame(){
    clearTimeout(S.timer);
    S.b=Array(9).fill('');S.moves=[];S.over=false;S.turn=S.first;
    q('#tLine').innerHTML='';paintCells();render();maybeCpu();
  }
  function doAgain(){
    if(S.next=='serie'){S.sw={X:0,O:0};S.dr=0}
    if(S.azar)S.first=Math.random()<.5?'X':'O';
    newGame();
  }
  function begin(mode,me,bo,first,azar){
    S.mode=mode;S.me=me;S.bo=bo;S.first=first;S.azar=!!azar;S.started=true;
    S.sw={X:0,O:0};S.dr=0;S.next='game';
    q('#tS').classList.add('hide');q('#tG').classList.remove('hide');
    newGame();
  }
  function canPlay(){return S.mode=='online'?S.turn==S.me:S.turn!=cpuSym()}
  function play(i){
    if(!S.started||S.over||S.b[i]||!canPlay())return;
    move(i);
    if(S.mode=='online')c.send({type:'move',i});
  }
  function move(i){
    S.moves.push({i,s:S.turn});S.b[i]=S.turn;
    const el=cells[i];el.textContent=sym(S.turn);el.style.color=S.cfg[S.turn];el.classList.add('pop');
    sound.place();
    const w=win(S.b);
    if(w){endGame(S.turn,w);return}
    if(S.b.every(x=>x)){endGame(null);return}
    S.turn=other(S.turn);render();maybeCpu();
  }
  function drawLine(w){
    const pt=k=>[(k%3)*100+50,Math.floor(k/3)*100+50];
    const [x1,y1]=pt(w[0]),[x2,y2]=pt(w[2]);
    q('#tLine').innerHTML=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${S.cfg[S.b[w[0]]]}" stroke-width="12" stroke-linecap="round" opacity=".85" pathLength="1" stroke-dasharray="1" class="dl"/>`;
  }
  function endGame(s,w){
    S.over=true;
    if(typeof registrarResultado==='function')registrarResultado('triqui',w?(s==S.me?'win':'loss'):'draw');
    if(w){
      w.forEach(k=>cells[k].classList.add('win'));drawLine(w);
      S.sw[s]++;sound.win();confetti();
      const done=S.sw[s]>=need();
      S.next=done?'serie':'game';
      q('#tAgain').textContent=done?'🔁 Nueva serie':'🔄 Siguiente partida';
      render();
      q('#tStatus').textContent=done?'🏆 ¡'+nameOf(s)+' gana la serie!':'🎉 ¡Ganó '+nameOf(s)+'!';
    }else{
      S.dr++;sound.draw();S.next='game';
      q('#tAgain').textContent='🔄 Siguiente partida';
      render();q('#tStatus').textContent='🤝 ¡Empate!';
    }
    S.first=other(S.first);
    q('#tAgain').disabled=S.mode=='online'&&S.me!='X';
  }
  function maybeCpu(){
    if(!S.over&&S.started&&S.mode=='cpu'&&S.turn==cpuSym())S.timer=setTimeout(()=>{if(!S.over)move(pick())},450);
  }
  function undo(){
    if(S.mode=='online'||S.over||!S.moves.length)return;
    clearTimeout(S.timer);
    if(S.moves.length&&S.moves[S.moves.length-1].s==cpuSym())S.moves.pop();
    if(S.moves.length)S.moves.pop();
    S.turn=S.moves.length%2==0?S.first:other(S.first);
    S.b=Array(9).fill('');S.moves.forEach(m=>S.b[m.i]=m.s);
    q('#tLine').innerHTML='';paintCells();render();maybeCpu();
  }
  function finder(s){for(const i of empt(S.b)){const t=S.b.slice();t[i]=s;if(win(t))return i}return -1}
  function mm(a,t,cm,h,d){
    const w=win(a);if(w)return a[w[0]]==cm?10-d:d-10;
    const e=empt(a);if(!e.length)return 0;
    let r=t==cm?-99:99;
    for(const i of e){const n=a.slice();n[i]=t;const v=mm(n,t==cm?h:cm,cm,h,d+1);r=t==cm?Math.max(r,v):Math.min(r,v)}
    return r;
  }
  function best(p,rv){
    const e=empt(S.b);let bv=-99,mv=e[0];
    for(const i of e){const t=S.b.slice();t[i]=p;const v=mm(t,rv,p,rv,0);if(v>bv){bv=v;mv=i}}
    return mv;
  }
  function pick(){
    const e=empt(S.b),cs=cpuSym();
    if(S.diff==0)return e[Math.random()*e.length|0];
    if(S.diff==1){let i=finder(cs);if(i<0)i=finder(S.me);return i>=0?i:e[Math.random()*e.length|0]}
    return best(cs,S.me);
  }
  function refreshSetup(){
    box.querySelectorAll('[data-m]').forEach(x=>x.classList.toggle('on',x.dataset.m==S.mode));
    q('#tCpu').classList.toggle('hide',S.mode!='cpu');
    const guestWait=S.mode=='online'&&c.role()!='host';
    q('#tGo').style.display=guestWait?'none':'';
    q('#tMsg').textContent=guestWait?'Esperando a que el anfitrión empiece la partida…':'';
    box.querySelectorAll('[data-c]').forEach(x=>{const [s,n]=x.dataset.c.split(':');x.classList.toggle('on',S.cfg[s]==COL[n])});
  }
  function pickGroup(attr,fn){
    box.querySelectorAll('['+attr+']').forEach(x=>x.onclick=()=>{
      box.querySelectorAll('['+attr+']').forEach(y=>y.classList.remove('on'));x.classList.add('on');fn(x);
    });
  }

  return{
    id:'triqui',name:'Triqui',icon:'⭕❌',ok:true,
    mount(b,context){
      box=b;c=context;
      S={mode:'cpu',me:'X',diff:1,bo:3,fOpt:'X',cfg:{X:COL.Rojo,O:COL.Azul},b:[],moves:[],turn:'X',first:'X',azar:false,
         over:false,sw:{X:0,O:0},dr:0,started:false,timer:null,next:'game'};
      box.innerHTML=HTML;
      cells=[];
      const bd=q('#tBoard');
      for(let i=0;i<9;i++){const el=document.createElement('button');el.className='cell';el.onclick=()=>play(i);bd.appendChild(el);cells.push(el)}
      box.querySelectorAll('[data-m]').forEach(x=>x.onclick=()=>{
        if(x.dataset.m=='online'&&!c.linked()){q('#tMsg').textContent='Primero crea o únete a una sala arriba.';return}
        S.mode=x.dataset.m;refreshSetup();
      });
      pickGroup('data-d',x=>S.diff=+x.dataset.d);
      pickGroup('data-s',x=>S.me=x.dataset.s);
      pickGroup('data-b',x=>S.bo=+x.dataset.b);
      pickGroup('data-f',x=>S.fOpt=x.dataset.f);
      box.querySelectorAll('[data-c]').forEach(x=>x.onclick=()=>{
        const [s,n]=x.dataset.c.split(':'),o=other(s);
        if(S.cfg[o]==COL[n])S.cfg[o]=S.cfg[s];
        S.cfg[s]=COL[n];refreshSetup();
        if(S.started)paintCells();
      });
      q('#tGo').onclick=()=>{
        if(S.mode=='online'){
          if(!c.linked()){q('#tMsg').textContent='Tu rival debe estar conectado.';return}
          const f=S.fOpt=='azar'?(Math.random()<.5?'X':'O'):S.fOpt;
          c.send({type:'start',bo:S.bo,first:f});
          begin('online','X',S.bo,f,false);
        }else{
          const f=S.fOpt=='azar'?(Math.random()<.5?'X':'O'):S.fOpt;
          begin('cpu',S.me,S.bo,f,S.fOpt=='azar');
        }
      };
      q('#tAgain').onclick=()=>{
        if(S.mode=='online'){if(S.me!='X')return;c.send({type:'again'})}
        doAgain();
      };
      q('#tHint').onclick=()=>{
        if(S.over||S.turn!=S.me||S.mode!='cpu')return;
        const i=best(S.me,cpuSym());
        cells.forEach(el=>el.classList.remove('hint'));cells[i].classList.add('hint');
      };
      q('#tUndo').onclick=undo;
      q('#tBack').onclick=()=>{clearTimeout(S.timer);S.started=false;q('#tG').classList.add('hide');q('#tS').classList.remove('hide');refreshSetup()};
      refreshSetup();
    },
    unmount(){if(S)clearTimeout(S.timer);if(box)box.innerHTML=''},
    net(d){
      if(d.type=='start'){begin('online','O',d.bo,d.first,false);return}
      if(d.type=='move'){if(S.started&&S.mode=='online'&&!S.over&&S.turn!=S.me&&!S.b[d.i])move(d.i);return}
      if(d.type=='again'){doAgain()}
    }
  };
})();

