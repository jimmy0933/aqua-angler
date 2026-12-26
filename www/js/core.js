// ================= 存檔、語音 =================
const KEY='aquaangler.v1';
let S;
function fresh(){return{coins:0,cap:8,fishes:[{id:'goldfish',g:.5}],found:{goldfish:1},bait:{good:0,top:0},sel:'normal',decor:[],mute:false,voiceOff:false,luck:0,luckN:0,cap2:6,love:{},eggs:[]}}
// 目前看的魚缸：0 大魚缸、1 寶寶魚缸。住在寶寶魚缸的魚有 t:1
let tank=0;
function load(){try{S=JSON.parse(localStorage.getItem(KEY))||fresh()}catch(e){S=fresh()}
  S={...fresh(),...S};S.fishes=S.fishes.map(f=>typeof f==='string'?{id:f,g:1}:f).filter(f=>BYID[f.id]);S.eggs=S.eggs.filter(e=>BYID[e.id])}
const inTank=t=>S.fishes.filter(f=>(f.t?1:0)===t);
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
load();
// Android 的 WebView 沒有 speechSynthesis，手機上走原生 TextToSpeech 外掛；瀏覽器則用 Web Speech
const Voice={busy:0,native:!!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform()&&Capacitor.nativePromise),acted:false,v:null,seq:0,
  pick(){try{const l=speechSynthesis.getVoices();Voice.v=l.find(v=>/zh[-_]TW/i.test(v.lang))||l.find(v=>/^zh/i.test(v.lang))||null}catch(e){}},
  stop(){Voice.seq++;Voice.busy=0;try{Voice.native?Capacitor.nativePromise('TextToSpeech','stop',{}).catch(()=>{}):speechSynthesis.cancel()}catch(e){}}};
if('speechSynthesis' in window){Voice.pick();try{speechSynthesis.onvoiceschanged=Voice.pick}catch(e){}}
// low：正在講話時就略過，不打斷
function say(t,low){
  if(S.voiceOff||!Voice.acted)return;const now=Date.now();if(low&&now<Voice.busy)return;
  Voice.stop();const id=Voice.seq;Voice.busy=now+1200+t.length*260;const done=()=>{if(id===Voice.seq)Voice.busy=0};
  if(Voice.native){Capacitor.nativePromise('TextToSpeech','speak',{text:t,lang:'zh-TW',rate:.9,pitch:1.3,volume:1,category:'ambient',queueStrategy:0}).then(done,done);return}
  if(!('speechSynthesis' in window))return;
  try{const u=new SpeechSynthesisUtterance(t);u.lang='zh-TW';if(Voice.v)u.voice=Voice.v;u.rate=.88;u.pitch=1.35;u.onend=done;speechSynthesis.speak(u)}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.hidden){Voice.stop();if(AU.ctx)AU.ctx.suspend()}else if(AU.ctx)AU.ctx.resume()});
