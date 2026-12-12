import {initializeApp} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";
import {getDatabase,ref,set,onValue,onDisconnect,remove} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";
import {getMessaging,getToken} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-messaging.js";

/* Conexión a tu base de datos de Firebase (sala-juegos) */
const app=initializeApp({
  apiKey:"AIzaSyASTxJD5u646vGZjgh6q8inqgH5uu0PCbc",
  projectId:"sala-juegos-60efd",
  databaseURL:"https://sala-juegos-60efd-default-rtdb.firebaseio.com"
});
const db=getDatabase(app);

/* Clave pública de notificaciones web (Cloud Messaging → Certificados push web) */
const VAPID_KEY="BNBRlxfsfuAK8leDLkvHEZHjIey1Ok56cpYFt8slzws6jlrif-_M3sEhO0WTfPF6CtqBcrynBDlLdxrQEOuBXkU";
let messaging=null;
try{messaging=getMessaging(app)}catch(e){messaging=null}

async function activarAvisos(){
  if(!('serviceWorker' in navigator)||!('Notification' in window)||!messaging)
    throw new Error('Este navegador no admite avisos. En iPhone agrega la página a la pantalla de inicio.');
  const permiso=await Notification.requestPermission();
  if(permiso!=='granted')throw new Error('No se concedió el permiso de avisos');
  const reg=await navigator.serviceWorker.register('firebase-messaging-sw.js');
  const token=await getToken(messaging,{vapidKey:VAPID_KEY,serviceWorkerRegistration:reg});
  if(!token)throw new Error('No se pudo obtener la dirección de avisos');
  profile.token=token;publish();
  return token;
}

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
  clearInvite(){remove(ref(db,'invites/'+uid))},
  activarAvisos
};

window.dispatchEvent(new Event('presencia-lista'));
