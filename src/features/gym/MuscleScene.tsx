"use client";

// MuscleScene — real 3D anatomical muscle model for the Gym dashboard.
// Model: human-muscle-rig v1.1.1 (CC BY 4.0, adapted from BodyParts3D —
// see NOTICE.md), meshopt GLB lazy-loaded only on /gym. One skinned
// mesh; each structure owns a palette UV cell, so a custom shader
// injection colours layers (muscle/bone/tendon/shell) and adds ember
// emissive glow per training group from real logged weekly sets.
// Drag to rotate, Front/Back buttons animate the turn, calm idle sway,
// pauses off-screen/hidden, reduced-motion still frame, honest
// loading/failure states.

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { CELL_CODES, MUSCLE_GROUPS, type MuscleGroup } from "./muscles";

export interface MuscleSceneProps {
  /** Glow 0..1 per group from this week's logged sets. */
  glow: Record<MuscleGroup, number>;
  /** Group to pulse (set when a quick log lands), with a nonce. */
  pulse: { group: MuscleGroup; nonce: number } | null;
  /** G5 settings: which side the model opens on. */
  defaultView?: "front" | "back";
}

export default function MuscleScene({ glow, pulse, defaultView = "front" }: MuscleSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [view, setView] = useState<"front" | "back">(defaultView);
  const glowRef = useRef(glow);
  glowRef.current = glow;
  const pulseRef = useRef<{ group: MuscleGroup; start: number } | null>(null);
  const targetRotRef = useRef<number | null>(null);
  const renderOnceRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (pulse) pulseRef.current = { group: pulse.group, start: performance.now() };
  }, [pulse]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setStatus("failed");
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.28;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
    camera.position.set(0, 0.05, 3.4);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.AmbientLight(0x8fa3b8, 0.5));
    // Forge lighting: hard overhead spotlight, hot orange rim from
    // behind-left, cold steel fill — the figure stands in a dark gym.
    const spot = new THREE.SpotLight(0xfff1d6, 260, 30, 0.5, 0.55, 1.6);
    spot.position.set(0.6, 5.2, 2.6);
    scene.add(spot);
    const key = new THREE.DirectionalLight(0xffe3b3, 2.2);
    key.position.set(2.5, 3, 3);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xff7a26, 3.4);
    rim.position.set(-3, 1.8, -2.5);
    scene.add(rim);
    const rim2 = new THREE.DirectionalLight(0xffa04c, 1.6);
    rim2.position.set(3, 0.6, -3);
    scene.add(rim2);
    const emberFloor = new THREE.PointLight(0xff6a1a, 6, 6, 1.8);
    emberFloor.position.set(0, -1.5, 1.2);
    scene.add(emberFloor);
    const fill = new THREE.DirectionalLight(0x7d93ad, 0.65);
    fill.position.set(-2, -1, 2.5);
    scene.add(fill);

    // Per-cell data texture: R = ember glow, G = layer/group code ×25.
    const cellData = new Uint8Array(512 * 4);
    for (let i = 0; i < 512; i++) cellData[i * 4 + 1] = CELL_CODES[i] * 25;
    const cellTex = new THREE.DataTexture(cellData, 512, 1, THREE.RGBAFormat);
    cellTex.minFilter = THREE.NearestFilter;
    cellTex.magFilter = THREE.NearestFilter;
    cellTex.needsUpdate = true;

    const group = new THREE.Group();
    if (defaultView === "back") group.rotation.y = Math.PI;
    scene.add(group);
    let disposed = false;

    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load(
      "/models/human-muscle-rig.meshopt.glb",
      (gltf) => {
        if (disposed) return;
        const model = gltf.scene;
        model.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const src = obj.material as THREE.MeshStandardMaterial;
          const mat = new THREE.MeshStandardMaterial({
            map: src.map ?? undefined, // keeps vUv; diffuse overridden below
            metalness: 0.72,
            roughness: 0.3,
            side: THREE.DoubleSide,
          });
          mat.onBeforeCompile = (shader) => {
            shader.uniforms.uCellData = { value: cellTex };
            shader.fragmentShader = shader.fragmentShader
              .replace(
                "#include <common>",
                "#include <common>\nuniform sampler2D uCellData;\nfloat gCellGlow = 0.0;"
              )
              .replace(
                "#include <map_fragment>",
                `#include <map_fragment>
                {
                  float cell = floor(vMapUv.x * 512.0);
                  vec4 cd = texture2D(uCellData, vec2((cell + 0.5) / 512.0, 0.5));
                  float code = floor(cd.g * 255.0 / 25.0 + 0.5);
                  gCellGlow = cd.r;
                  float shade = dot(diffuseColor.rgb, vec3(0.333));
                  vec3 base = vec3(0.115, 0.13, 0.155);           // muscle: charcoal steel
                  if (code > 7.5 && code < 8.5) base = vec3(0.50, 0.47, 0.40);  // bone
                  else if (code > 8.5 && code < 9.5) base = vec3(0.42, 0.39, 0.31); // tendon
                  else if (code > 9.5) base = vec3(0.16, 0.18, 0.21);          // shell
                  diffuseColor.rgb = base * (0.72 + 0.55 * shade);
                }`
              )
              .replace(
                "#include <emissivemap_fragment>",
                `#include <emissivemap_fragment>
                 totalEmissiveRadiance += vec3(1.0, 0.38, 0.07) * gCellGlow * 2.3;`
              );
          };
          obj.material = mat;
        });
        // Centre + frame the figure.
        const box = new THREE.Box3().setFromObject(model);
        const centre = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        model.position.sub(centre);
        const scale = 1.9 / Math.max(size.y, 0.001);
        model.scale.setScalar(scale);
        group.add(model);
        setStatus("ready");
        renderOnce();
      },
      undefined,
      () => { if (!disposed) setStatus("failed"); }
    );

    const resize = () => {
      const w = mount.clientWidth || 320;
      const h = mount.clientHeight || 380;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    let dragging = false;
    let lastX = 0;
    let velY = 0;
    const onDown = (e: PointerEvent) => {
      dragging = true; lastX = e.clientX; velY = 0;
      targetRotRef.current = null;
      mount.setPointerCapture?.(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      group.rotation.y += dx * 0.014;
      velY = dx * 0.014;
      if (reduce) renderOnce();
    };
    const onUp = () => { dragging = false; };
    mount.addEventListener("pointerdown", onDown);
    mount.addEventListener("pointermove", onMove);
    mount.addEventListener("pointerup", onUp);
    mount.addEventListener("pointercancel", onUp);

    const currentGlow = Object.fromEntries(MUSCLE_GROUPS.map((g) => [g, 0])) as Record<MuscleGroup, number>;
    const writeGlow = (now: number) => {
      const pulseNow = pulseRef.current;
      const pulseAge = pulseNow ? (now - pulseNow.start) / 1000 : 99;
      let dirty = false;
      MUSCLE_GROUPS.forEach((g, gi) => {
        let target = glowRef.current[g] ?? 0;
        if (pulseNow && pulseNow.group === g && pulseAge < 2.0)
          target = Math.min(1, target + Math.sin((pulseAge / 2.0) * Math.PI) * 1.0);
        const next = currentGlow[g] + (target - currentGlow[g]) * 0.12;
        if (Math.abs(next - currentGlow[g]) > 0.002) dirty = true;
        currentGlow[g] = next;
        const byte = Math.round(THREE.MathUtils.clamp(next, 0, 1) * 255);
        for (let i = 0; i < 512; i++)
          if (CELL_CODES[i] === gi + 1) cellData[i * 4] = byte;
      });
      if (dirty) cellTex.needsUpdate = true;
    };

    let raf = 0;
    let visible = true;
    const clock = new THREE.Clock();
    const renderOnce = () => {
      writeGlow(performance.now());
      renderer.render(scene, camera);
    };
    renderOnceRef.current = renderOnce;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden) return;
      const t = clock.getElapsedTime();
      if (!dragging) {
        if (targetRotRef.current !== null) {
          const target = targetRotRef.current;
          const diff = Math.atan2(Math.sin(target - group.rotation.y), Math.cos(target - group.rotation.y));
          group.rotation.y += diff * 0.08;
          if (Math.abs(diff) < 0.005) targetRotRef.current = null;
        } else {
          group.rotation.y += velY;
          velY *= 0.94;
          group.rotation.y += Math.sin(t * 0.35) * 0.0006; // calm idle sway
        }
      }
      renderOnce();
    };
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    io.observe(mount);
    if (!reduce) loop();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      mount.removeEventListener("pointerdown", onDown);
      mount.removeEventListener("pointermove", onMove);
      mount.removeEventListener("pointerup", onUp);
      mount.removeEventListener("pointercancel", onUp);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          (obj.material as THREE.Material).dispose();
        }
      });
      cellTex.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  const goView = (v: "front" | "back") => {
    setView(v);
    targetRotRef.current = v === "front" ? 0 : Math.PI;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // Still-frame: jump via a few render ticks is handled by loop absence;
      // set target and render once after rotation snap in next frame.
      requestAnimationFrame(() => renderOnceRef.current?.());
    }
  };

  if (status === "failed") {
    return (
      <div className="gym-scene gym-scene-tall" role="img" aria-label="Muscle map unavailable">
        <div className="gym-plate-fallback"><span>Muscle map unavailable on this device</span></div>
      </div>
    );
  }

  return (
    <div className="gym-scene-wrap">
      <div
        className="gym-scene gym-scene-tall"
        ref={mountRef}
        role="img"
        aria-label="Interactive 3D anatomical muscle model. Trained muscle groups glow ember. Drag to rotate."
      >
        {status === "loading" && <span className="gym-scene-loading">Loading anatomy…</span>}
        <span className="gym-scene-hint">Drag to rotate</span>
      </div>
      <div className="gym-view-toggle" role="group" aria-label="Model view">
        <button type="button" className={view === "front" ? "sel" : ""} onClick={() => goView("front")}>Front</button>
        <button type="button" className={view === "back" ? "sel" : ""} onClick={() => goView("back")}>Back</button>
      </div>
    </div>
  );
}
