injectCSS(`
.dboard{display:grid;grid-template-columns:repeat(8,1fr);border:4px solid #4b4285;border-radius:12px;overflow:hidden}
.dsq{aspect-ratio:1;display:flex;align-items:center;justify-content:center;border:0;padding:0;cursor:pointer;min-width:0}
.dsq.dark{background:#4a3c8a}
.dsq.light{background:#c9bfee;cursor:default}
.dsq.sel{outline:3px solid #ffd54f;outline-offset:-3px}
.dsq.tgt{outline:3px dashed #7bd389;outline-offset:-5px}
.pc{width:74%;height:74%;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:1.1rem;color:#222;box-shadow:inset 0 -4px 0 rgba(0,0,0,.25)}
.pc.w{background:#fff}
.pc.b{background:#e53935;color:#fff}
.dsq.dark{background:linear-gradient(135deg,#5a2fa0,#2a1560)}
.dsq.light{background:rgba(201,191,238,.35)}
.dsq.tgt{box-shadow:inset 0 0 14px #7bd389}
.pc.w{box-shadow:0 0 12px #fff,inset 0 -4px 0 rgba(0,0,0,.25)}
.pc.b{box-shadow:0 0 12px #ff4d6d,inset 0 -4px 0 rgba(0,0,0,.25)}
`);

