"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";

/* A loss surface: the ball follows the slope downhill, the way a model learns. */
const W = 15, D = 8;
const hill = (x: number, z: number, cx: number, cz: number, w: number) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (w * w));
const height = (x: number, z: number) =>
  0.012 * x * x + 0.03 * z * z
  - 1.5 * hill(x, z, 2.1, 0.9, 1.7) - 0.9 * hill(x, z, -3.4, 0.7, 1.5) - 0.6 * hill(x, z, 5.6, -1, 1.3)
  + 1.15 * hill(x, z, -0.7, -1.4, 1.5) + 0.8 * hill(x, z, 4.2, -2.2, 1.3) + 0.9 * hill(x, z, -5.8, -1.6, 1.6) + 0.35 * hill(x, z, -1, 2.2, 1.2);

const vertex = `varying float h; varying vec3 n; varying vec2 p;
void main(){ h=position.z; n=normalize(normalMatrix*normal); p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const fragment = `uniform vec3 accent; varying float h; varying vec3 n; varying vec2 p;
void main(){
  float t=smoothstep(-1.5,1.3,h);
  vec3 low=mix(accent,vec3(1.),.02), high=mix(accent,vec3(1.),.93);
  vec3 c=mix(low,high,pow(t,.95));
  float light=.9+.16*max(dot(normalize(n),normalize(vec3(-.4,.9,.5))),0.);
  float v=h*7.; float line=1.-smoothstep(0.,1.4,abs(fract(v-.5)-.5)/fwidth(v));
  c=mix(c*light,mix(accent,vec3(1.),t<.45?.75:.1),line*.55);
  float edge=smoothstep(7.5,5.6,abs(p.x))*smoothstep(4.,3.,abs(p.y));
  gl_FragColor=vec4(c,edge);
  #include <colorspace_fragment>
}`;

const STARTS: [number, number][] = [[-0.5, -1.1], [4.1, -1.8], [-5.5, -1.1], [-1.4, 2.4]];

function Scene({ accent, highlight, still }: { accent: string; highlight: string; still: boolean }) {
  const ball = useRef<THREE.Mesh>(null);
  const group = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const width = useThree((s) => s.size.width);
  const run = useRef({ x: STARTS[0][0], z: STARTS[0][1], vx: 0, vz: 0, rest: 0, next: 1, trail: 0 });

  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(W, D, 200, 110);
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) a.setZ(i, height(a.getX(i), -a.getY(i)));
    g.computeVertexNormals();
    return g;
  }, []);
  const uniforms = useMemo(() => ({ accent: { value: new THREE.Color(accent) } }), [accent]);
  const N = 260;
  const trail = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.setDrawRange(0, 0);
    return new THREE.Line(g, new THREE.LineBasicMaterial({ color: highlight }));
  }, [highlight]);
  useEffect(() => () => { geometry.dispose(); trail.geometry.dispose(); trail.material.dispose(); }, [geometry, trail]);

  const drop = (x: number, z: number) => {
    Object.assign(run.current, { x, z, vx: 0, vz: 0, rest: 0, trail: 0 });
    trail.geometry.setDrawRange(0, 0);
    invalidate();
  };
  const step = (dt: number) => {
    const r = run.current, e = 0.01;
    const gx = (height(r.x + e, r.z) - height(r.x - e, r.z)) / (2 * e);
    const gz = (height(r.x, r.z + e) - height(r.x, r.z - e)) / (2 * e);
    const drag = Math.exp(-1.5 * dt);
    r.vx = (r.vx - gx * 2.4 * dt) * drag;
    r.vz = (r.vz - gz * 2.4 * dt) * drag;
    r.x = THREE.MathUtils.clamp(r.x + r.vx * dt, -6.2, 6.2);
    r.z = THREE.MathUtils.clamp(r.z + r.vz * dt, -3.2, 3.2);
    if (Math.hypot(r.vx, r.vz) < 0.03 && Math.hypot(gx, gz) < 0.08) r.rest += dt;
    else if (r.trail < N) {
      (trail.geometry.attributes.position as THREE.BufferAttribute).setXYZ(r.trail++, r.x, height(r.x, r.z) + 0.04, r.z);
      trail.geometry.attributes.position.needsUpdate = true;
      trail.geometry.setDrawRange(0, r.trail);
    }
  };
  useFrame(({ pointer }, delta) => {
    const r = run.current;
    if (still) { for (let i = 0; i < 1200 && r.rest === 0; i++) step(1 / 60); }
    else {
      const dt = Math.min(delta, 0.033);
      step(dt);
      if (r.rest > 3.5) { const s = STARTS[r.next]; r.next = (r.next + 1) % STARTS.length; drop(...s); }
      if (group.current) group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, pointer.x * 0.14, 3, dt);
    }
    ball.current?.position.set(r.x, height(r.x, r.z) + 0.15, r.z);
  });
  return (
    <group ref={group} scale={width < 700 ? 0.72 : 1}>
      <mesh geometry={geometry} rotation-x={-Math.PI / 2}
        onClick={(e: ThreeEvent<MouseEvent>) => { const p = e.eventObject.worldToLocal(e.point.clone()); drop(THREE.MathUtils.clamp(p.x, -6, 6), THREE.MathUtils.clamp(-p.y, -3, 3)); }}>
        <shaderMaterial args={[{ uniforms, vertexShader: vertex, fragmentShader: fragment, transparent: true }]} />
      </mesh>
      <primitive object={trail} />
      <mesh ref={ball}>
        <sphereGeometry args={[0.16, 32, 32]} />
        <meshStandardMaterial color={highlight} roughness={0.35} />
      </mesh>
    </group>
  );
}

export default function Landscape({ accent, highlight, calm }: { accent: string; highlight: string; calm: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(true);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const q = matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(q.matches);
    on(); q.addEventListener("change", on);
    const o = new IntersectionObserver(([e]) => setSeen(e.isIntersecting));
    if (box.current) o.observe(box.current);
    return () => { o.disconnect(); q.removeEventListener("change", on); };
  }, []);
  const still = calm || reduced;
  return (
    <div ref={box} className="landscape-canvas" aria-hidden="true">
      <Canvas dpr={[1, 1.75]} camera={{ position: [0, 4.1, 6.4], fov: 38 }} frameloop={still ? "demand" : seen ? "always" : "never"}
        onCreated={({ camera }) => camera.lookAt(0, -0.35, 0)} gl={{ antialias: true, alpha: true }}>
        <ambientLight intensity={1.6} />
        <directionalLight position={[-4, 8, 5]} intensity={2.2} />
        <Scene accent={accent} highlight={highlight} still={still} />
      </Canvas>
    </div>
  );
}
