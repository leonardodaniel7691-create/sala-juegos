import {initializeApp} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";
import {getDatabase,ref,set,get,update,onValue,onDisconnect,remove,runTransaction} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";
import {getAuth,onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,signInWithPopup,GoogleAuthProvider,signOut,updateProfile} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";
import {getMessaging,getToken} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-messaging.js";

const app=initializeApp({
  apiKey:"AIzaSyASTxJD5u646vGZjgh6q8inqgH5uu0PCbc",
  authDomain:"sala-juegos-60efd.firebaseapp.com",
  projectId:"sala-juegos-60efd",
  databaseURL:"https://sala-juegos-60efd-default-rtdb.firebaseio.com",
  messagingSenderId:"465487417983",
  appId:"1:465487417983:web:065294421512e372d2e54a"
});
const db=getDatabase(app);
const auth=getAuth(app);
const VAPID_KEY="BNBRlxfsfuAK8leDLkvHEZHjIey1Ok56cpYFt8slzws6jlrif-_M3sEhO0WTfPF6CtqBcrynBDlLdxrQEOuBXkU";
let messaging=null;
try{messaging=getMessaging(app)}catch(e){messaging=null}

let uid=null, perfil=null, miSala=null, estado=null, iniciado=false;
let cbAuth=null, cbAmigos=()=>{}, cbSolic=()=>{}, cbInv=()=>{};
let amigosRaw={}, presencia={};
const LETRAS='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const codigoAzar=()=>Array.from({length:6},()=>LETRAS[Math.random()*LETRAS.length|0]).join('');

async function crearCodigo(){
  for(let i=0;i<10;i++){
    const c=codigoAzar();
    const s=await get(ref(db,'codes/'+c));
    if(!s.exists())return c;
  }
  throw new Error('No se pudo crear tu código, intenta de nuevo');
}
async function asegurarPerfil(u,nombre){
  const uref=ref(db,'users/'+u.uid);
  const actual=(await get(uref)).val()||{};
  let code=actual.code;
  if(!code){
    code=await crearCodigo();
    await set(ref(db,'codes/'+code),u.uid);
  }
  const datos={
    name:(actual.name||nombre||'Jugador').slice(0,14),
    avatar:actual.avatar||'🦊',
    code
  };
  await update(uref,datos);
  return datos;
}
function publicar(){
  if(!uid||!perfil)return;
  const datos={name:perfil.name,avatar:perfil.avatar,ts:Date.now()};
  if(miSala)datos.room=miSala;
  set(ref(db,'presence/'+uid),datos).catch(()=>{});
}
function emitirAmigos(){
  const lista=Object.entries(amigosRaw).map(([k,x])=>{
    const p=presencia[k];
    return{uid:k,name:x.name||'Amigo',avatar:x.avatar||'🙂',online:!!p,room:(p&&p.room)||null};
  });
  cbAmigos(lista);
}
function iniciarListeners(){
  onValue(ref(db,'presence'),s=>{presencia=s.val()||{};emitirAmigos()});
  onValue(ref(db,'friends/'+uid),s=>{amigosRaw=s.val()||{};emitirAmigos()});
  onValue(ref(db,'requests/'+uid),s=>{
    const v=s.val()||{};
    cbSolic(Object.entries(v).map(([k,x])=>({uid:k,...x})));
  });
  onValue(ref(db,'invites/'+uid),s=>{if(s.val())cbInv(s.val())});
}

onAuthStateChanged(auth,async u=>{
  if(!u){estado={u:null,p:null};uid=null;perfil=null;if(cbAuth)cbAuth(null,null);return}
  uid=u.uid;
  try{perfil=await asegurarPerfil(u,u.displayName)}
  catch(e){perfil={name:(u.displayName||'Jugador').slice(0,14),avatar:'🦊',code:'------'}}
  estado={u,p:perfil};
  if(cbAuth)cbAuth(u,perfil);
  if(!iniciado){iniciado=true;iniciarListeners()}
  onDisconnect(ref(db,'presence/'+uid)).remove();
  publicar();
});

