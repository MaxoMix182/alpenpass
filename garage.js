import * as T from 'three';

export const cars = {
  rally: {name:'Rallye S1',short:'S1',description:'Allrad · Schotter und Asphalt · lange Federwege'},
  gt: {name:'BMW M4 GT3 EVO',short:'BMW',description:'Heckantrieb · Asphalt · stabil beim Anbremsen'},
  formula: {name:'Red Bull RB22',short:'RB22',description:'Formelwagen · Asphalt · hoher Abtrieb bei Tempo'}
};

export function createGarage(worldRenderer,loader,selected,select,preview,clearInput){
  const dialog=document.getElementById('garage');
  const canvas=document.getElementById('garageView');
  const context=canvas.getContext('2d');
  const name=document.getElementById('garageName');
  const description=document.getElementById('garageDescription');
  const choices=[...dialog.querySelectorAll('[data-garage-car]')];
  const scene=new T.Scene();
  scene.background=new T.Color('#111f27');
  const camera=new T.PerspectiveCamera(36,1,.1,65);
  scene.add(new T.HemisphereLight('#e2efff','#91785e',1.65));
  const light=new T.DirectionalLight('#fff0d6',2.55);
  light.position.set(-4,7,3);scene.add(light);
  const rim=new T.DirectionalLight('#82c7ef',2.1);
  rim.position.set(5,3,-4);scene.add(rim);
  const steel=new T.MeshStandardMaterial({color:'#323c43',roughness:.76});
  const concrete=new T.MeshStandardMaterial({color:'#53605f',roughness:.91});
  const paint=new T.MeshBasicMaterial({color:'#eeba55'});
  const lamp=new T.MeshBasicMaterial({color:'#fff1d2'});
  const cabinets=new T.MeshStandardMaterial({color:'#9c3928',roughness:.58});
  function box(material,x,y,z,w,h,d){
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),material);
    mesh.position.set(x,y,z);
    scene.add(mesh);
  }
  box(concrete,0,-.12,0,24,.24,24);
  box(steel,0,7.5,0,24,.2,24);
  for(const s of [-1,1]){
    box(concrete,s*11.8,3.75,0,.24,7.5,24);
    box(concrete,0,3.75,s*11.8,24,7.5,.24);
    box(paint,s*1.72,.005,0,.067,.01,7.2);
    box(steel,s*2.7,.08,0,.48,.16,4.8);
    box(lamp,s*3,5.1,0,.27,.12,7.4);
    box(steel,s*6.5,5.5,0,.33,.32,23.5);
    for(let i=0;i<8;i++){
      box(steel,s*11.55,3.6,(i-3.5)*3,.34,7.2,.18);
      box(steel,(i-3.5)*3,3.6,s*11.55,.18,7.2,.34);
    }
  }
  for(const z of [-5.7,5.7]){
    box(steel,-6,.97,z,3.5,.12,1.08);
    box(cabinets,-6,.46,z,3.2,.93,.88);
    for(let i=0;i<3;i++)box(steel,-6,.28+i*.23,z-Math.sign(z)*.46,2.38,.035,.075);
  }
  const garageAsset='pits-garage.glb';
  loader?.load(globalThis.alpenAssets?.[garageAsset]??'./assets/'+garageAsset,({scene:building})=>{
    const bounds=new T.Box3().setFromObject(building),size=bounds.getSize(new T.Vector3());
    const center=bounds.getCenter(new T.Vector3());
    building.position.set(-center.x,-bounds.min.y,-center.z);
    const bay=new T.Group();
    bay.add(building);
    bay.scale.setScalar(7.6/size.x);
    // Keep the front of the imported pit building facing the display bay.
    bay.position.set(-1.7,0,8.7);
    bay.rotation.y=Math.PI;
    scene.add(bay);
    canvas.dataset.garageAsset='loaded';
  },undefined,error=>console.warn('Boxengarage konnte nicht geladen werden',error));
  const shadow=new T.Mesh(new T.PlaneGeometry(3.9,6.35),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 point;
      void main(){point=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 point;
      void main(){
        float distanceFromCar=length(pow(abs(point),vec2(2.4)));
        gl_FragColor=vec4(.02,.025,.03,(1.-smoothstep(.06,.91,distanceFromCar))*.64);
      }`
  }));
  shadow.rotation.x=-Math.PI/2;
  shadow.position.y=.009;
  scene.add(shadow);
  let choice,source,revision,model,angle=.73,pointer;
  function choose(id){
    choice=id;
    name.textContent=cars[id].name;
    description.textContent=cars[id].description;
    for(const button of choices)button.setAttribute('aria-pressed',String(button.dataset.garageCar===id));
  }
  for(const button of choices)button.onclick=()=>choose(button.dataset.garageCar);
  document.getElementById('garageApply').onclick=()=>{
    select(choice);
    dialog.close();
  };
  dialog.addEventListener('close',clearInput);
  document.getElementById('garageClose').onclick=()=>dialog.close();
  canvas.onpointerdown=event=>{
    canvas.setPointerCapture(event.pointerId);
    pointer=event.clientX;
  };
  canvas.onpointermove=event=>{
    if(pointer===undefined)return;
    angle-=(event.clientX-pointer)*.012;
    pointer=event.clientX;
  };
  canvas.onlostpointercapture=()=>{pointer=undefined;};
  canvas.onkeydown=event=>{
    if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();
    angle+=event.key==='ArrowLeft'?-.22:.22;
  };
  return {
    get open(){return dialog.open;},
    show(){
      if(dialog.open)return;
      clearInput();
      choose(selected());
      dialog.showModal();
    },
    render(){
      const current=preview(choice);
      if(current!==source||current?.userData.revision!==revision){
        if(model)scene.remove(model);
        source=current;
        revision=current?.userData.revision;
        model=current?.clone();
        if(model){
          model.visible=true;
          model.position.set(0,0,0);
          model.rotation.set(0,0,0);
          model.traverse(o=>{o.visible=!o.userData.cockpit;});
          scene.add(model);
        }
      }
      const buffer=worldRenderer.domElement;
      const width=buffer.width,height=buffer.height;
      const rect=canvas.getBoundingClientRect();
      const ratio=Math.min(1.5,width/Math.max(1,rect.width),height/Math.max(1,rect.height));
      const w=Math.max(1,Math.floor(rect.width*ratio)),h=Math.max(1,Math.floor(rect.height*ratio));
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
      camera.aspect=w/h;
      const range=Math.max(7.5,8/camera.aspect);
      camera.position.set(Math.sin(angle)*range,range*.37,-Math.cos(angle)*range);
      camera.lookAt(0,.52,0);
      camera.updateProjectionMatrix();
      const dpr=worldRenderer.getPixelRatio();
      worldRenderer.setViewport(0,0,w/dpr,h/dpr);
      worldRenderer.render(scene,camera);
      context.drawImage(buffer,0,height-h,w,h,0,0,w,h);
      worldRenderer.setViewport(0,0,width/dpr,height/dpr);
    }
  };
}
