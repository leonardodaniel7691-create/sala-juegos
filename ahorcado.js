/* Estilos del Ahorcado: se aplican solo cuando el juego se carga */
injectCSS(`
.ahor-wrap{text-align:center;margin:4px 0}
.ahor svg{width:190px;height:190px;max-width:70vw;overflow:visible}
.ahor .poste{stroke:#9aa3d6;stroke-width:6;stroke-linecap:round;fill:none}
.ahor .cuerda{stroke:#d9c28a;stroke-width:3;fill:none}
.ahor .p{stroke:#f1eeff;stroke-width:5;stroke-linecap:round;fill:none;opacity:0;transition:opacity .35s ease}
.ahor .p.on{opacity:1}
.ahor .cara{stroke:#ff6b8f;stroke-width:3;stroke-linecap:round;opacity:0;transition:opacity .4s ease}
.ahor .cara.on{opacity:1}
.ahor #cuerpo{transform-origin:110px 40px}
.ahor #cuerpo.colgado{animation:balanceo 1.6s ease-in-out infinite alternate}
@keyframes balanceo{from{transform:rotate(-9deg)}to{transform:rotate(9deg)}}
.hword{display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin:10px 0;min-height:2.6em}
.hletra{width:1.3em;text-align:center;font-size:1.7rem;font-weight:800;font-family:monospace;border-bottom:3px solid #a58bff;line-height:1.3}
.hletra.vista{color:#5ff0ff;text-shadow:0 0 10px rgba(95,240,255,.6)}
.hletra.nueva{animation:letraPop .55s cubic-bezier(.2,1.4,.4,1)}
@keyframes letraPop{0%{transform:translateY(-18px) scale(.4);opacity:0}70%{transform:translateY(3px) scale(1.15);opacity:1}100%{transform:none}}
.hkb{display:grid;grid-template-columns:repeat(9,1fr);gap:5px;margin-top:8px}
.hkb button{padding:8px 0;border-radius:8px;border:2px solid #4b4285;background:transparent;color:#f1eeff;font-weight:700;cursor:pointer;min-width:0;transition:transform .12s}
.hkb button:active{transform:scale(.9)}
.hkb button:disabled{opacity:.3;cursor:default}
.hkb button.hit{background:#7bd389;border-color:#7bd389;color:#111;box-shadow:0 0 10px rgba(123,211,137,.6)}
.hkb button.miss{background:#e53935;border-color:#e53935;box-shadow:0 0 10px rgba(229,57,53,.6)}
.sacudir{animation:sacudir .4s}
@keyframes sacudir{0%,100%{transform:none}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
`);

