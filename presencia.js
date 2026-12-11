import {initializeApp} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";
import {getDatabase,ref,set,onValue,onDisconnect,remove} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

/* Conexión a tu base de datos de Firebase (sala-juegos) */
const app=initializeApp({
  apiKey:"AIzaSyASTxJD5u646vGZjgh6q8inqgH5uu0PCbc",
  projectId:"sala-juegos-60efd",
  databaseURL:"https://sala-juegos-60efd-default-rtdb.firebaseio.com"
});
const db=getDatabase(app);

/* Identificador de este teléfono (se guarda en el navegador) */
let uid=localStorage.getItem('hub_uid');
if(!uid){uid=(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(36).slice(2));localStorage.setItem('hub_uid',uid)}

let profile={name:'Jugador',avatar:'🦊',room:null};
const mine=()=>ref(db,'presence/'+uid);
function publish(){set(mine(),{...profile,ts:Date.now()})}

/* Al cerrar la página, el usuario desaparece de la lista */
onDisconnect(mine()).remove();

window.Presencia={
  uid,
  setProfile(p){profile={...profile,...p};publish()},
  setRoom(code){
    const nuevo=code||null;
    if(profile.room===nuevo)return;
    profile.room=nuevo;publish();
  },
  onUsers(cb){
    onValue(ref(db,'presence'),s=>{
      const v=s.val()||{};
      cb(Object.entries(v).filter(([k])=>k!=uid).map(([k,x])=>({uid:k,...x})));
    });
  },
  invite(toUid,code){
    set(ref(db,'invites/'+toUid),{from:profile.name,code,t:Date.now()});
  },
  onInvite(cb){
    onValue(ref(db,'invites/'+uid),s=>{if(s.val())cb(s.val())});
  },
  clearInvite(){remove(ref(db,'invites/'+uid))}
};

window.dispatchEvent(new Event('presencia-lista'));
