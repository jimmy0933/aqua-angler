const AU={ctx:null};
function auGain(){return S.mute?0:.8}
function auInit(){
  if(AU.ctx){if(AU.ctx.state==='suspended')AU.ctx.resume();return}
  try{const C=new(window.AudioContext||window.webkitAudioContext)();AU.ctx=C;
    AU.master=C.createGain();AU.master.gain.value=auGain();AU.master.connect(C.destination);
    AU.fx=C.createDelay(1);AU.fx.delayTime.value=.34;const fb=C.createGain();fb.gain.value=.45;const lp=C.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1800;
    AU.fx.connect(lp);lp.connect(fb);fb.connect(AU.fx);lp.connect(AU.master);
    // 水聲：低通雜訊
    const buf=C.createBuffer(1,C.sampleRate*2,C.sampleRate),d=buf.getChannelData(0);let b0=0;for(let i=0;i<d.length;i++){b0=b0*.98+(Math.random()*2-1)*.1;d[i]=b0}
    const ns=C.createBufferSource();ns.buffer=buf;ns.loop=true;const nf=C.createBiquadFilter();nf.type='lowpass';nf.frequency.value=380;const ng=C.createGain();ng.gain.value=.9;
    const lfo=C.createOscillator();lfo.frequency.value=.12;const lg=C.createGain();lg.gain.value=160;lfo.connect(lg);lg.connect(nf.frequency);lfo.start();
    ns.connect(nf);nf.connect(ng);ng.connect(AU.master);ns.start();
    AU.next=C.currentTime+.3;AU.bar=0;setInterval(auSched,300);
  }catch(e){}
}
function tone(f,t0,dur,type,vol,send,atk){const C=AU.ctx;const o=C.createOscillator(),g=C.createGain();o.type=type;o.frequency.value=f;
  g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(vol,t0+(atk||.02));g.gain.exponentialRampToValueAtTime(.0001,t0+dur);o.connect(g);g.connect(AU.master);if(send)g.connect(AU.fx);o.start(t0);o.stop(t0+dur+.05)}
const PENTA=[0,2,4,7,9],CH=[[0,4,7],[-3,0,4],[-7,-3,0],[-5,-1,2]];
const mf=(n)=>261.63*Math.pow(2,n/12);
function auSched(){
  const C=AU.ctx;if(!C||S.mute)return;
  while(AU.next<C.currentTime+1.2){
    const t=AU.next,ch=CH[AU.bar%4];
    for(const n of ch)tone(mf(n-12),t,5.2,'sine',.045,true,1.2);
    for(let i=0;i<8;i++){if(Math.random()<.62){const n=PENTA[Math.floor(Math.random()*5)]+(Math.random()<.4?12:0)+ch[0];tone(mf(n),t+i*.6,1.6,'triangle',.05,true)}}
    AU.next+=4.8;AU.bar++;
  }
}
function noiseBurst(dur,vol,f0,f1){const C=AU.ctx;const buf=C.createBuffer(1,C.sampleRate*dur,C.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length);
  const s=C.createBufferSource();s.buffer=buf;const f=C.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(f0,C.currentTime);f.frequency.exponentialRampToValueAtTime(f1,C.currentTime+dur);const g=C.createGain();g.gain.value=vol;s.connect(f);f.connect(g);g.connect(AU.master);s.start()}
function can(){return AU.ctx&&!S.mute}
const sfx={
  bubble(v){if(!can())return;const C=AU.ctx,o=C.createOscillator(),g=C.createGain(),t=C.currentTime,f=380+Math.random()*400;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*2,t+.07);g.gain.setValueAtTime(.06*(v||1),t);g.gain.exponentialRampToValueAtTime(.0001,t+.09);o.connect(g);g.connect(AU.master);o.start(t);o.stop(t+.1)},
  splash(){if(can())noiseBurst(.5,.25,2400,200)},
  drop(){if(can())noiseBurst(.18,.1,1800,400)},
  coin(){if(!can())return;const t=AU.ctx.currentTime;tone(1320,t,.18,'square',.04);tone(1760,t+.07,.28,'square',.04)},
  bite(){if(!can())return;const t=AU.ctx.currentTime;for(let i=0;i<3;i++)tone(880+i*220,t+i*.09,.14,'square',.07)},
  fail(){if(!can())return;const t=AU.ctx.currentTime;tone(300,t,.3,'sawtooth',.06);tone(200,t+.18,.4,'sawtooth',.06)},
  chime(){if(!can())return;const t=AU.ctx.currentTime;[0,4,7,12].forEach((n,i)=>tone(mf(n+12),t+i*.09,1,'sine',.07,true))},
  catch(r){if(!can())return;const t=AU.ctx.currentTime,seq=[[0,4,7],[0,4,7,12],[0,4,7,12,16],[0,4,7,12,16,19],[0,4,7,12,16,19,24,28]][r];seq.forEach((n,i)=>tone(mf(n+12),t+i*.1,.5+r*.15,'triangle',.09,true))},
  click(){if(can())tone(700,AU.ctx.currentTime,.06,'sine',.05)}
};
