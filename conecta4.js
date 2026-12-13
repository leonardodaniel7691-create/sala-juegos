/* Estilos de Conecta 4: se aplican solo cuando el juego se carga */
injectCSS(`
.c4head{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin-bottom:6px}
.c4head button{padding:6px 0;border-radius:10px;border:2px solid #4b4285;background:transparent;color:#f1eeff;cursor:pointer;font-size:1rem}
.c4head button:disabled{opacity:.25;cursor:default}
.c4grid{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;padding:10px;background:linear-gradient(180deg,#1d2fa0,#0f1a66);border-radius:18px;box-shadow:0 0 18px rgba(60,120,255,.4)}
.c4{aspect-ratio:1;border-radius:50%;background:#0b1560;border:0;padding:0;min-width:0;cursor:pointer;box-shadow:inset 0 3px 6px rgba(0,0,0,.5)}
.c4.R{background:radial-gradient(circle at 35% 30%,#ff8a80,#e53935 60%);box-shadow:0 0 10px rgba(255,80,80,.6)}
.c4.A{background:radial-gradient(circle at 35% 30%,#fff59d,#fbc02d 60%);box-shadow:0 0 10px rgba(255,220,80,.6)}
.c4.win{outline:3px solid #fff;outline-offset:-3px;animation:pop .6s ease infinite alternate}
.c4.drop{animation:falldrop .35s ease-in}
@keyframes falldrop{from{transform:translateY(-40px);opacity:.4}to{transform:none;opacity:1}}
`);

