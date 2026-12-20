import * as T from 'three';

// Both flanks share the same front-to-rear coordinates. Only lettering flips.
export function gtLivery(environment){
  const atlas=document.createElement('canvas');
  atlas.width=2048;
  atlas.height=1024;
  const c=atlas.getContext('2d');
  const yellow='#edc600',ink='#10121b';
  c.scale(2.048,2.048);
  c.fillStyle=yellow;
  c.fillRect(0,0,1000,500);
  function shape(path,color=ink){
    c.fillStyle=color;
    c.fill(new Path2D(path));
  }
  function hatch(path,step=12,width=5){
    c.save();
    c.clip(new Path2D(path));
    c.fillStyle=ink;
    c.transform(1,0,-.72,1,0,0);
    for(let i=0;i<1200;i+=step)c.fillRect(i,0,width,250);
    c.restore();
  }
  function drawSide(right){
    function label(text,x,y,font,color=ink){
    c.save();
    c.translate(x,y);
    if(right)c.scale(-1,1);
    c.textAlign='center';
    c.font=font;
    c.fillStyle=color;
    c.fillText(text,0,0);
    c.restore();
    }
    c.save();
    if(right)c.translate(0,250);
    shape('M0 217H302L320 194H601L633 210H1000V250H0Z');
    hatch('M229 86H354L320 139H263Z M610 86H854L820 109H593Z M845 119H963L928 167H808Z M264 182H351L324 216H254Z M513 194H615L592 218H495Z M35 187H126V218H12Z',13,6);
    hatch('M302 124H345V168H294Z M807 153H872L845 192H805Z',8,3);
    // Galloping horse, its back following the top of the rear wheel arch.
    c.save();
    c.translate(-23,-4);
    shape('M537 143L547 127L554 110L567 99L570 87L575 96L583 87L582 97Q604 81 625 96L615 97L640 100L626 104L650 108L638 112Q666 117 683 105Q703 94 730 105Q745 112 756 103Q768 90 786 96Q812 107 842 90Q836 104 820 108L837 106Q821 118 789 110Q770 102 758 119L734 122L748 137L733 144L707 125L693 124L709 148L699 169L681 180L676 172L695 156L678 132Q648 148 622 132L599 141L603 158L585 180L576 176L589 155L582 139L592 120L577 116L552 147L542 149Z');
    shape('M627 124L598 150L577 154L550 176L541 174L545 166L573 143L595 136L604 117Z');
    shape('M572 108L578 106L575 110Z',yellow);
    c.restore();
    c.fillStyle='#fff9e9';c.fillRect(348,99,81,75);
    c.fillStyle='#d92b22';c.fillRect(348,116,81,58);
    label('GT3',388,112,'900 13px Arial');
    label('44',388,166,'900 57px Arial','#fff');
    label('ALPEN',473,120,'italic 900 21px Arial');
    label('MOTORSPORT',473,136,'bold 10px Arial');
    label('C.T.C',473,164,'900 21px Arial');
    label('PERFORMANCE',413,211,'italic 900 14px Arial',yellow);
    label('ALPENPASS',901,186,'italic 900 14px Arial');
    c.restore();
  }
  drawSide(false);
  drawSide(true);
  const map=new T.CanvasTexture(atlas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  const material=new T.MeshStandardMaterial({roughness:.47,metalness:.19,envMap:environment,envMapIntensity:.53});
  material.onBeforeCompile=shader=>{
    shader.uniforms.flanks={value:map};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 localPoint;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nlocalPoint=position;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec3 localPoint;\nuniform sampler2D flanks;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 p=localPoint;
        float side=abs(p.x);
        vec3 black=vec3(.006,.007,.011);
        vec3 paint=vec3(.847,.565,0.);
        if(side>.71 && p.y<1.17){
          vec2 uv=vec2(.5+p.z/5.,(p.x>0.?0.:.5)+p.y/2.5);
          paint=texture2D(flanks,uv).rgb;
        }
        if(p.y<.14 || (p.z>1.82 && p.y>1.) || (p.z>2.14 && p.y<.45))paint=black;
        if(p.z < -2.22 && p.y < .62 && side < .36-.12*p.y)paint=black;
        if(p.z < -2.12 && p.y < .38 && side > .52)paint=black;
        if(p.z< -1.14 && p.y>.68 && side>.46 && side<.67 && fract((side+p.z*.52)*25.)<.44)paint=black;
        diffuseColor.rgb *= paint;
      `);
  };
  return material;
}
