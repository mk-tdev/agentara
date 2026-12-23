// Trees between the camera and you open up. xyz is where you are, seen from the
// camera, and w is how far this is switched on.
import { Vector4 } from "three";
export const gap = { value: new Vector4(0, 0, -1, 0) };
// Give a leafy material a hole that follows you. Shadows stay whole.
export function parting(s) {
  s.uniforms.gap = gap;
  s.fragmentShader = s.fragmentShader
    .replace("#include <common>", "#include <common>\nuniform vec4 gap;")
    .replace(
      "#include <clipping_planes_fragment>",
      `#include <clipping_planes_fragment>
if(gap.w>.01){vec3 vp=-vViewPosition;float l=max(length(gap.xyz),.01);vec3 ax=gap.xyz/l;
 float along=dot(vp,ax),off=length(vp-ax*along),wide=mix(.6,1.5,clamp(along/l,0.,1.));
 float see=(1.-smoothstep(wide*.55,wide,off))*step(along,l+.25)*step(0.,along);
 // Anything right up against the lens goes too.
 see=max(see,1.-smoothstep(.9,2.1,length(vp)));
 float dots=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
 if(dots<see*gap.w*.97)discard;}`,
    );
}
