// Abendlicht — 32 bars, 72 BPM. Schedule against the audio clock independently of rendering.
function score(ctx,bus){
  const beat=60/72, tau=2*Math.PI;
  const chords=[
    [38,57,61,64,66],[33,56,59,61,64],[35,54,57,61,62],[31,54,57,59,62],
    [38,54,57,61,64],[42,52,57,61,64],[31,54,57,59,62],[33,52,57,59,64],
    [35,54,57,61,62],[42,52,57,61,64],[31,54,57,59,62],[38,54,57,61,64],
    [40,55,59,62,66],[35,54,57,61,62],[31,54,57,59,62],[33,52,56,59,64]
  ];
  const melody=[
    [[1,69],[2.5,73],[3,76]],[[.5,73],[2,71]],[[0,69],[1.5,66],[3,64]],[[.5,62]],
    [[0,66],[1,69],[2.5,76]],[[0,73],[2,69]],[[.5,71],[2,69],[3,66]],[[1,64]],
    [[0,74],[1.5,73],[2,69]],[[0,66],[2.5,64]],[[.5,62],[2,66],[3,69]],[[1,73]],
    [[0,71],[1,69],[2.5,66]],[[0,62],[2,61]],[[0,59],[1.5,62],[3,66]],[[.5,64]]
  ];
  const room=ctx.createConvolver(),ir=ctx.createBuffer(2,ctx.sampleRate*3,ctx.sampleRate);
  for(let ch=0;ch<2;ch++){
    const a=ir.getChannelData(ch);
    for(let i=900;i<a.length;i++)a[i]=(2*Math.random()-1)*Math.exp(-7*i/a.length);
  }
  room.buffer=ir;
  const wet=ctx.createGain();wet.gain.value=.29;room.connect(wet).connect(bus);
  const keys=ctx.createPeriodicWave(new Float32Array(9),new Float32Array([0,1,.29,.145,.06,.025,.02,.008,.005]));
  const string=ctx.createPeriodicWave(new Float32Array(6),new Float32Array([0,1,.18,.11,.04,.018]));
  function note(midi,t,amp,pan,pad=false){
    const env=ctx.createGain(),p=ctx.createStereoPanner();
    p.pan.value=pan;env.connect(p);p.connect(bus);p.connect(room);
    const start=t+(pad?0:Math.random()*.014);
    const end=start+(pad?5.4:midi<48?4.4:3.3);
    const g=env.gain;
    g.setValueAtTime(0,start);
    g.linearRampToValueAtTime(amp,start+(pad?1.12:.022));
    if(pad)g.linearRampToValueAtTime(amp*.82,start+2.94);
    else g.exponentialRampToValueAtTime(.42*amp,start+.39);
    g.exponentialRampToValueAtTime(.00008,end);
    for(const cents of pad?[-5,5]:[0]){
      const osc=ctx.createOscillator();osc.setPeriodicWave(pad?string:keys);
      osc.frequency.value=440*2**((midi-69)/12);osc.detune.value=cents;
      osc.connect(env);osc.start(start);osc.stop(end+.02);
    }
  }
  let bar=0,next=ctx.currentTime+.12;
  function schedule(){
    if(ctx.state!=='running')return;
    if(next<ctx.currentTime)next=ctx.currentTime+.08;
    while(next<ctx.currentTime+1.5){
      const index=bar%16,chord=chords[index],second=bar>=16;
      note(chord[0],next,.138,0);
      for(let j=1;j<=3;j++)note(chord[j],next,.022,(j-2)*.48,true);
      const pattern=second?[1,3,4,2,3]:[1,2,4,3];
      pattern.forEach((v,j)=>note(chord[v],next+[.04,.55,1.53,2.52,3.54][j]*beat,.062-j*.004,j%2?.28:-.24));
      if(second||index%4!==3){
        const phrase=melody[index];
        for(const [offset,pitch] of phrase)note(second&&offset===0?pitch-12:pitch,next+offset*beat,second?.09:.106,.12);
      }
      next+=4*beat;bar=(bar+1)%32;
    }
  }
  schedule();setInterval(schedule,420);
}

