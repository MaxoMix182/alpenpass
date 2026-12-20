// Score only new road time. Replaying a section cannot farm points.
export function createSkills(label,profile){
  let xp=0,best=0;
  try{
    const saved=JSON.parse(localStorage.getItem('alpenpass-skills'));
    xp=Number(saved?.xp)||0;
    best=Number(saved?.best)||0;
  }catch{}
  function showProfile(){
    profile.textContent='Level '+(1+Math.floor(xp/5000))+' · '+xp%5000+' / 5.000 XP · Rekord '+best.toLocaleString('de-DE');
  }
  showProfile();
  let points,multiplier,remaining,air,slide,fast,clean,last,notice;
  function reset(){
    points=remaining=air=slide=fast=clean=notice=0;
    multiplier=1;
    last='';
    label.hidden=true;
  }
  reset();
  function award(name,value){
    if(points)multiplier=Math.min(5,multiplier+(name===last ? .2 : .4));
    points+=value;
    remaining=4;
    last=name;
    label.hidden=false;
    label.textContent=name+'  ·  '+points+' × '+multiplier.toFixed(1).replace('.',',');
  }
  function step(dt,speed,angle,grounded,impact,grip){
    if(impact>5){
      const lost=points>0;
      reset();
      if(lost){label.hidden=false;label.textContent='Serie verloren';notice=1.2;}
      return;
    }
    if(notice>0&&(notice-=dt)<=0&&!points)label.hidden=true;
    if(!grounded)air+=dt;
    else{
      if(air>.32&&speed>7)award('Sprung',Math.round(air*300));
      air=0;
    }
    slide=grounded&&speed>8&&Math.abs(angle)>.23?slide+dt:0;
    fast=grounded&&speed>36?fast+dt:0;
    clean=grounded&&speed>16&&grip>.6&&Math.abs(angle)<.17&&!impact?clean+dt:0;
    if(slide>=.55){award(grip<.8?'Schotterdrift':'Drift',120);slide=0;}
    if(fast>=1.8){award('Tempo',150);fast=0;}
    if(clean>=3){award('Saubere Linie',100);clean=0;}
    if(points&&(remaining-=dt)<=0){
      const earned=Math.round(points*multiplier);
      xp+=earned;best=Math.max(best,earned);
      try{localStorage.setItem('alpenpass-skills',JSON.stringify({xp,best}));}catch{}
      showProfile();
      reset();
      label.hidden=false;notice=2;
      label.textContent='+'+earned.toLocaleString('de-DE')+' XP · Level '+(1+Math.floor(xp/5000));
    }
  }
  return {step,reset};
}
