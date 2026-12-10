injectCSS(`
.ngrid{display:grid;grid-template-columns:repeat(10,1fr);gap:2px;margin-top:6px}
.nc{aspect-ratio:1;background:#2a2250;border:1px solid #4b4285;border-radius:3px;padding:0;color:#fff;font-size:.75rem;cursor:pointer;min-width:0;line-height:1}
.nc.off{cursor:default}
.nc.sh{background:#6f5fc9}
.nc.miss{background:#3a3070}
.nc.hit{background:#e53935}
`);

/* ===== Juego: Batalla naval (módulo) ===== */
MODS.naval=(()=>{
  const N=10,FLEET=[5,4,3,3,2];
  const IDX=(x,y)=>y*N+x;
  const NHTML=`
  <div class="card"><div class="tStatus" id="nSt"></div><div class="muted" id="nNote" style="text-align:center"></div></div>
  <div class="card"><h2>🚢 Tu flota</h2><div class="ngrid" id="nMine"></div>
   <div class="row"><button class="sec" id="nRot">↔️ Horizontal</button><button class="sec" id="nUndo">↩️ Quitar último</button><button class="sec" id="nRand">🎲 Aleatoria</button></div>
   <button class="big" id="nReady">✔ Listo</button></div>
  <div class="card hide" id="nEnemyCard"><h2>🎯 Tablero rival</h2><div class="ngrid" id="nEnemy"></div></div>
  <button class="big hide" id="nReset">🔄 Nueva partida</button>`;
  let box,c,S,mineEls=[],enemyEls=[];
  const q=s=>box.querySelector(s);
  const newBoard=()=>({grid:Array(N*N).fill(-1),ships:[],shots:Array(N*N).fill(null)});
  function addShip(b,cells){const id=b.ships.length;b.ships.push({len:cells.length,cells,hits:0});cells.forEach(i=>b.grid[i]=id)}
  function receive(b,i){
    if(b.shots[i])return null;
    const id=b.grid[i];
    if(id<0){b.shots[i]='miss';return{r:'agua',fin:false}}
    b.shots[i]='hit';
    const sh=b.ships[id];sh.hits++;
    const sunk=sh.hits==sh.len;
    return{r:sunk?'hundido':'tocado',len:sunk?sh.len:0,fin:b.ships.every(s=>s.hits==s.len)};
  }
  function randomBoard(){
    const b=newBoard();
    FLEET.forEach(len=>{
      for(let t=0;t<500;t++){
        const h=Math.random()<.5;
        const x=Math.random()*(h?N-len+1:N)|0,y=Math.random()*(h?N:N-len+1)|0;
        const cells=[];for(let k=0;k<len;k++)cells.push(h?IDX(x+k,y):IDX(x,y+k));
        if(cells.every(i=>b.grid[i]<0)){addShip(b,cells);break}
      }
    });
    return b;
  }
  function rebuild(){S.my=newBoard();S.fleet.forEach(cells=>addShip(S.my,cells))}
  function msg(t){S.msg=t;render()}
  function tryPlace(i){
    const len=FLEET[S.fleet.length];
    if(!len||S.ready)return;
    const x=i%N,y=Math.floor(i/N),cells=[];
    for(let k=0;k<len;k++){
      const xx=S.H?x+k:x,yy=S.H?y:y+k;
      if(xx>=N||yy>=N){msg('No cabe ahí: prueba otra casilla o gira el barco');return}
      cells.push(IDX(xx,yy));
    }
    if(cells.some(j=>S.my.grid[j]>=0)){msg('Se cruza con otro barco');return}
    S.fleet.push(cells);rebuild();msg('');
  }
  const canFire=()=>S.phase=='play'&&!S.over&&S.myTurn&&S.pending==null;
  function fire(i){
    if(!canFire()||S.ev[i])return;
    if(S.mode=='online'){S.myTurn=false;S.pending=i;c.send({type:'shot',i});render();return}
    const res=receive(S.cpu,i);
    S.ev[i]=res.r=='agua'?'miss':'hit';
    S.msg=res.r=='hundido'?'¡Hundiste un barco de '+res.len+'!':res.r=='tocado'?'¡Tocado!':'Agua';
    if(res.fin){finish(true);return}
    S.myTurn=false;render();
    S.timer=setTimeout(cpuTurn,800);
  }
  function aiPick(){
    while(S.aiQ.length){const i=S.aiQ.shift();if(!S.my.shots[i])return i}
    const free=[];S.my.shots.forEach((v,i)=>{if(!v)free.push(i)});
    return free[Math.random()*free.length|0];
  }
  function cpuTurn(){
    if(S.over||S.phase!='play')return;
    const i=aiPick();
    const res=receive(S.my,i);
    if(res.r!='agua'){
      const x=i%N,y=Math.floor(i/N);
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{const xx=x+dx,yy=y+dy;if(xx>=0&&yy>=0&&xx<N&&yy<N&&!S.my.shots[IDX(xx,yy)])S.aiQ.push(IDX(xx,yy))});
    }
    if(res.fin){finish(false);return}
    S.myTurn=true;
    S.msg=res.r=='hundido'?'La máquina hundió uno de tus barcos':res.r=='tocado'?'La máquina te tocó':'La máquina falló';
    render();
  }
  function finish(won){
    S.over=true;S.won=won;
    if(won){sound.win();confetti()}else sound.draw();
    render();
  }
  function start(){
    S.phase='play';S.ev=Array(N*N).fill(null);S.over=false;S.pending=null;
    S.myTurn=S.mode=='cpu'?true:c.role()=='host';
    S.msg='';render();
  }
  function checkStart(){if(S.ready&&S.rivalReady&&S.phase=='place')start()}
  function resetAll(){
    clearTimeout(S.timer);
    Object.assign(S,{phase:'place',fleet:[],ready:false,rivalReady:false,myTurn:false,over:false,won:null,pending:null,cpu:null,aiQ:[],msg:'',ev:Array(N*N).fill(null)});
    rebuild();render();
  }
  function render(){
    const placing=S.phase=='place',isHost=c.role()=='host';
    q('#nEnemyCard').classList.toggle('hide',placing);
    q('#nReset').classList.toggle('hide',placing||(S.mode=='online'&&!isHost));
    mineEls.forEach((el,i)=>{
      const sv=S.my.shots[i],sh=S.my.grid[i]>=0;
      el.className='nc'+(sh?' sh':'')+(sv=='hit'?' hit':sv=='miss'?' miss':'');
      el.textContent=sv=='hit'?'✖':sv=='miss'?'•':'';
    });
    enemyEls.forEach((el,i)=>{
      const v=S.ev[i];
      el.className='nc'+(v=='hit'?' hit':v=='miss'?' miss':'')+(canFire()&&!v?'':' off');
      el.textContent=v=='hit'?'💥':v=='miss'?'•':'';
    });
    q('#nRot').textContent=S.H?'↔️ Horizontal':'↕️ Vertical';
    ['#nRot','#nUndo','#nRand','#nReady'].forEach(s=>q(s).style.display=placing?'':'none');
    q('#nReady').disabled=S.ready||S.fleet.length<FLEET.length;
    q('#nReady').textContent=S.ready?'⏳ Esperando al rival…':'✔ Listo';
    let t;
    if(placing)t=S.ready?'Listo. Esperando a tu rival…':'Coloca tu barco de '+FLEET[S.fleet.length]+' casillas';
    else if(S.over)t=S.won?'🏆 ¡Ganaste! Hundiste toda la flota.':'💥 Perdiste: te hundieron toda la flota.';
    else if(S.pending!=null)t='Esperando el resultado…';
    else t=S.myTurn?'🎯 Tu turno: elige una casilla del tablero rival':(S.mode=='cpu'?'Turno de la máquina…':'Turno de tu rival…');
    q('#nSt').textContent=t;
    q('#nNote').textContent=(S.msg||'')+(S.msg?' · ':'')+(S.mode=='cpu'?'Contra la máquina':'En línea');
  }
  function gridOf(sel,fn){
    const g=q(sel),arr=[];
    for(let i=0;i<N*N;i++){const el=document.createElement('button');el.className='nc';el.onclick=()=>fn(i);g.appendChild(el);arr.push(el)}
    return arr;
  }
  return{
    id:'naval',name:'Batalla naval',icon:'🚢',ok:true,
    mount(b,context){
      box=b;c=context;
      S={mode:c.linked()?'online':'cpu',phase:'place',H:true,fleet:[],my:newBoard(),ev:Array(N*N).fill(null),
         ready:false,rivalReady:false,myTurn:false,over:false,won:null,pending:null,cpu:null,aiQ:[],msg:'',timer:null};
      box.innerHTML=NHTML;
      mineEls=gridOf('#nMine',tryPlace);
      enemyEls=gridOf('#nEnemy',fire);
      q('#nRot').onclick=()=>{S.H=!S.H;render()};
      q('#nUndo').onclick=()=>{if(S.ready)return;S.fleet.pop();rebuild();render()};
      q('#nRand').onclick=()=>{if(S.ready)return;const rb=randomBoard();S.fleet=rb.ships.map(s=>s.cells);rebuild();render()};
      q('#nReady').onclick=()=>{
        if(S.fleet.length<FLEET.length||S.ready)return;
        S.ready=true;
        if(S.mode=='cpu'){S.cpu=randomBoard();start()}
        else{c.send({type:'ready'});checkStart();render()}
        render();
      };
      q('#nReset').onclick=()=>{
        if(S.mode=='online'){if(c.role()!='host')return;c.send({type:'reset'})}
        resetAll();
      };
      render();
    },
    unmount(){if(S)clearTimeout(S.timer);if(box)box.innerHTML=''},
    net(d){
      if(!S)return;
      if(d.type=='ready'){S.rivalReady=true;checkStart();render();return}
      if(d.type=='shot'){
        if(S.phase!='play'||S.over)return;
        const res=receive(S.my,d.i);
        if(!res)return;
        c.send({type:'res',i:d.i,r:res.r,fin:res.fin,len:res.len});
        S.msg=res.r=='hundido'?'Te hundieron un barco de '+res.len:res.r=='tocado'?'Te tocaron un barco':'Tu rival falló';
        if(res.fin){finish(false);return}
        S.myTurn=true;render();return;
      }
      if(d.type=='res'){
        S.ev[d.i]=d.r=='agua'?'miss':'hit';S.pending=null;S.myTurn=false;
        S.msg=d.r=='hundido'?'¡Hundiste un barco de '+d.len+'!':d.r=='tocado'?'¡Tocado!':'Agua';
        if(d.fin){finish(true);return}
        render();return;
      }
      if(d.type=='reset')resetAll();
    }
  };
})();

