/* Estilos de Carreras: se aplican solo cuando el juego se carga */
injectCSS(`
.car-wrap{position:relative;margin:4px 0}
.car-canvas{width:100%;aspect-ratio:4/3;display:block;border-radius:16px;background:#14102e;border:2px solid #4b4285;box-shadow:0 0 18px rgba(165,139,255,.3)}
.car-ctl{display:grid;grid-template-columns:1fr 1.4fr 1fr;gap:8px;margin-top:10px}
.car-ctl button{padding:16px 0;border-radius:16px;border:2px solid #a58bff;background:rgba(165,139,255,.15);color:#fff;font-size:1.5rem;font-weight:800;touch-action:none;user-select:none;-webkit-user-select:none}
.car-ctl button.on{background:#a58bff;box-shadow:0 0 16px rgba(165,139,255,.8);transform:scale(.97)}
.car-hud{display:flex;justify-content:space-between;font-weight:700;margin-bottom:6px;font-family:monospace}
`);

MODS.carreras=(()=>{
  const TAU=Math.PI*2, VMAX=1.7, ACEL=1.0, FRICCION=0.45, LAT=1.3;
  let box,c,S,canvas,ctx2,keys={},botones={},rafId=null,ultimo=0,envio=0;
  const q=s=>box.querySelector(s);
  const nuevoAuto=(l,color)=>({tot:0,v:0,l,lap:0,fin:null,color});

  /* Sonidos propios */
  let actx=null;
  const sonido=()=>{if(!actx)actx=new (window.AudioContext||window.webkitAudioContext)();return actx};
  function beep(f,d,v){
    if(typeof muted!=='undefined'&&muted)return;
    const a=sonido(),t=a.currentTime,o=a.createOscillator(),g=a.createGain();
    o.type='square';o.frequency.value=f;g.gain.setValueAtTime(v||.12,t);g.gain.exponentialRampToValueAtTime(.001,t+d);
    o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+d);
  }

  /* Geometría del circuito */
  function punto(auto,lado){
    const a=auto.tot%TAU;
    const R=Math.min(canvas.width,canvas.height);
    const rx=R*.36+auto.l*R*.07, ry=R*.25+auto.l*R*.05;
    return{x:canvas.width/2+Math.cos(a)*rx, y:canvas.height/2+Math.sin(a)*ry, ang:a};
  }
  function dibujarPista(){
    const W=canvas.width,H=canvas.height,R=Math.min(W,H);
    ctx2.clearRect(0,0,W,H);
    ctx2.fillStyle='#14102e';ctx2.fillRect(0,0,W,H);
    const cx=W/2,cy=H/2;
    ctx2.beginPath();ctx2.ellipse(cx,cy,R*.36+R*.07*1.2,R*.25+R*.05*1.2,0,0,TAU);
    ctx2.fillStyle='#2e2a5c';ctx2.fill();
    ctx2.beginPath();ctx2.ellipse(cx,cy,R*.36-R*.07*1.2,R*.25-R*.05*1.2,0,0,TAU);
    ctx2.fillStyle='#14102e';ctx2.fill();
    ctx2.setLineDash([12,12]);ctx2.strokeStyle='#ffffff55';ctx2.lineWidth=2;
    ctx2.beginPath();ctx2.ellipse(cx,cy,R*.36,R*.25,0,0,TAU);ctx2.stroke();
    ctx2.setLineDash([]);
    const meta=punto({tot:0,l:0});
    ctx2.fillStyle='#fff';ctx2.fillRect(meta.x-3,meta.y-R*.1,6,R*.2);
  }
  function dibujarAuto(auto){
    const p=punto(auto),pn=punto({tot:auto.tot+.02,l:auto.l});
    const ang=Math.atan2(pn.y-p.y,pn.x-p.x);
    const R=Math.min(canvas.width,canvas.height);
    ctx2.save();ctx2.translate(p.x,p.y);ctx2.rotate(ang);
    ctx2.shadowColor=auto.color;ctx2.shadowBlur=12;
    ctx2.fillStyle=auto.color;
    ctx2.beginPath();ctx2.roundRect(-R*.035,-R*.02,R*.07,R*.04,R*.012);ctx2.fill();
    ctx2.shadowBlur=0;ctx2.fillStyle='#14102e';ctx2.fillRect(-R*.008,-R*.015,R*.02,R*.03);
    ctx2.restore();
  }
  function frame(t){
    if(!S||S.estado=='fuera')return;
    const dt=Math.min(.05,(t-ultimo)/1000||0);ultimo=t;
    if(S.estado=='corriendo')avanzar(dt);
    dibujarPista();dibujarAuto(S.yo);dibujarAuto(S.rival);
    actualizarHud();
    rafId=requestAnimationFrame(frame);
  }

  function leerControles(){
    const acel=keys.ArrowUp||keys[' ']||botones.up;
    const izq=keys.ArrowLeft||botones.left;
    const der=keys.ArrowRight||botones.right;
    return{acel:!!acel,dir:(der?1:0)-(izq?1:0)};
  }
  function avanzar(dt){
    const mando=leerControles();
    const y=S.yo;
    y.v+=(mando.acel?ACEL:-FRICCION)*dt;
    y.v=Math.max(0,Math.min(VMAX,y.v));
    y.l=Math.max(-1,Math.min(1,y.l+mando.dir*LAT*dt));
    y.tot+=y.v*dt;
    y.lap=Math.floor(y.tot/TAU);
    if(!y.fin&&y.lap>=S.vueltas){y.fin=(performance.now()-S.t0)/1000;S.estado='fin';terminar()}
    if(S.mode=='cpu')avanzarRival(dt);
    envio+=dt;
    if(S.mode=='online'&&envio>=.1){envio=0;c.send({type:'car',tot:y.tot,v:y.v,l:y.l,lap:y.lap,fin:y.fin})}
  }
  function avanzarRival(dt){
    const r=S.rival;
    const meta=VMAX*(.82+.12*Math.sin(r.tot*.4));
    r.v+=(r.v<meta?ACEL:-FRICCION)*dt;
    r.v=Math.max(0,Math.min(VMAX,r.v));
    r.l+=Math.sin(r.tot*.7)*.25*dt;
    r.l=Math.max(-.8,Math.min(.8,r.l));
    r.tot+=r.v*dt;
    r.lap=Math.floor(r.tot/TAU);
    if(!r.fin&&r.lap>=S.vueltas){r.fin=(performance.now()-S.t0)/1000}
  }
  function actualizarHud(){
    const orden=S.yo.tot>=S.rival.tot?'Vas adelante':'Vas atrás';
    q('#cHud1').textContent='Vuelta '+Math.min(S.yo.lap+1,S.vueltas)+'/'+S.vueltas;
    q('#cHud2').textContent=Math.round(S.yo.v/VMAX*100)+' km/h · '+orden;
  }
  function terminar(){
    const yo=S.yo.fin,rv=S.rival.fin;
    let ganaste;
    if(rv==null)ganaste=true;else ganaste=yo<rv;
    const txt=ganaste?'🏆 ¡Ganaste la carrera!':'🏁 Perdiste la carrera';
    if(ganaste){beep(880,.3);setTimeout(()=>beep(1175,.4),150)}else beep(220,.5);
    q('#cSt').textContent=txt;
    q('#cNext').classList.toggle('hide',!(S.mode=='cpu'||c.role()=='host'));
  }

  function cuentaAtras(){
    S.estado='cuenta';
    let n=3;
    q('#cSt').textContent='Listos…';
    const tick=()=>{
      if(!S||S.estado!='cuenta')return;
      if(n>0){q('#cSt').textContent=String(n);beep(440,.15);n--;setTimeout(tick,800)}
      else{q('#cSt').textContent='¡YA!';beep(880,.3);S.estado='corriendo';S.t0=performance.now();setTimeout(()=>{if(S&&S.estado=='corriendo')q('#cSt').textContent='¡A correr!'},600)}
    };
    tick();
  }
  function empezar(){
    const carril=(S.mode=='online'&&c.role()=='guest')?.35:-.35;
    S.yo=nuevoAuto(carril,'#5ff0ff');S.rival=nuevoAuto(-carril,'#ff6bd6');
    S.yo.v=0;S.rival.v=0;
    S.estado='listo';
    q('#cS').classList.add('hide');q('#cG').classList.remove('hide');
    q('#cNext').classList.add('hide');
    if(rafId)cancelAnimationFrame(rafId);
    ultimo=performance.now();rafId=requestAnimationFrame(frame);
    cuentaAtras();
  }
  function refreshSetup(){
    box.querySelectorAll('[data-cm]').forEach(x=>x.classList.toggle('on',x.dataset.cm==S.mode));
    box.querySelectorAll('[data-cv]').forEach(x=>x.classList.toggle('on',+x.dataset.cv==S.vueltas));
    const espera=S.mode=='online'&&c.role()!='host';
    q('#cGo').style.display=espera?'none':'';
    q('#cMsg').textContent=espera?'Esperando a que tu anfitrión empiece la carrera…':'';
  }

  function enlazarControles(){
    const mapa={'cUp':'up','cLeft':'left','cRight':'right'};
    Object.entries(mapa).forEach(([id,k])=>{
      const b=q('#'+id);
      const on=e=>{e.preventDefault();botones[k]=true;b.classList.add('on')};
      const off=()=>{botones[k]=false;b.classList.remove('on')};
      b.addEventListener('pointerdown',on);b.addEventListener('pointerup',off);
      b.addEventListener('pointercancel',off);b.addEventListener('pointerleave',off);
    });
  }
  const teclaBajar=e=>{if(['ArrowUp','ArrowLeft','ArrowRight',' '].includes(e.key)){keys[e.key]=true;e.preventDefault()}};
  const teclaSubir=e=>{keys[e.key]=false};

  return{
    id:'carreras',name:'Carreras',icon:'🏎️',ok:true,
    mount(b,context){
      box=b;c=context;
      S={mode:c.role()=='guest'?'online':'cpu',vueltas:3,estado:'fuera',yo:null,rival:null,t0:0};
      box.innerHTML=`
      <div class="card" id="cS">
        <div class="lbl">Modo</div>
        <div class="row"><button class="chip on" data-cm="cpu">🤖 Contra la máquina</button><button class="chip" data-cm="online">🌐 En línea</button></div>
        <div class="lbl">Vueltas</div>
        <div class="row"><button class="chip" data-cv="2">2 vueltas</button><button class="chip on" data-cv="3">3 vueltas</button><button class="chip" data-cv="5">5 vueltas</button></div>
        <button class="big" id="cGo">🏁 Empezar carrera</button>
        <div class="muted" id="cMsg" style="text-align:center;margin-top:6px"></div>
      </div>
      <div class="card hide" id="cG">
        <div class="car-hud"><span id="cHud1"></span><span id="cHud2"></span></div>
        <div class="tStatus" id="cSt"></div>
        <div class="car-wrap"><canvas class="car-canvas" id="cCanvas" width="640" height="480"></canvas></div>
        <div class="car-ctl">
          <button id="cLeft">◀</button>
          <button id="cUp">▲ Acelerar</button>
          <button id="cRight">▶</button>
        </div>
        <div class="muted" style="text-align:center;margin-top:6px">En celular, mantén presionados los botones. En computadora usa las flechas o la barra espaciadora.</div>
        <button class="big hide" id="cNext" style="margin-top:10px">🔄 Otra carrera</button>
        <button class="sec" id="cBack" style="width:100%">⚙️ Cambiar ajustes</button>
      </div>`;
      canvas=q('#cCanvas');ctx2=canvas.getContext('2d');
      enlazarControles();
      window.addEventListener('keydown',teclaBajar);window.addEventListener('keyup',teclaSubir);
      box.querySelectorAll('[data-cm]').forEach(x=>x.onclick=()=>{
        if(x.dataset.cm=='online'&&!c.linked()){q('#cMsg').textContent='Primero crea o únete a una sala arriba.';return}
        S.mode=x.dataset.cm;refreshSetup();
      });
      box.querySelectorAll('[data-cv]').forEach(x=>x.onclick=()=>{S.vueltas=+x.dataset.cv;refreshSetup()});
      q('#cGo').onclick=()=>{
        if(S.mode=='online'){
          if(!c.linked()){q('#cMsg').textContent='Tu rival debe estar conectado.';return}
          c.send({type:'start',vueltas:S.vueltas});
        }
        empezar();
      };
      q('#cNext').onclick=()=>{
        if(S.mode=='online'){c.send({type:'start',vueltas:S.vueltas})}
        empezar();
      };
      q('#cBack').onclick=()=>{
        S.estado='fuera';if(rafId)cancelAnimationFrame(rafId);
        q('#cG').classList.add('hide');q('#cS').classList.remove('hide');refreshSetup();
      };
      refreshSetup();
    },
    unmount(){
      if(S)S.estado='fuera';
      if(rafId)cancelAnimationFrame(rafId);
      window.removeEventListener('keydown',teclaBajar);window.removeEventListener('keyup',teclaSubir);
      if(box)box.innerHTML='';
    },
    net(d){
      if(!S)return;
      if(d.type=='start'){
        S.mode='online';S.vueltas=d.vueltas||3;
        empezar();return;
      }
      if(d.type=='car'&&S.rival){
        S.rival.tot=d.tot;S.rival.v=d.v;S.rival.l=d.l;S.rival.lap=d.lap;
        if(d.fin&&!S.rival.fin)S.rival.fin=d.fin;
        if(S.estado=='corriendo'&&S.rival.fin&&S.yo.fin&&S.estado!='fin')terminar();
      }
    }
  };
})();
