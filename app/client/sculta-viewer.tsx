import {useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';

export function ScultaViewer({assetId,src}:{assetId:string;src?:string}){
  const host=useRef<HTMLDivElement>(null),[error,setError]=useState('');
  useEffect(()=>{
    const el=host.current;if(!el)return;
    let renderer:THREE.WebGLRenderer;
    try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});}catch{setError('3D preview is unavailable on this device. Use the reference views.');return;}
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));el.appendChild(renderer.domElement);
    const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(40,1,0.001,1000);
    scene.add(new THREE.HemisphereLight(0xffffff,0x666677,2.2));
    const light=new THREE.DirectionalLight(0xffffff,2.4);light.position.set(3,5,4);scene.add(light);
    const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=false;
    let live=true,model:THREE.Object3D|undefined;
    const dispose=(obj:THREE.Object3D)=>obj.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});
    const render=()=>renderer.render(scene,camera);
    const resize=()=>{const w=el.clientWidth||320,h=el.clientHeight||300;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();render();};
    controls.addEventListener('change',render);const observer=new ResizeObserver(resize);observer.observe(el);resize();
    new GLTFLoader().load(src??'/api/assets/'+assetId,gltf=>{
      if(!live){dispose(gltf.scene);return;}
      model=gltf.scene;scene.add(model);
      const bounds=new THREE.Box3().setFromObject(model),center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3()).length()||1;
      camera.near=Math.max(size/1000,0.00001);camera.far=size*100;
      camera.position.copy(center).add(new THREE.Vector3(1,.8,1.3).normalize().multiplyScalar(size*1.6));
      controls.target.copy(center);camera.updateProjectionMatrix();controls.update();render();
    },undefined,()=>{if(live)setError('The model could not be loaded.');});
    return()=>{live=false;observer.disconnect();controls.dispose();if(model)dispose(model);renderer.dispose();renderer.domElement.remove();};
  },[assetId,src]);
  return <><div className="sculta-viewer" ref={host} aria-label="Interactive 3D model"/><small>Drag to rotate and scroll or pinch to zoom.</small>{error&&<p role="alert">{error}</p>}</>;
}
