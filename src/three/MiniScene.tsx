import {Suspense,useEffect,useLayoutEffect,useRef} from "react";
import {Canvas,useThree} from "@react-three/fiber";
import {OrbitControls} from "@react-three/drei/core/OrbitControls.js";
import {Box3,Vector3,type Group} from "three";
import {catalog,type Build} from "../catalog";
import {initial} from "./Lab";
import {Studio} from "./Studio";
import Tower,{type Settings} from "./Tower";

function Model({pc,settings}:{pc:Build;settings:Settings}){
  const root=useRef<Group>(null!);
  const {camera,size,invalidate}=useThree();
  // Reference dimensions locate loose parts. Tower masks all unselected meshes.
  const build={
    cases:pc.cases??catalog.cases[0], motherboards:pc.motherboards??catalog.motherboards[0],
    cpus:pc.cpus??catalog.cpus[0],ram:pc.ram??catalog.ram[0],gpus:pc.gpus,
    storage:pc.storage??catalog.storage[0],psus:pc.psus??catalog.psus[0],
    coolers:pc.coolers??catalog.coolers[0],fans:pc.fans??catalog.fans[0]
  };
  useLayoutEffect(()=>{
    const group=root.current;
    group.position.set(0,0,0);
    const box=new Box3().setFromObject(group);
    if(box.isEmpty()) return;
    group.position.copy(box.getCenter(new Vector3())).negate();
    const {x,y,z}=box.getSize(new Vector3());
    const span=Math.max(y+0.19*z,Math.hypot(x,z)*size.height/size.width,0.25);
    camera.position.setLength(span*2.05);
    camera.lookAt(0,0,0);
    invalidate();
  },[pc,size,camera,invalidate]);
  return <group ref={root}>
    <Tower build={build as Required<Build>} preview={pc} lab={initial} focus={null} pick={()=>{}}
      settings={{...settings,lightMode:true,airflow:false,auto:false}}/>
  </group>;
}

function Animate(){
  const invalidate=useThree(s=>s.invalidate);
  useEffect(()=>{
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    const id=window.setInterval(()=>{if(!document.hidden && !reduced.matches) invalidate()},60);
    return ()=>clearInterval(id);
  },[invalidate]);
  return null;
}

export default function MiniScene({pc,settings,visible}:{pc:Build;settings:Settings;visible:boolean}){
  return <Canvas camera={{position:[4.6,2.4,9],fov:34,near:0.01}} dpr={[1,1.25]}
    frameloop="demand" gl={{antialias:true,alpha:true,powerPreference:"low-power"}}
    fallback={<span>3D unavailable on this device</span>}>
    <Studio lightMode/>
    <Suspense fallback={null}><Model pc={pc} settings={settings}/></Suspense>
    {visible && settings.on && (pc.cases||pc.fans||pc.coolers||pc.gpus||pc.ram) && <Animate/>}
    <OrbitControls enablePan={false} enableZoom={false} enableDamping={false}/>
  </Canvas>;
}