MODS.conecta4=(()=>{
  const R=6,C=7;
  const opp=s=>s=='R'?'A':'R';
  const NAME={R:'Rojas',A:'Amarillas'};
  const DHTML=`
  <div class="card" id="cS">
   <div class="lbl">Modo</div>
   <div class="row"><button class="chip on" data-cm="cpu">🤖 Contra la máquina</button><button class="chip" data-cm="online">🌐 En línea</button></div>
   <div id="cCpu">
    <div class="lbl">Dificultad</div>
    <div class="row"><button class="chip" data-cd="0">😊 Fácil</button><button class="chip on" data-cd="1">🙂 Medio</button><button class="chip" data-cd="2">😎 Difícil</button></div>
    <div class="lbl">Tú juegas con</div>
    <div class="row"><button class="chip on" data-cc="R">🔴 Rojas (empiezan)</button><button class="chip" data-cc="A">🟡 Amarillas</button></div>
   </div>
   <button class="big" id="cGo">▶ Empezar</button>
   <div class="muted" id="cMsg" style="text-align:center;margin-top:6px"></div>
  </div>
  <div class="card hide" id="cG">
   <div class="tStatus" id="cSt"></div>
   <div class="muted" id="cNote" style="text-align:center"></div>
   <div class="c4head" id="cHead"></div>
   <div class="c4grid" id="cGrid"></div>
   <div class="row" style="margin-top:10px"><button class="sec" id="cRes">🏳️ Rendirse</button><button class="sec" id="cBack">⚙️ Ajustes</button></div>
   <button class="big hide" id="cAgain">🔄 Nueva partida</button>
  </div>`;

  let box,c,S,cellEls=[],headEls=[];
  const q=s=>box.querySelector(s);
  const at=(r,k)=>r*C+k;

  function dropCol(b,col,p){
    for(let r=R-1;r>=0;r--){
      if(!b[at(r,col)]){const nb=b.slice();nb[at(r,col)]=p;return{b:nb,r}}
    }
    return null;
  }
  function winLine(b){
    const dirs=[[0,1],[1,0],[1,1],[1,-1]];
    for(let r=0;r<R;r++)for(let k=0;k<C;k++){
      const p=b[at(r,k)];if(!p)continue;
      for(const [dr,dk] of dirs){
        const line=[];
        for(let s=0;s<4;s++){
          const rr=r+dr*s,kk=k+dk*s;
          if(rr<0||rr>=R||kk<0||kk>=C||b[at(rr,kk)]!==p)break;
          line.push(at(rr,kk));
        }
        if(line.length==4)return line;
      }
    }
    return null;
  }
  const legalCols=b=>[0,1,2,3,4,5,6].filter(k=>!b[at(0,k)]);

  /* Máquina */
  function windowsScore(b,me){
    let v=0;
    const dirs=[[0,1],[1,0],[1,1],[1,-1]];
    for(let r=0;r<R;r++)for(let k=0;k<C;k++)for(const [dr,dk] of dirs){
      const cells=[];
      for(let s=0;s<4;s++){
        const rr=r+dr*s,kk=k+dk*s;
        if(rr<0||rr>=R||kk<0||kk>=C)break;
        cells.push(b[at(rr,kk)]);
      }
      if(cells.length<4)continue;
      const mine=cells.filter(x=>x==me).length,theirs=cells.filter(x=>x&&x!=me).length;
      if(theirs&&mine)continue;
      if(mine==3)v+=5;else if(mine==2)v+=2;
      if(theirs==3)v-=4;else if(theirs==2)v-=1;
    }
    for(let r=0;r<R;r++)if(b[at(r,3)]==me)v+=3;
    return v;
  }
  function search(b,turn,d,me,alpha,beta){
    const w=winLine(b);
    if(w)return b[w[0]]==me?1000+d:-1000-d;
    const cols=legalCols(b);
    if(!cols.length)return 0;
    if(d==0)return windowsScore(b,me);
    if(turn==me){
      let best=-1e9;
      for(const k of cols){const n=dropCol(b,k,turn);best=Math.max(best,search(n.b,opp(turn),d-1,me,alpha,beta));alpha=Math.max(alpha,best);if(beta<=alpha)break}
      return best;
    }
    let best=1e9;
    for(const k of cols){const n=dropCol(b,k,turn);best=Math.min(best,search(n.b,opp(turn),d-1,me,alpha,beta));beta=Math.min(beta,best);if(beta<=alpha)break}
    return best;
  }
  function cpuPick(){
    const cols=legalCols(S.b),cpu=opp(S.me);
    if(S.diff==0)return cols[Math.random()*cols.length|0];
    if(S.diff==1){
      for(const k of cols){const n=dropCol(S.b,k,cpu);if(winLine(n.b))return k}
      for(const k of cols){const n=dropCol(S.b,k,S.me);if(winLine(n.b))return k}
      const order=[3,2,4,1,5,0,6].filter(k=>cols.includes(k));
      return order[Math.random()<.6?0:(Math.random()*order.length|0)];
    }
    let best=-1e9,mv=cols[0];
    for(const k of cols){
      const n=dropCol(S.b,k,cpu);
      const v=search(n.b,S.me,3,cpu,-1e9,1e9);
      if(v>best){best=v;mv=k}
    }
    return mv;
  }

  const canHuman=()=>!S.over&&S.started&&S.turn==S.me&&(S.mode=='cpu'||S.mode=='online');
  function makeDrop(col,remote){
    const res=dropCol(S.b,col,S.turn);
    if(!res)return;
    S.b=res.b;S.last=res.r*C+col;
    sound.place();
    if(!remote&&S.mode=='online')c.send({type:'drop',c:col});
    const w=winLine(S.b);
    if(w){
      S.over=true;S.won=S.turn;S.line=w;
      if(typeof registrarResultado==='function')registrarResultado('conecta4',S.won==S.me?'win':'loss');
      if(S.won==S.me){sound.win();confetti()}else sound.draw();
    }else if(!legalCols(S.b).length){
      S.over=true;S.won=null;sound.draw();
      if(typeof registrarResultado==='function')registrarResultado('conecta4','draw');
    }else S.turn=opp(S.turn);
    render();
    maybeCpu();
  }
  function maybeCpu(){
    if(!S.over&&S.started&&S.mode=='cpu'&&S.turn!=S.me)S.timer=setTimeout(()=>{if(!S.over)makeDrop(cpuPick(),true)},450);
  }
  function play(col){
    if(!canHuman()||!dropCol(S.b,col,S.turn))return;
    makeDrop(col,false);
  }
  function nameOf(p){return p==S.me?c.name():(S.mode=='cpu'?'Máquina 🤖':(c.rival()||'Rival'))}
  function render(){
    const legal=legalCols(S.b);
    headEls.forEach((el,k)=>{el.disabled=!canHuman()||!legal.includes(k)});
    cellEls.forEach((el,i)=>{
      el.className='c4'+(S.b[i]?' '+S.b[i]:'')+(S.line&&S.line.includes(i)?' win':'')+(S.last===i?' drop':'');
    });
    let t;
    if(S.over){
      t=S.won==null?'🤝 ¡Empate!':(S.won==S.me?'🏆 ¡Ganaste!':'💥 Perdiste');
    }else t=S.turn==S.me?'🎯 Tu turno ('+(S.me=='R'?'rojas':'amarillas')+')':(S.mode=='cpu'?'Turno de la máquina…':'Turno de tu rival…');
    q('#cSt').textContent=t;
    q('#cNote').textContent=(S.mode=='cpu'?'Contra la máquina':'En línea')+' · Alinea 4 fichas';
    q('#cAgain').classList.toggle('hide',!(S.over&&(S.mode=='cpu'||c.role()=='host')));
    q('#cRes').style.display=S.over?'none':'';
  }
  function begin(me){
    clearTimeout(S.timer);
    S.me=me;S.b=Array(R*C).fill(null);S.turn='R';S.over=false;S.won=null;S.line=null;S.last=null;S.started=true;
    q('#cS').classList.add('hide');q('#cG').classList.remove('hide');
    render();maybeCpu();
  }
  function refreshSetup(){
    box.querySelectorAll('[data-cm]').forEach(x=>x.classList.toggle('on',x.dataset.cm==S.mode));
    q('#cCpu').classList.toggle('hide',S.mode!='cpu');
    const guestWait=S.mode=='online'&&c.role()!='host';
    q('#cGo').style.display=guestWait?'none':'';
    q('#cMsg').textContent=guestWait?'Esperando a que el anfitrión empiece la partida…':'';
    box.querySelectorAll('[data-cc]').forEach(x=>x.classList.toggle('on',x.dataset.cc==S.pickColor));
  }

  return{
    id:'conecta4',name:'Conecta 4',icon:'🔴🟡',ok:true,
    mount(b,context){
      box=b;c=context;
      S={mode:c.role()=='guest'?'online':'cpu',diff:1,pickColor:'R',me:'R',b:Array(R*C).fill(null),turn:'R',
         over:false,won:null,line:null,last:null,started:false,timer:null};
      box.innerHTML=DHTML;
      const hd=q('#cHead');headEls=[];
      for(let k=0;k<C;k++){const el=document.createElement('button');el.textContent='▼';el.onclick=()=>play(k);hd.appendChild(el);headEls.push(el)}
      const g=q('#cGrid');cellEls=[];
      for(let i=0;i<R*C;i++){const el=document.createElement('button');el.className='c4';el.onclick=()=>play(i%C);g.appendChild(el);cellEls.push(el)}
      box.querySelectorAll('[data-cm]').forEach(x=>x.onclick=()=>{
        if(x.dataset.cm=='online'&&!c.linked()){q('#cMsg').textContent='Primero crea o únete a una sala arriba.';return}
        S.mode=x.dataset.cm;refreshSetup();
      });
      box.querySelectorAll('[data-cd]').forEach(x=>x.onclick=()=>{box.querySelectorAll('[data-cd]').forEach(y=>y.classList.remove('on'));x.classList.add('on');S.diff=+x.dataset.cd});
      box.querySelectorAll('[data-cc]').forEach(x=>x.onclick=()=>{S.pickColor=x.dataset.cc;refreshSetup()});
      q('#cGo').onclick=()=>{
        if(S.mode=='online'){
          if(!c.linked()){q('#cMsg').textContent='Tu rival debe estar conectado.';return}
          c.send({type:'start'});begin('R');
        }else begin(S.pickColor);
      };
      q('#cRes').onclick=()=>{
        if(S.over)return;
        if(S.mode=='online')c.send({type:'resign'});
        S.over=true;S.won=opp(S.me);sound.draw();render();
      };
      q('#cAgain').onclick=()=>{
        if(S.mode=='online'){if(c.role()!='host')return;c.send({type:'reset'})}
        begin(S.me);
      };
      q('#cBack').onclick=()=>{clearTimeout(S.timer);S.started=false;q('#cG').classList.add('hide');q('#cS').classList.remove('hide');refreshSetup()};
      refreshSetup();
    },
    unmount(){if(S)clearTimeout(S.timer);if(box)box.innerHTML=''},
    net(d){
      if(!S)return;
      if(d.type=='start'){S.mode='online';begin('A');return}
      if(d.type=='drop'){if(!S.over&&S.turn!=S.me&&dropCol(S.b,d.c,S.turn))makeDrop(d.c,true);return}
      if(d.type=='resign'){S.over=true;S.won=S.me;sound.win();render();return}
      if(d.type=='reset'){begin(S.me)}
    }
  };
})();
