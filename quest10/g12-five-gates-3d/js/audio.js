/* WebAudio only, every sound is synthesised. Nothing is downloaded. */
(function(){
  var ctx=null,master=null,muted=false,amb=null,ambGain=null,started=false;
  try{muted=localStorage.getItem('fg3d:mute')==='1';}catch(e){}
  var NOAUDIO=/[?&]mute=1/.test(location.search);
  var stateLog={created:false,muted:false};
  function init(){
    if(NOAUDIO)return;
    if(ctx){if(ctx.state==='suspended')ctx.resume();return;}
    var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    try{ctx=new AC();}catch(e){ctx=null;return;}
    stateLog.created=true;
    master=ctx.createGain();master.gain.value=muted?0:0.8;master.connect(ctx.destination);
    startAmbient();
  }
  function now(){return ctx.currentTime;}
  function env(g,t,a,peak,d){g.gain.cancelScheduledValues(t);g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(peak,t+a);g.gain.exponentialRampToValueAtTime(0.0001,t+a+d);}
  function tone(type,f0,f1,t,dur,peak,dest){
    var o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);
    if(f1&&f1!==f0)o.frequency.exponentialRampToValueAtTime(f1,t+dur);
    env(g,t,0.008,peak,dur);o.connect(g);g.connect(dest||master);o.start(t);o.stop(t+dur+0.05);return o;
  }
  var noiseBuf=null;
  function noise(t,dur,peak,fType,f0,f1,q){
    if(!noiseBuf){var n=ctx.sampleRate*1.5,b=ctx.createBuffer(1,n,ctx.sampleRate),d=b.getChannelData(0);for(var i=0;i<n;i++)d[i]=Math.random()*2-1;noiseBuf=b;}
    var s=ctx.createBufferSource();s.buffer=noiseBuf;var f=ctx.createBiquadFilter();f.type=fType||'lowpass';f.frequency.setValueAtTime(f0||1000,t);
    if(f1)f.frequency.exponentialRampToValueAtTime(f1,t+dur);f.Q.value=q||1;var g=ctx.createGain();env(g,t,0.005,peak,dur);
    s.connect(f);f.connect(g);g.connect(master);s.start(t);s.stop(t+dur+0.05);
  }
  function startAmbient(){
    if(started)return;started=true;
    ambGain=ctx.createGain();ambGain.gain.value=0.05;ambGain.connect(master);
    // low drone: two detuned saws through a slow low-pass, plus a wobbling fifth
    var lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=260;lp.connect(ambGain);
    [55,55.4,82.5].forEach(function(f,i){var o=ctx.createOscillator();o.type=i<2?'sawtooth':'sine';o.frequency.value=f;var g=ctx.createGain();g.gain.value=i<2?0.35:0.5;o.connect(g);g.connect(lp);o.start();});
    var lfo=ctx.createOscillator(),lg=ctx.createGain();lfo.frequency.value=0.07;lg.gain.value=90;lfo.connect(lg);lg.connect(lp.frequency);lfo.start();
    // soft torch crackle: sparse filtered noise ticks
    (function crack(){if(!ctx)return;if(!muted){var t=now();noise(t,0.05,0.05+Math.random()*0.05,'highpass',2500+Math.random()*3000,0,1);}setTimeout(crack,300+Math.random()*1400);})();
  }
  var S={
    init:init,
    setMute:function(m){muted=!!m;try{localStorage.setItem('fg3d:mute',muted?'1':'0');}catch(e){}if(master)master.gain.value=muted?0:0.8;},
    isMuted:function(){return muted;},
    info:function(){return{noAudio:NOAUDIO,ctx:!!ctx,state:ctx?ctx.state:null,master:master?master.gain.value:null,muted:muted};},
    play:function(name,arg){
      if(!ctx||muted||ctx.state!=='running')return;var t=now(),f=S._[name];if(f)f(t,arg);
    },
    _:{
      cast:function(t){tone('sawtooth',300,1100,t,0.35,0.12);tone('sine',600,1800,t,0.35,0.08);noise(t,0.3,0.06,'bandpass',800,3000,3);},
      impact:function(t){tone('sine',160,40,t,0.3,0.4);noise(t,0.22,0.25,'lowpass',3000,300,0.8);tone('square',500,200,t,0.08,0.06);},
      coin:function(t){tone('square',988,988,t,0.07,0.09);tone('square',1319,1319,t+0.07,0.22,0.09);tone('sine',2638,2638,t+0.07,0.25,0.04);},
      coinDrop:function(t){tone('square',700,380,t,0.25,0.08);tone('triangle',260,150,t+0.2,0.2,0.1);},
      miss:function(t){tone('sawtooth',220,90,t,0.5,0.14);tone('sawtooth',233,95,t,0.5,0.1);noise(t,0.25,0.12,'lowpass',900,200,1);},
      junk:function(t){tone('square',330,300,t,0.12,0.07);tone('square',310,270,t+0.13,0.2,0.07);},
      gate:function(t){noise(t,1.8,0.22,'lowpass',500,120,0.8);tone('sawtooth',70,45,t,1.8,0.12);for(var i=0;i<8;i++)tone('square',180+Math.random()*60,150,t+i*0.2,0.06,0.04);},
      chest:function(t){tone('sine',392,392,t,0.4,0.12);tone('sine',523,523,t+0.1,0.4,0.12);tone('sine',659,659,t+0.2,0.5,0.12);tone('sine',784,784,t+0.3,0.8,0.12);noise(t,0.5,0.06,'highpass',4000,6000,1);},
      victory:function(t){[523,659,784,1047,784,1047,1319].forEach(function(f,i){tone('triangle',f,f,t+i*0.14,0.4,0.14);tone('sine',f/2,f/2,t+i*0.14,0.4,0.1);});},
      spawn:function(t){noise(t,1.2,0.2,'lowpass',200,900,1);tone('sine',60,120,t,1.2,0.2);},
      rise:function(t){tone('sawtooth',90,260,t,1,0.07);},
      charge:function(t,n){var f=200+(n||0)*60;tone('sawtooth',f,f*2.2,t,0.5,0.08);tone('sine',f*2,f*4,t,0.5,0.05);},
      roar:function(t){tone('sawtooth',110,55,t,1.4,0.2);tone('square',90,45,t,1.4,0.1);noise(t,1.2,0.25,'lowpass',1200,150,1);},
      collapse:function(t){for(var i=0;i<10;i++){noise(t+i*0.07,0.1,0.18,'bandpass',900+Math.random()*900,400,4);}tone('sine',120,35,t,1,0.25);},
      shatter:function(t){for(var i=0;i<6;i++)tone('triangle',1500+Math.random()*2500,800,t+i*0.03,0.2,0.06);noise(t,0.3,0.2,'highpass',2500,5000,1);},
      click:function(t){tone('square',660,660,t,0.04,0.05);},
      step:function(t){noise(t,0.06,0.06,'lowpass',500,200,1);},
      key:function(t){[1568,2093,2637,3136].forEach(function(f,i){tone('sine',f,f,t+i*0.06,0.3,0.07);});}
    }
  };
  window.SFX=S;
})();
