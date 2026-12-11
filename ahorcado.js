/* Estilos del Ahorcado: se aplican solo cuando el juego se carga */
injectCSS(`
.hang{font-family:monospace;font-size:.95rem;line-height:1.15;color:#f1eeff;text-align:left;margin:6px auto;display:inline-block;white-space:pre;min-height:9em}
.hword{font-size:1.7rem;font-weight:800;letter-spacing:6px;text-align:center;margin:8px 0;font-family:monospace;min-height:2em;word-break:break-all}
.hkb{display:grid;grid-template-columns:repeat(9,1fr);gap:5px;margin-top:8px}
.hkb button{padding:8px 0;border-radius:8px;border:2px solid #4b4285;background:transparent;color:#f1eeff;font-weight:700;cursor:pointer;min-width:0}
.hkb button:disabled{opacity:.3;cursor:default}
.hkb button.hit{background:#7bd389;border-color:#7bd389;color:#111}
.hkb button.miss{background:#e53935;border-color:#e53935}
`);

MODS.ahorcado=(()=>{
  const MAX=6;
  const PALABRAS=['CASA','PERRO','FUTBOL','ESCUELA','COMPUTADORA','ELEFANTE','MONTANA','PLAYA','CHOCOLATE','BICICLETA','JIRAFA','MANZANA','TELEFONO','GUITARRA','CARRO','NUBE','ARCOIRIS','DINOSAURIO','PIZZA','COHETE'];
  const ABC='ABCDEFGHIJKLMNOPQRSTUVWXYZÑ';
  const DIBUJO=[
    "  +---+\n  |   |\n      |\n      |\n      |\n=========",
    "  +---+\n  |   |\n  O   |\n      |\n      |\n=========",
    "  +---+\n  |   |\n  O   |\n  |   |\n      |\n=========",
    "  +---+\n  |   |\n  O   |\n /|   |\n      |\n=========",
    "  +---+\n  |   |\n  O   |\n /|\\  |\n      |\n=========",
    "  +---+\n  |   |\n  O   |\n /|\\  |\n /    |\n=========",
    "  +---+\n  |   |\n  X   |\n /|\\  |\n / \\  |\n========="
  ];
  const norm=s=>s.toUpperCase().replace(/Ñ/g,'\u0001').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\u0001/g,'Ñ').replace(/[^A-ZÑ]/g,'');

  let box,c,S,keyEls=[];
  const q=s=>box.querySelector(s);

  const maskOf=()=>S.word.split('').map(ch=>S.guessed.includes(ch)?ch:'_').join('');
  const shownMask=()=>S.word?maskOf():S.mask;
  const fresh=()=>({word:'',mask:'',guessed:[],hits:[],wrong:0,phase:'wait',won:null});

  function judge(l){
    if(S.guessed.includes(l))return null;
    S.guessed.push(l);
    const hit=S.word.includes(l);
    if(hit)S.hits.push(l);else S.wrong++;
    const solved=S.word.split('').every(ch=>S.guessed.includes(ch));
    const lost=S.wrong>=MAX;
    if(solved||lost){S.phase='over';S.won=solved}
    return{l,hit,mask:maskOf(),guessed:S.guessed.slice(),hits:S.hits.slice(),wrong:S.wrong,over:S.phase=='over',won:S.won,word:S.phase=='over'?S.word:null};
  }
  function applyState(m){
    S.guessed=m.guessed;S.hits=m.hits;S.mask=m.mask;S.wrong=m.wrong;
    if(m.over){S.phase='over';S.won=m.won;S.word=m.word||''}
  }
  function newCpuRound(){
    S.word=PALABRAS[Math.random()*PALABRAS.length|0];
    S.mask='';S.guessed=[];S.hits=[];S.wrong=0;S.won=null;S.phase='play';
    render();
  }
  function swapRoles(){
    S.amSetter=!S.amSetter;
    Object.assign(S,fresh());
    S.phase=S.amSetter?'setup':'wait';
    render();
  }

  function guess(l){
    if(S.phase!='play'||S.amSetter||S.guessed.includes(l))return;
    if(S.mode=='cpu'){judge(l);render();return}
    c.send({type:'guess',l});
  }
  function enviarPalabra(){
    const w=norm(q('#hIn').value);
    if(w.length<3||w.length>12){q('#hMsg').textContent='La palabra debe tener entre 3 y 12 letras';return}
    S.word=w;S.phase='play';q('#hMsg').textContent='';
    c.send({type:'round',len:w.length});
    render();
  }

  function render(){
    const isSetup=S.phase=='setup',isOver=S.phase=='over';
    q('#hSet').classList.toggle('hide',!(S.mode=='online'&&isSetup));
    q('#hArt').textContent=DIBUJO[Math.min(S.wrong,MAX)];
    const m=shownMask();
    const dib=(m||'').split('').map(ch=>ch=='_'?'_':ch).join(' ');
    q('#hWord').textContent=isSetup?'':dib||'';
    let t;
    if(S.mode=='cpu'){
      t=isOver?(S.won?'🏆 ¡Ganaste! Era '+S.word:'💀 Perdiste. Era '+S.word):'Adivina la palabra';
    }else if(isOver){
      t=S.won?'🏆 ¡Ganaste la ronda!':'💀 Perdieron la ronda. Era '+S.word;
    }else if(isSetup)t='✍️ Escribe una palabra secreta para tu rival';
    else if(S.phase=='wait')t='⏳ Esperando a que tu rival escriba la palabra…';
    else t=S.amSetter?'Tu rival está adivinando…':'🎯 Adivina una letra';
    q('#hSt').textContent=t;
    q('#hNote').textContent=(S.mode=='cpu'?'Contra la máquina':'En línea')+' · Errores: '+S.wrong+'/'+MAX;
    keyEls.forEach((el,i)=>{
      const l=ABC[i];
      const used=S.guessed.includes(l);
      el.disabled=!(S.phase=='play'&&!S.amSetter)||used;
      el.className=used?(S.hits.includes(l)?'hit':'miss'):'';
    });
    const canNext=isOver&&(S.mode=='cpu'||c.role()=='host');
    q('#hNext').classList.toggle('hide',!canNext);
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
    const guestWait=S.mode=='online'&&c.role()!='host';
    q('#hGo').style.display=guestWait?'none':'';
    q('#hMsg').textContent=guestWait?'Esperando a que tu anfitrión empiece la partida…':'';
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
        <div style="text-align:center"><pre class="hang" id="hArt"></pre></div>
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
        render();return;
      }
      if(d.type=='state'){applyState(d);render();return}
      if(d.type=='swap')swapRoles();
    }
  };
})();
