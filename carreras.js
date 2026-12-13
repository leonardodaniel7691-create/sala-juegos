/* Estilos de Carreras: se aplican solo cuando el juego se carga */
injectCSS(`
.car-canvas{width:100%;aspect-ratio:4/3;display:block;border-radius:16px;background:#14102e;border:2px solid #4b4285;box-shadow:0 0 18px rgba(165,139,255,.3);touch-action:none}
.car-ctl{display:grid;grid-template-columns:1fr 1fr 1.6fr 1fr;gap:8px;margin-top:10px}
.car-ctl button{padding:14px 0;border-radius:16px;border:2px solid #a58bff;background:rgba(165,139,255,.15);color:#fff;font-size:1.3rem;font-weight:800;touch-action:none;user-select:none;-webkit-user-select:none}
.car-ctl button.on{background:#a58bff;box-shadow:0 0 16px rgba(165,139,255,.8)}
.car-ctl button.freno.on{background:#e53935;border-color:#e53935;box-shadow:0 0 16px rgba(229,57,53,.8)}
.car-hud{display:flex;justify-content:space-between;font-weight:700;margin-bottom:6px;font-family:monospace}
`);

MODS.carreras=(()=>{
  /* Circuito: puntos de control (cerrado) con horquillas, curvas y chicanes */
  const PUNTOS=[[0,0],[2,0],[3.2,0.4],[3.4,1.6],[2.4,2.4],[1.4,1.6],[0.8,2.6],[-0.6,3.0],[-1.8,2.2],[-1.6,0.9],[-3.0,0.6],[-3.6,-0.8],[-2.6,-2.0],[-1.0,-1.4],[0.2,-2.6],[1.8,-2.8],[3.0,-2.2],[2.6,-1.0],[1.0,-0.6]];
  const MUESTRAS=24, TW=0.55, VMAX=4.2, GRIP=3.4, ACEL=2.6, FRENO=6.0, COAST=0.8, LAT=1.9;
  let box,c,S,canvas,g2,rafId=null,ultimo=0,envio=0;
  const keys={},btn={};
  const q=s=>box.querySelector(s);

  /* Pre-cálculo de la pista */
  const TR=(()=>{
    const pts=[];
    const n=PUNTOS.length;
    for(let i=0;i<n;i++){
      const p0=PUNTOS[(i-1+n)%n],p1=PUNTOS[i],p2=PUNTOS[(i+1)%n],p3=PUNTOS[(i+2)%n];
      for(let k=0;k<MUESTRAS;k++){
        const t=k/MUESTRAS,t2=t*t,t3=t2*t;
        const f=(a,b,cc,d)=>0.5*((2*b)+(-a+cc)*t+(2*a-5*b+4*cc-d)*t2+(-a+3*b-3*cc+d)*t3);
        pts.push([f(p0[0],p1[0],p2[0],p3[0]),f(p0[1],p1[1],p2[1],p3[1])]);
      }
    }
    const N=pts.length,S_=[0];
    for(let i=1;i<=N;i++){const a=pts[i-1],b=pts[i%N];S_.push(S_[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1]))}
    const L=S_[N];
    const tang=[],kur=[];
    for(let i=0;i<N;i++){
      const a=pts[(i-1+N)%N],b=pts[(i+1)%N];
      const dx=b[0]-a[0],dy=b[1]-a[1],m=Math.hypot(dx,dy)||1;
      tang.push([dx/m,dy/m]);
    }
    for(let i=0;i<N;i++){
      const t0=tang[(i-1+N)%N],t1=tang[(i+1)%N];
      const ang=Math.atan2(t1[0]*t0[1]-t1[1]*t0[0],t1[0]*t0[0]+t1[1]*t0[1]);
      const pa=pts[(i-1+N)%N],pb=pts[(i+1)%N];
      const ds=Math.hypot(pb[0]-pa[0],pb[1]-pa[1]);
      kur.push(Math.abs(ang)/Math.max(ds,1e-3));
    }
    return{pts,N,S:S_,L,tang,kur};
  })();

  function idxDe(s){let i=Math.floor(((s%TR.L)+TR.L)%TR.L/TR.L*TR.N);return i%TR.N}
  function curvaEn(s){return TR.kur[idxDe(s)]}
  function signoEn(s){
    const i=idxDe(s);
    const t0=TR.tang[(i-1+TR.N)%TR.N],t1=TR.tang[(i+1)%TR.N];
    return Math.sign(t1[0]*t0[1]-t1[1]*t0[0])||0;
  }
  function vLimite(s){return Math.min(VMAX,Math.sqrt(GRIP/Math.max(curvaEn(s),0.05)))}
  function puntoEn(s,d){
    const i=idxDe(s);
    const p=TR.pts[i],t=TR.tang[i];
    const nx=-t[1],ny=t[0];
    return{x:p[0]+nx*d,y:p[1]+ny*d,ang:Math.atan2(t[1],t[0])};
  }
  function nuevoAuto(d,color){return{dist:0,s:0,d,v:0,lap:0,fin:null,color}}

  /* Sonidos */
  let actx=null;
  const audio=()=>{if(!actx)actx=new (window.AudioContext||window.webkitAudioContext)();return actx};
  function beep(f,dur,v){
    if(typeof muted!=='undefined'&&muted)return;
    const a=audio(),t=a.currentTime,o=a.createOscillator(),gg=a.createGain();
    o.type='square';o.frequency.value=f;gg.gain.setValueAtTime(v||.1,t);gg.gain.exponentialRampToValueAtTime(.001,t+dur);
    o.connect(gg);gg.connect(a.destination);o.start(t);o.stop(t+dur);
  }

  /* Dibujo */
  let escala=1,ox=0,oy=0;
  function prepararVista(){
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
    TR.pts.forEach(([x,y])=>{x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)});
    const m=TW+.6;x0-=m;x1+=m;y0-=m;y1+=m;
    const W=canvas.width,H=canvas.height;
    escala=Math.min(W/(x1-x0),H/(y1-y0));
    ox=W/2-(x0+x1)/2*escala;oy=H/2+(y0+y1)/2*escala;
  }
  const aPantalla=(x,y)=>[ox+x*escala,oy-y*escala];
  function dibujarPista(){
    const W=canvas.width,H=canvas.height;
    g2.fillStyle='#14102e';g2.fillRect(0,0,W,H);
    const bordes=[TW+.12,TW,0];
    [[TW+.12,'#ff6bd6'],[TW,'#2e2a5c']].forEach(([w,col])=>{
      g2.beginPath();
      for(let i=0;i<=TR.N;i++){
        const k=i%TR.N;const p=TR.pts[k],t=TR.tang[k];
        const x=p[0]-t[1]*w,y=p[1]+t[0]*w;
        const [X,Y]=aPantalla(x,y);
        i==0?g2.moveTo(X,Y):g2.lineTo(X,Y);
      }
      g2.closePath();g2.strokeStyle=col;g2.lineWidth=0;g2.fillStyle=col;g2.fill();
    });
    g2.beginPath();
    for(let i=0;i<=TR.N;i++){
      const k=i%TR.N;const p=TR.pts[k];
      const [X,Y]=aPantalla(p[0],p[1]);
      i==0?g2.moveTo(X,Y):g2.lineTo(X,Y);
    }
    g2.setLineDash([10,10]);g2.strokeStyle='#ffffff40';g2.lineWidth=2;g2.stroke();g2.setLineDash([]);
    const a=puntoEn(0,-TW),b=puntoEn(0,TW);
    const [X1,Y1]=aPantalla(a.x,a.y),[X2,Y2]=aPantalla(b.x,b.y);
    g2.strokeStyle='#fff';g2.lineWidth=5;g2.beginPath();g2.moveTo(X1,Y1);g2.lineTo(X2,Y2);g2.stroke();
  }
  function dibujarAuto(a){
    const p=puntoEn(a.s,a.d);
    const [X,Y]=aPantalla(p.x,p.y);
    const e=Math.max(10,escala*.11),an=-p.ang;
    g2.save();g2.translate(X,Y);g2.rotate(an);
    g2.shadowColor=a.color;g2.shadowBlur=12;g2.fillStyle=a.color;
    g2.beginPath();g2.roundRect(-e/2,-e*.32,e,e*.64,e*.18);g2.fill();
    g2.shadowBlur=0;g2.fillStyle='#14102e';g2.fillRect(-e*.1,-e*.22,e*.28,e*.44);
    g2.restore();
  }
  function frame(t){
    if(!S||S.estado=='fuera')return;
    const dt=Math.min(.05,(t-ultimo)/1000||0);ultimo=t;
    if(S.estado=='corriendo'){avanzarYo(dt);if(S.mode=='cpu')avanzarRival(dt)}
    dibujarPista();dibujarAuto(S.rival);dibujarAuto(S.yo);
    hud();
    rafId=requestAnimationFrame(frame);
  }

  /* Física del jugador */
  function mando(){
    return{
      acel:!!(keys.ArrowUp||keys[' ']||btn.up),
      freno:!!(keys.ArrowDown||btn.down),
      dir:((keys.ArrowRight||btn.right)?1:0)-((keys.ArrowLeft||btn.left)?1:0)
    };
  }
  function fisica(a,m,dt){
    const k=curvaEn(a.s),sg=signoEn(a.s),vl=vLimite(a.s);
    if(m.acel)a.v+=ACEL*dt;
    else a.v-=COAST*dt;
    if(m.freno)a.v-=FRENO*dt;
    if(a.v>VMAX)a.v=VMAX;
    if(a.v<0)a.v=0;
    if(a.v>vl+.15){
      a.v-=2.4*dt;
      a.d-=sg*.9*dt*Math.min(1,(a.v-vl)*2);
    }
    if(m.dir)a.d+=m.dir*LAT*(1/(1+a.v*.12))*dt;
    a.d=Math.max(-TW*1.6,Math.min(TW*1.6,a.d));
    if(Math.abs(a.d)>TW){a.v*=(1-1.6*dt)}
    const paso=a.v*dt;
    a.dist+=paso;a.s=a.dist%TR.L;
    a.lap=Math.floor(a.dist/TR.L);
    return k;
  }
  function avanzarYo(dt){
    const y=S.yo;
    fisica(y,mando(),dt);
    if(!y.fin&&y.lap>=S.vueltas){y.fin=(performance.now()-S.t0)/1000;S.estado='fin';terminar()}
    envio+=dt;
    if(S.mode=='online'&&envio>=.1){envio=0;c.send({type:'car',s:y.s,d:y.d,v:y.v,dist:y.dist,lap:y.lap,fin:y.fin})}
  }
  /* Rival de la máquina: traza la línea interior de las curvas y frena antes */
  function avanzarRival(dt){
    const r=S.rival;
    const mirar=idxDe(r.s+1.2);
    const sg=signoEn(r.s+1.2);
    const objD=Math.abs(curvaEn(r.s+1.2))>.4?sg*TW*.55:0;
    r.d+=(objD-r.d)*Math.min(1,1.5*dt);
    const vl=vLimite(r.s);
    const vObj=Math.min(vLimite(r.s+1.2),VMAX)*(.96+.03*Math.sin(r.dist*.5));
    const ahead=vObj;
    if(r.v>vl*.98)r.v-=FRENO*.8*dt;
    else if(r.v<ahead)r.v+=ACEL*dt;
    else r.v-=COAST*dt;
    r.v=Math.max(0,Math.min(VMAX,r.v));
    r.dist+=r.v*dt;r.s=r.dist%TR.L;r.lap=Math.floor(r.dist/TR.L);
    if(!r.fin&&r.lap>=S.vueltas)r.fin=(performance.now()-S.t0)/1000;
  }

  function hud(){
    q('#cHud1').textContent='Vuelta '+Math.min(S.yo.lap+1,S.vueltas)+'/'+S.vueltas;
    q('#cHud2').textContent=Math.round(S.yo.v/VMAX*200)+' km/h';
  }
  function terminar(){
    const yo=S.yo.fin,rv=S.rival.fin;
    const ganaste=rv==null||yo<rv;
    if(typeof registrarResultado==='function')registrarResultado('carreras',ganaste?'win':'loss');
    if(ganaste){beep(880,.3);setTimeout(()=>beep(1175,.4),150)}else beep(220,.5);
    q('#cSt').textContent=ganaste?'🏆 ¡Ganaste la carrera!':'🏁 Perdiste la carrera';
    q('#cNext').classList.toggle('hide',!(S.mode=='cpu'||c.role()=='host'));
  }
  function cuentaAtras(){
    S.estado='cuenta';let n=3;
    const tick=()=>{
      if(!S||S.estado!='cuenta')return;
      if(n>0){q('#cSt').textContent=String(n);beep(440,.15);n--;setTimeout(tick,800)}
      else{q('#cSt').textContent='¡YA!';beep(880,.3);S.estado='corriendo';S.t0=performance.now();setTimeout(()=>{if(S&&S.estado=='corriendo')q('#cSt').textContent='¡Acelera y frena en las curvas!'},700)}
    };
    tick();
  }
  function empezar(){
    const carril=(S.mode=='online'&&c.role()=='guest')?.2:-.2;
    S.yo=nuevoAuto(carril,'#5ff0ff');
    S.rival=nuevoAuto(-carril,'#ff6bd6');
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
  function enlazar(){
    [['cLeft','left'],['cRight','right'],['cUp','up'],['cDown','down']].forEach(([id,k])=>{
      const b=q('#'+id);
      const on=e=>{e.preventDefault();btn[k]=true;b.classList.add('on')};
      const off=()=>{btn[k]=false;b.classList.remove('on')};
      b.addEventListener('pointerdown',on);b.addEventListener('pointerup',off);
      b.addEventListener('pointercancel',off);b.addEventListener('pointerleave',off);
    });
  }
  const teclaBajar=e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)){keys[e.key]=true;e.preventDefault()}};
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
        <div class="muted" style="margin-top:8px">Cada curva tiene una velocidad máxima. Si entras rápido, te deslizas hacia afuera y pierdes velocidad. Frena antes, traza la curva y acelera a la salida.</div>
        <button class="big" id="cGo">🏁 Empezar carrera</button>
        <div class="muted" id="cMsg" style="text-align:center;margin-top:6px"></div>
      </div>
      <div class="card hide" id="cG">
        <div class="car-hud"><span id="cHud1"></span><span id="cHud2"></span></div>
        <div class="tStatus" id="cSt"></div>
        <canvas class="car-canvas" id="cCanvas" width="640" height="480"></canvas>
        <div class="car-ctl">
          <button id="cLeft">◀</button>
          <button id="cDown" class="freno">▼ Frenar</button>
          <button id="cUp">▲ Acelerar</button>
          <button id="cRight">▶</button>
        </div>
        <div class="muted" style="text-align:center;margin-top:6px">En celular mantén presionados los botones. En computadora usa las flechas (espacio acelera).</div>
        <button class="big hide" id="cNext" style="margin-top:10px">🔄 Otra carrera</button>
        <button class="sec" id="cBack" style="width:100%">⚙️ Cambiar ajustes</button>
      </div>`;
      canvas=q('#cCanvas');g2=canvas.getContext('2d');
      prepararVista();
      enlazar();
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
        if(S.mode=='online')c.send({type:'start',vueltas:S.vueltas});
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
      if(d.type=='start'){S.mode='online';S.vueltas=d.vueltas||3;empezar();return}
      if(d.type=='car'&&S.rival){
        Object.assign(S.rival,{s:d.s,d:d.d,v:d.v,dist:d.dist,lap:d.lap});
        if(d.fin&&!S.rival.fin)S.rival.fin=d.fin;
      }
    }
  };
})();