function mixer(ctx){
  function gain(dest,value=0){
    const g=ctx.createGain();g.gain.value=value;g.connect(dest);return g;
  }
  const ceiling=ctx.createDynamicsCompressor();
  ceiling.threshold.value=-12;ceiling.knee.value=9;ceiling.ratio.value=5;
  ceiling.attack.value=.006;ceiling.release.value=.24;ceiling.connect(ctx.destination);
  const master=gain(ceiling),music=gain(master),fx=gain(master),car=gain(fx);
  function filter(dest,type,hz,q=.7){
    const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=hz;n.Q.value=q;n.connect(dest);return n;
  }
  const cabin=filter(car,'lowpass',9200);
  const smooth=(param,value,time=.105)=>param.setTargetAtTime(value,ctx.currentTime,time);
  function loop(dest,buffer){
    const src=ctx.createBufferSource();src.buffer=buffer;src.loop=true;src.connect(dest);
    src.start(0,Math.random()*buffer.duration);return src;
  }
  const sr=ctx.sampleRate;
  function buffer(seconds,sample){
    const buf=ctx.createBuffer(1,Math.round(seconds*sr),sr),a=buf.getChannelData(0);
    for(let i=0;i<a.length;i++)a[i]=sample(i/sr);
    return buf;
  }
  const hiss=buffer(3,()=>Math.random()*2-1);
  function noise(dest,freq,q,source=hiss){
    const vol=gain(dest),tone=filter(vol,'bandpass',freq,q),src=loop(tone,source);
    return (level,hz=freq,rate=1)=>{
      smooth(vol.gain,level,.085);smooth(tone.frequency,hz);smooth(src.playbackRate,rate);
    };
  }
  // At 960 rpm the five cylinders fire 40 times per second.
  const firingOrder = [1,.78,.91,.85,.96];
  const motor=buffer(1,t=>{
    const phase=t*40+.025*Math.sin(t*2*Math.PI*2);
    const pulse=phase%1, p=pulse*2*Math.PI;
    const body=.65*Math.sin(p)+.27*Math.sin(2*p+.35)+.14*Math.sin(3*p);
    const edge=Math.sin(Math.PI*pulse)**2*Math.exp(-pulse*5);
    const bark=5.1*edge*(Math.sin(7*p+.45)+.49*Math.sin(13*p)+.19*Math.sin(19*p));
    return Math.tanh(1.28*firingOrder[Math.floor(phase)%5]*(body+bark))*.82;
  });
  const exhaust=gain(cabin),tone=filter(exhaust,'lowpass',490),engine=loop(tone,motor);
  const raspGain=gain(cabin),rasp=filter(raspGain,'bandpass',980,.83);
  engine.connect(rasp);
  const air=noise(cabin,690,1.3),roll=noise(cabin,370,.72),wind=noise(cabin,255,.55);
  const grit=noise(cabin,1600,.65,buffer(2,t=>(Math.random()*2-1)*(.24+.76*Math.random()**10)));
  const skid=noise(cabin,1100,6),brake=noise(cabin,1590,12);
  const breeze=noise(fx,495,.62),stream=noise(fx,1800,.5),surf=noise(fx,770,.4);
  // Edvvc, Goodwood 2009, CC BY-SA 3.0. Loop edits and attribution in alpen-assets.html.
  const recordings=[];
  const inlet=noise(cabin,2300,1.8);
  const whistle=gain(cabin),turbo=ctx.createOscillator();
  turbo.type='sine';turbo.connect(whistle);turbo.start();
  let boost=0,previousGas=0,gear=0,lastHit=-1,previous=0;
  Promise.all([122,182,338].map(async frequency=>{
    const file='s1-'+frequency+'.wav';
    const response=await fetch(globalThis.alpenAssets?.[file]??'./assets/'+file);
    if(!response.ok)throw Error(file);
    const decoded=await ctx.decodeAudioData(await response.arrayBuffer());
    const volume=gain(cabin),src=loop(volume,decoded);
    return {src,volume,rpm:frequency*24};
  })).then(samples=>{
    recordings.push(...samples);
    document.getElementById('sound').dataset.samples=String(samples.length);
  }).catch(err=>console.warn('S1-Samples nicht geladen',err));
  function knock(power,deep=false){
    const env=gain(cabin),src=ctx.createBufferSource();src.buffer=hiss;
    const t=ctx.currentTime,d=deep?.27:.115;
    const f=filter(env,'lowpass',deep?680:310);
    f.frequency.exponentialRampToValueAtTime(82,t+d);
    env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(power,t+.006);
    env.gain.exponentialRampToValueAtTime(.0001,t+d);src.connect(f);
    src.start(t,.2);src.stop(t+d);
  }
  score(ctx,music);
  return {
    volume(m,e,mute){
      smooth(master.gain,mute?0:.91,.035);smooth(music.gain,m);smooth(fx.gain,e);
    },
    environment(distance,shore,altitude){
      const gust = Math.min(1,Math.max(0,altitude/630));
      breeze(.064+.018*Math.sin(ctx.currentTime*.43)+gust*.047,495+gust*155);
      stream(.165/(1+(distance/24)**2));
      const swell = .5 + .32*Math.sin(ctx.currentTime*.77) + .18*Math.sin(ctx.currentTime*1.63);
      surf((.06+.13*swell)/(1+(shore/83)**2),510+420*swell);
    },
    stop(){smooth(car.gain,0,.08);gear=previous=previousGas=boost=0;},
    hit(speed){
      if(speed>2&&ctx.currentTime-lastHit>.48){
        knock(Math.min(1.34,speed*.085),true);lastHit=ctx.currentTime;
      }
    },
    drive(velocity,throttle,slide,surface,fp,tach){
      const v=Math.abs(velocity),speed=Math.min(1,v/36),time=ctx.currentTime;
      const loose=surface==='Schotter',grass=surface==='Wiese';
      const gas=throttle*velocity>=0?Math.abs(throttle):0;
      const old=gear;
      gear=tach.gear;
      if(gear!==old&&Math.abs(v-previous)<3)knock(.29);
      previous=v;
      const rpm=tach.rpm;
      boost=tach.boost;
      const lifted = previousGas>.55 && gas<.15;
      if((lifted||gear>old)&&rpm>3050){
        const env=gain(cabin),source=ctx.createBufferSource(),f=filter(env,'bandpass',3400,1.1);
        source.buffer=hiss;source.connect(f);source.start(time);source.stop(time+.32);
        env.gain.linearRampToValueAtTime(.048+.074*boost,time+.018);
        env.gain.exponentialRampToValueAtTime(.0001,time+.31);
        f.frequency.exponentialRampToValueAtTime(930,time+.28);
        if (lifted && rpm>3900) knock(.18 + .14*boost);
      }
      previousGas=gas;
      smooth(whistle.gain,.006*boost);smooth(turbo.frequency,880+1580*boost,.16);
      inlet(.039*boost,1250+boost*1940);
      const middle=Math.max(0,Math.min(1,(rpm-2750)/1650)), high=Math.max(0,Math.min(1,(rpm-4600)/2150));
      const weights=[1-middle,middle-high,high];
      recordings.forEach(({src,volume,rpm:base},i)=>{
        smooth(src.playbackRate,Math.max(.32,rpm/base),.048);
        smooth(volume.gain,Math.sqrt(weights[i])*(.09+gas*.105+.044*boost)*Math.min(1,rpm/2100),.054);
      });
      smooth(car.gain,1,.13);smooth(cabin.frequency,fp?2050:9100);
      smooth(engine.playbackRate,rpm/960,.058);
      smooth(tone.frequency,300+rpm*.054+gas*210);
      smooth(exhaust.gain,.113+.102*gas+.017*speed);
      smooth(rasp.frequency,490+rpm*.165);
      smooth(raspGain.gain,(.014+.094*gas)*Math.min(1,rpm/2500));
      air(.047*gas,410+rpm*.144);
      wind(.49*speed**1.5,220+speed*220);
      roll((grass?.23:.15)*Math.min(1,v/14),grass?210:390+speed*180);
      grit((loose?.39:grass?.18:0)*Math.min(1,v/10),grass?900:1890,.64+speed);
      const scrub=slide*Math.min(1,v/6);
      skid(scrub*(loose?.27:grass?.15:.57),loose?540:930+speed*310+Math.sin(time*27)*42);
      brake(loose||grass?0:scrub*.23,1560+Math.sin(time*16)*73);
    }
  };
}