MODS.ahorcado=(()=>{
  const MAX=6;
  const PALABRAS=['CASA','PERRO','FUTBOL','ESCUELA','COMPUTADORA','ELEFANTE','MONTANA','PLAYA','CHOCOLATE','BICICLETA','JIRAFA','MANZANA','TELEFONO','GUITARRA','CARRO','NUBE','ARCOIRIS','DINOSAURIO','PIZZA','COHETE'];
  const ABC='ABCDEFGHIJKLMNOPQRSTUVWXYZÑ';
  const PARTES=['head','body','larm','rarm','lleg','rleg'];
  const norm=s=>s.toUpperCase().replace(/Ñ/g,'\u0001').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\u0001/g,'Ñ').replace(/[^A-ZÑ]/g,'');

  /* ----- Sonidos propios de este juego ----- */
  let actx=null;
  const ctx=()=>{if(!actx)actx=new (window.AudioContext||window.webkitAudioContext)();if(actx.state=='suspended')actx.resume();return actx};
  const silencio=()=>typeof muted!=='undefined'&&muted;
  function nota(f,d,tipo,v,cuando){
    const c=ctx(),t=c.currentTime+(cuando||0);
    const o=c.createOscillator(),g=c.createGain();
    o.type=tipo||'sine';o.frequency.setValueAtTime(f,t);
    g.gain.setValueAtTime(v||.18,t);g.gain.exponentialRampToValueAtTime(.001,t+d);
    o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+d);
  }
  const sonAcierto=()=>{if(silencio())return;nota(660,.12,'sine',.2);nota(990,.18,'sine',.18,.09)};
  const sonFallo=()=>{if(silencio())return;nota(180,.3,'sawtooth',.14);nota(140,.35,'sawtooth',.12,.12)};
  const sonGanar=()=>{if(silencio())return;[523,659,784,1047].forEach((f,i)=>nota(f,.28,'triangle',.22,i*.12));confetti()};
  const sonPerder=()=>{if(silencio())return;[392,349,311,262].forEach((f,i)=>nota(f,.42,'triangle',.2,i*.28))};

  let box,c,S,keyEls=[];
  const q=s=>box.querySelector(s);

  const maskOf=()=>S.word.split('').map(ch=>S.guessed.includes(ch)?ch:'_').join('');
  const fresh=()=>({word:'',mask:'',guessed:[],hits:[],wrong:0,phase:'wait',won:null,nueva:null});

  function judge(l){
    if(!S.word||S.guessed.includes(l))return null;
    S.guessed.push(l);
    const hit=S.word.includes(l);
    if(hit)S.hits.push(l);else S.wrong++;
    const solved=S.word.split('').every(ch=>S.guessed.includes(ch));
    const lost=S.wrong>=MAX;
    if(solved||lost){S.phase='over';S.won=solved}
    return{l,hit,mask:maskOf(),guessed:S.guessed.slice(),hits:S.hits.slice(),wrong:S.wrong,over:S.phase=='over',won:S.won,word:S.phase=='over'?S.word:null};
  }
  function applyState(m){
    const previas=S.guessed.length;
    S.guessed=m.guessed;S.hits=m.hits;S.mask=m.mask;S.wrong=m.wrong;
    S.nueva=m.guessed.length>previas?m.guessed[m.guessed.length-1]:null;
    if(m.over){S.phase='over';S.won=m.won;S.word=m.word||''}
  }
  function newCpuRound(){
    const palabra=PALABRAS[Math.random()*PALABRAS.length|0];
    Object.assign(S,fresh());
    S.word=palabra;S.phase='play';
    render();
  }
  function swapRoles(){
    const rol=!S.amSetter;
    Object.assign(S,fresh());
    S.amSetter=rol;S.phase=rol?'setup':'wait';
    render();
  }
  function efectoResultado(hit){
    if(hit)sonAcierto();else{sonFallo();q('#hGallows').classList.remove('sacudir');void q('#hGallows').offsetWidth;q('#hGallows').classList.add('sacudir')}
  }
  function guess(l){
    if(S.phase!='play'||S.amSetter||S.guessed.includes(l))return;
    if(S.mode=='cpu'){
      S.nueva=l;
      const r=judge(l);
      efectoResultado(r&&r.hit);
      if(S.phase=='over'){finalSonido();if(typeof registrarResultado==='function')registrarResultado('ahorcado',S.won?'win':'loss')}
      render();return;
    }
    c.send({type:'guess',l});
  }
  function finalSonido(){S.won?sonGanar():sonPerder()}
  function enviarPalabra(){
    const w=norm(q('#hIn').value);
    if(w.length<3||w.length>12){q('#hMsg').textContent='La palabra debe tener entre 3 y 12 letras';return}
    S.word=w;S.phase='play';q('#hMsg').textContent='';
    c.send({type:'round',len:w.length});
    render();
  }

  function dibujarFigura(){
    const g=q('#hFig');
    PARTES.forEach((p,i)=>{const el=g.querySelector('.'+p);if(el)el.classList.toggle('on',S.wrong>i)});
    const perdido=S.wrong>=MAX;
    g.classList.toggle('colgado',perdido);
    q('#hCara').classList.toggle('on',perdido);
  }
  function dibujarPalabra(){
    const cont=q('#hWord');cont.innerHTML='';
    const setup=S.phase=='setup';
    if(setup)return;
    const mostrar=S.word?maskOf():(S.mask||'');
    const teclaVista=S.word?null:S.nueva;
    mostrar.split('').forEach((ch,i)=>{
      const span=document.createElement('span');
      span.className='hletra'+(ch!='_'?' vista':'');
      span.textContent=ch=='_'?'\u00A0':ch;
      const letraNueva=S.word?(S.nueva&&S.word[i]==S.nueva):(ch!='_'&&ch==S.nueva);
      if(letraNueva&&ch!='_')span.classList.add('nueva');
      cont.appendChild(span);
    });
  }
  function render(){
    const isSetup=S.phase=='setup',isOver=S.phase=='over';
    q('#hSet').classList.toggle('hide',!(S.mode=='online'&&isSetup));
    dibujarFigura();
    dibujarPalabra();
    let t;
    if(S.mode=='cpu'){
      t=isOver?(S.won?'🏆 ¡Ganaste! Era '+S.word:'💀 Perdiste. Era '+S.word):'Adivina la palabra';
    }else if(isOver){
      t=S.won?'🏆 ¡Ganaron la ronda!':'💀 Perdieron la ronda. Era '+S.word;
    }else if(isSetup)t='✍️ Escribe una palabra secreta para tu rival';
    else if(S.phase=='wait')t='⏳ Esperando a que tu rival escriba la palabra…';
    else t=S.amSetter?'Tu rival está adivinando…':'🎯 Adivina una letra';
    q('#hSt').textContent=t;
    q('#hNote').textContent=(S.mode=='cpu'?'Contra la máquina':'En línea')+' · Errores: '+S.wrong+'/'+MAX;
    keyEls.forEach((el,i)=>{
      const l=ABC[i];
      const usada=S.guessed.includes(l);
      el.disabled=!(S.phase=='play'&&!S.amSetter)||usada;
      el.className=usada?(S.hits.includes(l)?'hit':'miss'):'';
    });
    const puedeSeguir=isOver&&(S.mode=='cpu'||c.role()=='host');
    q('#hNext').classList.toggle('hide',!puedeSeguir);
    q('#hNext').textContent=S.mode=='cpu'?'🔄 Nueva palabra':'🔄 Cambiar de rol';
  }
  function begin(setter){
    Object.assign(S,fresh());
    S.amSetter=setter;S.phase=setter?'setup':'wait';
    q('#hS').classList.add('hide');q('#hG').classList.remove('hide');
    render();
  }
  function refreshSetup(){
    box.querySelectorAll('[data-hm]').forEach(x=>x.classList.toggle('on',x.dataset.hm==S.mode));
    const esperaHost=S.mode=='online'&&c.role()!='host';
    q('#hGo').style.display=esperaHost?'none':'';
    q('#hMsg').textContent=esperaHost?'Esperando a que tu anfitrión empiece la partida…':'';
  }

  return{
    id:'ahorcado',name:'Ahorcado',icon:'🔤',ok:true,
    mount(b,context){
      box=b;c=context;
      S={mode:c.role()=='guest'?'online':'cpu',amSetter:false,...fresh()};
      box.innerHTML=`
      <div class="card" id="hS">
        <div class="lbl">Modo</div>
        <div class="row"><button class="chip on" data-hm="cpu">🤖 Contra la máquina</button><button class="chip" data-hm="online">🌐 En línea</button></div>
        <div class="muted" style="margin-top:6px">Contra la máquina: ella elige la palabra y tú adivinas. En línea: uno escribe la palabra en secreto y el otro adivina; luego cambian de rol.</div>
        <button class="big" id="hGo">▶ Empezar</button>
        <div class="muted" id="hMsg" style="text-align:center;margin-top:6px"></div>
      </div>
      <div class="card hide" id="hG">
        <div class="tStatus" id="hSt"></div>
        <div class="muted" id="hNote" style="text-align:center"></div>
        <div class="ahor-wrap" id="hGallows">
          <div class="ahor">
            <svg viewBox="0 0 200 200" aria-label="Ahorcado">
              <line class="poste" x1="20" y1="190" x2="120" y2="190"/>
              <line class="poste" x1="50" y1="190" x2="50" y2="20"/>
              <line class="poste" x1="50" y1="20" x2="110" y2="20"/>
              <line class="cuerda" x1="110" y1="20" x2="110" y2="40"/>
              <g id="hFig">
                <circle class="p head" cx="110" cy="55" r="15"/>
                <line class="p body" x1="110" y1="70" x2="110" y2="120"/>
                <line class="p larm" x1="110" y1="82" x2="90" y2="104"/>
                <line class="p rarm" x1="110" y1="82" x2="130" y2="104"/>
                <line class="p lleg" x1="110" y1="120" x2="92" y2="155"/>
                <line class="p rleg" x1="110" y1="120" x2="128" y2="155"/>
                <g id="hCara">
                  <line class="cara" x1="103" y1="49" x2="108" y2="54"/><line class="cara" x1="108" y1="49" x2="103" y2="54"/>
                  <line class="cara" x1="112" y1="49" x2="117" y2="54"/><line class="cara" x1="117" y1="49" x2="112" y2="54"/>
                </g>
              </g>
            </svg>
          </div>
        </div>
        <div class="hword" id="hWord"></div>
        <div id="hSet" class="hide">
          <div class="row"><input id="hIn" class="inp" placeholder="Palabra secreta" maxlength="12" autocomplete="off"><button class="btn" id="hSend" style="flex:0 0 auto">Enviar</button></div>
        </div>
        <div class="hkb" id="hKb"></div>
        <button class="big hide" id="hNext">🔄 Siguiente</button>
        <button class="sec" id="hBack" style="width:100%">⚙️ Cambiar ajustes</button>
      </div>`;
      const kb=q('#hKb');keyEls=[];
      for(const l of ABC){const el=document.createElement('button');el.textContent=l;el.onclick=()=>guess(l);kb.appendChild(el);keyEls.push(el)}
      box.querySelectorAll('[data-hm]').forEach(x=>x.onclick=()=>{
        if(x.dataset.hm=='online'&&!c.linked()){q('#hMsg').textContent='Primero crea o únete a una sala arriba.';return}
        S.mode=x.dataset.hm;refreshSetup();
      });
      q('#hGo').onclick=()=>{
        if(S.mode=='online'){
          if(!c.linked()){q('#hMsg').textContent='Tu rival debe estar conectado.';return}
          c.send({type:'start'});begin(true);
        }else{begin(false);newCpuRound()}
      };
      q('#hSend').onclick=enviarPalabra;
      q('#hIn').onkeydown=e=>{if(e.key=='Enter')enviarPalabra()};
      q('#hNext').onclick=()=>{
        if(S.mode=='cpu'){newCpuRound();return}
        c.send({type:'swap'});swapRoles();
      };
      q('#hBack').onclick=()=>{q('#hG').classList.add('hide');q('#hS').classList.remove('hide');refreshSetup()};
      refreshSetup();
    },
    unmount(){if(box)box.innerHTML=''},
    net(d){
      if(!S)return;
      if(d.type=='start'){S.mode='online';begin(false);return}
      if(d.type=='round'){
        S.mode='online';Object.assign(S,fresh());
        S.mask='_'.repeat(d.len);S.phase='play';render();return;
      }
      if(d.type=='guess'){
        if(!S.amSetter||S.phase!='play')return;
        const r=judge(d.l);
        if(!r)return;
        c.send({type:'state',...r});
        S.nueva=null;render();return;
      }
      if(d.type=='state'){
        const antes=S.phase;
        applyState(d);
        efectoResultado(d.hits.includes(d.l));
        if(S.phase=='over'&&antes!='over'){finalSonido();if(!S.amSetter&&typeof registrarResultado==='function')registrarResultado('ahorcado',S.won?'win':'loss')}
        render();return;
      }
      if(d.type=='swap')swapRoles();
    }
  };
})();
