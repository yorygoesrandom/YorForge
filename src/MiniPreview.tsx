import {Component,lazy,Suspense,useEffect,useRef,useState,type ReactNode} from "react";
import {Box,ChevronDown,ChevronUp} from "lucide-react";
import {keys,type Build} from "./catalog";
import type {Settings} from "./three/Tower";
import "./miniPreview.css";

const Scene=lazy(()=>import("./three/MiniScene"));
class PreviewBoundary extends Component<{children:ReactNode}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed ? <span>3D preview unavailable</span> : this.props.children}
}

export function MiniPreview({pc,settings,mobile=false}:{pc:Build;settings:Settings;mobile?:boolean}){
  const [collapsed,collapse]=useState(false);
  const [visible,show]=useState(false);
  const container=useRef<HTMLDivElement>(null);
  const populated=keys.some(k=>pc[k]);
  useEffect(()=>{
    const observer=new IntersectionObserver(([entry])=>show(entry.isIntersecting));
    observer.observe(container.current!);
    return ()=>observer.disconnect();
  },[]);
  return <div ref={container} className="mini-preview" data-compact={mobile} data-collapsed={collapsed}>
    <button className="mini-title" type="button" aria-expanded={!collapsed}
      aria-label={(collapsed?"Show":"Hide")+" live 3D preview"} onClick={()=>collapse(!collapsed)}>
      <Box size={15}/>{mobile?"3D":"Live 3D preview"}
      {collapsed?<ChevronDown size={15}/>:<ChevronUp size={15}/>}
    </button>
    {!collapsed && (populated ? <div className="mini-view" role="img"
        aria-label={"3D preview of "+keys.flatMap(k=>pc[k]?[pc[k]!.name]:[]).join(", ")} title="Drag to rotate">
        <PreviewBoundary>
          <Suspense fallback={<span>Loading 3D…</span>}>
            <Scene pc={pc} settings={settings} visible={visible}/>
          </Suspense>
        </PreviewBoundary>
      </div> : !mobile && <span>Choose a part to see it here.</span>)}
    {!mobile && populated && !collapsed && <span>Drag to rotate · {pc.cases?"Open side view":"Layout estimated until you choose a case"}</span>}
  </div>;
}