/* ===== Juego: Damas (módulo) ===== */
MODS.damas=(()=>{
  const N=8,DIRS=[[-1,-1],[-1,1],[1,-1],[1,1]];
  const rc=i=>[(i/N)|0,i%N], id=(r,k)=>r*N+k, inb=(r,k)=>r>=0&&k>=0&&r<N&&k<N;
  const opp=s=>s=='w'?'b':'w';
  const DHTML=`
  <div class="card" id="dS">
   <div class="lbl">Modo</div>
   <div class="row"><button class="chip on" data-dm="cpu">🤖 Contra la máquina</button><button class="chip" data-dm="online">🌐 En línea</button></div>
   <div id="dCpu">
    <div class="lbl">Dificultad</div>
    <div class="row"><button class="chip" data-dd="0">😊 Fácil</button><button class="chip on" data-dd="1">🙂 Medio</button><button class="chip" data-dd="2">😎 Difícil</button></div>
    <div class="lbl">Tú juegas con</div>
    <div class="row"><button class="chip on" data-dc="w">⚪ Blancas (empiezan)</button><button class="chip" data-dc="b">🔴 Rojas</button></div>
   </div>
   <button class="big" id="dGo">▶ Empezar</button>
   <div class="muted" id="dMsg" style="text-align:center;margin-top:6px"></div>
  </div>
  <div class="card hide" id="dG">
   <div class="tStatus" id="dSt"></div>
   <div class="muted" id="dNote" style="text-align:center"></div>
   <div class="dboard" id="dBoard" style="margin-top:8px"></div>
   <div class="row"><button class="sec" id="dRes">🏳️ Rendirse</button><button class="sec" id="dBack">⚙️ Ajustes</button></div>
   <button class="big hide" id="dAgain">🔄 Nueva partida</button>
  </div>`;
  let box,c,S,sqEls=[];
  const q=s=>box.querySelector(s);
  function initBoard(){
    const b=Array(64).fill(null);
    for(let r=0;r<N;r++)for(let k=0;k<N;k++){
      if((r+k)%2==1){if(r<3)b[id(r,k)]={c:'b',k:false};else if(r>4)b[id(r,k)]={c:'w',k:false}}
    }
    return b;
  }
  function capsFrom(b,s,col){
    const p=b[s],out=[],[r,k0]=rc(s);
    DIRS.forEach(([dr,dc])=>{
      if(!p.k&&dr!=(p.c=='w'?-1:1))return;
      let rr=r+dr,cc=k0+dc;
      if(p.k)while(inb(rr,cc)&&!b[id(rr,cc)]){rr+=dr;cc+=dc}
      if(!inb(rr,cc))return;
      const e=id(rr,cc);
      if(!b[e]||b[e].c==col)return;
      let lr=rr+dr,lc=cc+dc;
      while(inb(lr,lc)&&!b[id(lr,lc)]){
        const land=id(lr,lc),nb=b.slice();
        nb[s]=null;nb[e]=null;nb[land]={c:col,k:p.k};
        const sub=capsFrom(nb,land,col);
        if(sub.length)sub.forEach(x=>out.push({path:[land,...x.path],caps:[e,...x.caps]}));
        else out.push({path:[land],caps:[e]});
        if(!p.k)break;
        lr+=dr;lc+=dc;
      }
    });
    return out;
  }
  function legal(b,col){
    const caps=[],simple=[];
    for(let s=0;s<64;s++){
      const p=b[s];if(!p||p.c!=col)continue;
      capsFrom(b,s,col).forEach(x=>caps.push({from:s,path:[s,...x.path],caps:x.caps}));
      const [r,k]=rc(s);
      DIRS.forEach(([dr,dc])=>{
        if(!p.k&&dr!=(col=='w'?-1:1))return;
        let rr=r+dr,cc=k+dc;
        while(inb(rr,cc)&&!b[id(rr,cc)]){simple.push({from:s,path:[s,id(rr,cc)],caps:[]});if(!p.k)break;rr+=dr;cc+=dc}
      });
    }
    return caps.length?caps:simple;
  }
  function apply(b,mv){
    const nb=b.slice(),p=nb[mv.from];
    nb[mv.from]=null;mv.caps.forEach(x=>nb[x]=null);
    const last=mv.path[mv.path.length-1],[r]=rc(last);
    const pro=(p.c=='w'&&r==0)||(p.c=='b'&&r==N-1);
    nb[last]={c:p.c,k:p.k||pro};
    return nb;
  }
  function evalB(b,me){
    let v=0;
    for(let s=0;s<64;s++){
      const p=b[s];if(!p)continue;
      const [r]=rc(s);
      const val=(p.k?1.6:1)+(p.c=='w'?(N-1-r):r)*0.03;
      v+=p.c==me?val:-val;
    }
    return v;
  }
  function search(b,turn,d,me){
    const ms=legal(b,turn);
    if(!ms.length)return turn==me?-100:100;
    if(d==0)return evalB(b,me);
    let best=turn==me?-1e9:1e9;
    for(const m of ms){const v=search(apply(b,m),opp(turn),d-1,me);best=turn==me?Math.max(best,v):Math.min(best,v)}
    return best;
  }
  function cpuPick(){
    const ms=legal(S.b,S.cpu).sort(()=>Math.random()-.5);
    if(S.diff==0)return ms[0];
    const d=S.diff==1?0:2;
    let best=-1e9,mv=ms[0];
    for(const m of ms){const v=search(apply(S.b,m),opp(S.cpu),d,S.cpu);if(v>best){best=v;mv=m}}
    return mv;
  }
  const canHuman=()=>!S.over&&S.started&&S.turn==S.me&&(S.mode=='cpu'||S.mode=='online');
  function checkNext(){if(!legal(S.b,S.turn).length){S.over=true;S.won=opp(S.turn)}}
  function makeMove(mv,remote){
    S.sel=null;S.b=apply(S.b,mv);sound.place();
    if(!remote&&S.mode=='online')c.send({type:'mv',path:mv.path});
    S.turn=opp(S.turn);
    checkNext();
    if(S.over){
      if(typeof registrarResultado==='function')registrarResultado('damas',S.won==S.me?'win':'loss');
      if(S.won==S.me){sound.win();confetti()}else sound.draw()
    }
    render();
    maybeCpu();
  }
  function maybeCpu(){
    if(!S.over&&S.started&&S.mode=='cpu'&&S.turn==S.cpu)S.timer=setTimeout(()=>{if(!S.over)makeMove(cpuPick(),true)},500);
  }
  function selectPiece(i){
    const cands=legal(S.b,S.turn).filter(m=>m.from==i);
    if(!cands.length){q('#dMsg').textContent='Esa ficha no puede moverse (quizá debes capturar con otra)';S.sel=null;render();return}
    q('#dMsg').textContent='';
    S.sel={from:i,path:[i],cands};render();
  }
  function clickSq(i){
    if(!canHuman())return;
    const own=S.b[i]&&S.b[i].c==S.turn;
    if(S.sel){
      if(i==S.sel.from){S.sel=null;render();return}
      if(own){selectPiece(i);return}
      const pos=S.sel.path.length;
      const next=S.sel.cands.filter(m=>m.path[pos]==i);
      if(!next.length)return;
      S.sel.path.push(i);S.sel.cands=next;
      if(next.length==1||next.every(m=>m.path.length==S.sel.path.length))makeMove(next[0]);
      else render();
      return;
    }
    if(own)selectPiece(i);
  }
  function render(){
    const targets=S.sel?[...new Set(S.sel.cands.map(m=>m.path[S.sel.path.length]).filter(x=>x!=undefined))]:[];
    sqEls.forEach((el,i)=>{
      const p=S.b[i];
      el.className='dsq '+((Math.floor(i/N)+i%N)%2?'dark':'light')+(S.sel&&S.sel.from==i?' sel':'')+(targets.includes(i)?' tgt':'');
      el.innerHTML=p?`<span class="pc ${p.c}">${p.k?'♛':''}</span>`:'';
    });
    let t;
    if(S.over)t=S.won==S.me?'🏆 ¡Ganaste!':'💥 Perdiste';
    else t=S.turn==S.me?'🎯 Tu turno ('+(S.me=='w'?'blancas':'rojas')+')':(S.mode=='cpu'?'Turno de la máquina…':'Turno de tu rival…');
    q('#dSt').textContent=t;
    const cnt=col=>S.b.filter(p=>p&&p.c==col).length;
    q('#dNote').textContent=(S.mode=='cpu'?'Contra la máquina':'En línea')+' · Blancas: '+cnt('w')+' · Rojas: '+cnt('b');
    q('#dAgain').classList.toggle('hide',!(S.over&&(S.mode=='cpu'||c.role()=='host')));
    q('#dRes').style.display=S.over?'none':'';
  }
  function begin(me){
    clearTimeout(S.timer);
    S.me=me;S.cpu=opp(me);S.b=initBoard();S.turn='w';S.over=false;S.won=null;S.sel=null;S.started=true;
    q('#dS').classList.add('hide');q('#dG').classList.remove('hide');
    render();maybeCpu();
  }
  function refreshSetup(){
    box.querySelectorAll('[data-dm]').forEach(x=>x.classList.toggle('on',x.dataset.dm==S.mode));
    q('#dCpu').classList.toggle('hide',S.mode!='cpu');
    const guestWait=S.mode=='online'&&c.role()!='host';
    q('#dGo').style.display=guestWait?'none':'';
    q('#dMsg').textContent=guestWait?'Esperando a que el anfitrión empiece la partida…':'';
    box.querySelectorAll('[data-dc]').forEach(x=>x.classList.toggle('on',x.dataset.dc==S.pickColor));
  }
  return{
    id:'damas',name:'Damas',icon:'♟️',ok:true,
    mount(b,context){
      box=b;c=context;
      S={mode:c.role()=='guest'?'online':'cpu',diff:1,pickColor:'w',me:'w',cpu:'b',b:initBoard(),turn:'w',
         over:false,won:null,sel:null,started:false,timer:null};
      box.innerHTML=DHTML;
      const bd=q('#dBoard');sqEls=[];
      for(let i=0;i<64;i++){const el=document.createElement('button');el.className='dsq';el.onclick=()=>clickSq(i);bd.appendChild(el);sqEls.push(el)}
      box.querySelectorAll('[data-dm]').forEach(x=>x.onclick=()=>{
        if(x.dataset.dm=='online'&&!c.linked()){q('#dMsg').textContent='Primero crea o únete a una sala arriba.';return}
        S.mode=x.dataset.dm;refreshSetup();
      });
      box.querySelectorAll('[data-dd]').forEach(x=>x.onclick=()=>{box.querySelectorAll('[data-dd]').forEach(y=>y.classList.remove('on'));x.classList.add('on');S.diff=+x.dataset.dd});
      box.querySelectorAll('[data-dc]').forEach(x=>x.onclick=()=>{S.pickColor=x.dataset.dc;refreshSetup()});
      q('#dGo').onclick=()=>{
        if(S.mode=='online'){
          if(!c.linked()){q('#dMsg').textContent='Tu rival debe estar conectado.';return}
          c.send({type:'start'});begin('w');
        }else begin(S.pickColor);
      };
      q('#dRes').onclick=()=>{
        if(S.over)return;
        if(S.mode=='online')c.send({type:'resign'});
        S.over=true;S.won=opp(S.me);sound.draw();render();
      };
      q('#dAgain').onclick=()=>{
        if(S.mode=='online'){if(c.role()!='host')return;c.send({type:'reset'})}
        begin(S.me);
      };
      q('#dBack').onclick=()=>{clearTimeout(S.timer);S.started=false;q('#dG').classList.add('hide');q('#dS').classList.remove('hide');refreshSetup()};
      refreshSetup();
    },
    unmount(){if(S)clearTimeout(S.timer);if(box)box.innerHTML=''},
    net(d){
      if(!S)return;
      if(d.type=='start'){S.mode='online';begin('b');return}
      if(d.type=='mv'){
        if(S.over||S.turn==S.me)return;
        const key=d.path.join(',');
        const mv=legal(S.b,S.turn).find(m=>m.path.join(',')==key);
        if(mv)makeMove(mv,true);
        return;
      }
      if(d.type=='resign'){S.over=true;S.won=S.me;sound.win();render();return}
      if(d.type=='reset'){begin(S.me)}
    }
  };
})();