window.Presencia={
  get uid(){return uid},
  onAuth(cb){cbAuth=cb;if(estado)cb(estado.u,estado.p)},
  login(email,pass){return signInWithEmailAndPassword(auth,email,pass)},
  async registrar(email,pass,nombre){
    const cred=await createUserWithEmailAndPassword(auth,email,pass);
    const n=(nombre||'Jugador').slice(0,14);
    await updateProfile(cred.user,{displayName:n});
    await asegurarPerfil(cred.user,n);
  },
  google(){return signInWithPopup(auth,new GoogleAuthProvider())},
  async salir(){await signOut(auth);location.reload()},
  setProfile(p){
    if(!uid)return;
    perfil={...perfil,...p};
    update(ref(db,'users/'+uid),p).catch(()=>{});
    publicar();
  },
  setRoom(c){
    const n=c||null;
    if(miSala===n)return;
    miSala=n;publicar();
  },
  onFriends(cb){cbAmigos=cb;emitirAmigos()},
  onRequests(cb){cbSolic=cb},
  onInvite(cb){cbInv=cb},
  clearInvite(){if(uid)remove(ref(db,'invites/'+uid)).catch(()=>{})},
  async agregarAmigo(codigo){
    const s=await get(ref(db,'codes/'+codigo));
    if(!s.exists())throw new Error('Ese código no existe');
    const otro=s.val();
    if(otro===uid)throw new Error('Ese es tu propio código');
    if(amigosRaw[otro])throw new Error('Ya son amigos');
    await set(ref(db,'requests/'+otro+'/'+uid),{name:perfil.name,avatar:perfil.avatar,code:perfil.code,t:Date.now()});
  },
  async aceptar(s){
    await set(ref(db,'friends/'+uid+'/'+s.uid),{name:s.name,avatar:s.avatar||'🙂'});
    await set(ref(db,'friends/'+s.uid+'/'+uid),{name:perfil.name,avatar:perfil.avatar});
    await remove(ref(db,'requests/'+uid+'/'+s.uid));
  },
  rechazar(otro){return remove(ref(db,'requests/'+uid+'/'+otro))},
  quitarAmigo(otro){return Promise.all([remove(ref(db,'friends/'+uid+'/'+otro)),remove(ref(db,'friends/'+otro+'/'+uid))])},
  async invitar(otro,codigo){
    await set(ref(db,'invites/'+otro),{from:perfil.name,code:codigo,t:Date.now()});
    return (await get(ref(db,'users/'+otro+'/token'))).val();
  },
  registrarResultado(juego,r){
    if(!uid)return;
    runTransaction(ref(db,'stats/'+uid+'/'+juego),v=>{
      v=v||{w:0,l:0,d:0,racha:0,mejor:0};
      if(r=='win'){v.w++;v.racha=Math.max(0,v.racha||0)+1;v.mejor=Math.max(v.mejor||0,v.racha)}
      else if(r=='loss'){v.l++;v.racha=Math.min(0,v.racha||0)-1}
      else{v.d++;v.racha=0}
      return v;
    }).catch(()=>{});
  },
  statsDe(uids){
    return Promise.all(uids.map(u=>get(ref(db,'stats/'+u)).then(x=>[u,x.val()||{}]).catch(()=>[u,{}])))
      .then(a=>Object.fromEntries(a));
  },
  async activarAvisos(){
    if(!('serviceWorker' in navigator)||!('Notification' in window)||!messaging)
      throw new Error('Este navegador no admite avisos. En iPhone agrega la página a la pantalla de inicio.');
    const permiso=await Notification.requestPermission();
    if(permiso!=='granted')throw new Error('No se concedió el permiso de avisos');
    const reg=await navigator.serviceWorker.register('firebase-messaging-sw.js');
    const token=await getToken(messaging,{vapidKey:VAPID_KEY,serviceWorkerRegistration:reg});
    if(!token)throw new Error('No se pudo obtener la dirección de avisos');
    await update(ref(db,'users/'+uid),{token});
    return token;
  }
};
window.dispatchEvent(new Event('presencia-lista'));