export function createAudio(){
  const el=id=>document.getElementById(id);
  const music=el('musicVolume'),effects=el('fxVolume'),toggle=el('muteAudio'),button=el('audioBtn'),panel=el('audioPanel');
  let ctx,bus,muted=false;
  try{
    const prefs=JSON.parse(localStorage.getItem('alpenSound'));
    if(prefs){music.value=prefs.music;effects.value=prefs.effects;muted=!!prefs.muted;}
  }catch{}
  function apply(){
    toggle.textContent=muted?'Ton einschalten':'Stummschalten';
    toggle.setAttribute('aria-pressed',String(muted));
    button.textContent=muted?'Ton aus':'♫  Audio';
    el('musicLevel').textContent=music.value+' %';el('fxLevel').textContent=effects.value+' %';
    bus?.volume(music.value/100,effects.value/100,muted);
    try{localStorage.setItem('alpenSound',JSON.stringify({music:music.value,effects:effects.value,muted}));}catch{}
  }
  function start(){
    if(!ctx){
      try{ctx=new AudioContext();bus=mixer(ctx);apply();}
      catch{button.textContent='Audio nicht verfügbar';return;}
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }
  function open(value){
    panel.hidden=!value;button.setAttribute('aria-expanded',String(value));
  }
  button.onclick=()=>{start();open(panel.hidden);};
  toggle.onclick=()=>{muted=!muted;apply();};
  for(const slider of [effects,music])slider.oninput=()=>{muted=false;apply();};
  document.addEventListener('pointerdown',e=>{
    if(!el('sound').contains(e.target))open(false);
    if(e.target.closest('[data-view],#drive,#map,#viewport'))start();
  });
  document.addEventListener('visibilitychange',()=>{
    if(!ctx)return;
    if(document.hidden)ctx.suspend().catch(()=>{});else start();
  });
  window.addEventListener('keydown',e=>{
    if(e.code==='KeyM'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){start();muted=!muted;apply();}
  });
  apply();
  return {start,drive:(...args)=>bus?.drive(...args),stop:()=>bus?.stop(),hit:v=>bus?.hit(v),environment:(...args)=>bus?.environment(...args)};
}

