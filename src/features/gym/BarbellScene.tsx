"use client";

// BarbellScene — interactive Three.js hero for the Gym dashboard.
// Built entirely from primitives (bar, collars, plates): no external
// models or assets. Drag to rotate; gentle idle motion; pauses when
// off-screen or the tab is hidden; reduced-motion renders a still frame;
// WebGL failure falls back to a CSS plate. Loaded lazily (next/dynamic,
// ssr:false) from GymDashboard so Three.js only ships on /gym routes.

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

export default function BarbellScene({ topSetKg }: { topSetKg: number | null }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 1.6, 9.5);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.AmbientLight(0xf2ecdd, 0.75));
    const key = new THREE.DirectionalLight(0xd6b26a, 2.2);
    key.position.set(4, 6, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xa6b596, 1.1);
    rim.position.set(-5, 2, -4);
    scene.add(rim);

    const iron = new THREE.MeshStandardMaterial({ color: 0x2b3a2d, roughness: 0.55, metalness: 0.35 });
    const ironDark = new THREE.MeshStandardMaterial({ color: 0x1a261c, roughness: 0.65, metalness: 0.3 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xd6b26a, roughness: 0.32, metalness: 0.85 });
    const steel = new THREE.MeshStandardMaterial({ color: 0xb9beb4, roughness: 0.28, metalness: 0.9 });
    const sage = new THREE.MeshStandardMaterial({ color: 0x64785d, roughness: 0.6, metalness: 0.25 });

    const group = new THREE.Group();
    scene.add(group);

    // Bar (along X) + knurl rings
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 7.6, 24), steel);
    bar.rotation.z = Math.PI / 2;
    group.add(bar);
    for (const x of [-1.7, 1.7]) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.5, 24), brass);
      ring.rotation.z = Math.PI / 2;
      ring.position.x = x;
      group.add(ring);
    }

    // Plate stacks: big iron, sage, brass — mirrored both sides.
    const plates: { r: number; w: number; mat: THREE.Material }[] = [
      { r: 1.35, w: 0.34, mat: iron },
      { r: 1.12, w: 0.28, mat: sage },
      { r: 0.88, w: 0.22, mat: ironDark },
      { r: 0.62, w: 0.16, mat: brass },
    ];
    for (const side of [-1, 1]) {
      let x = 2.05;
      for (const p of plates) {
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r, p.w, 48), p.mat);
        plate.rotation.z = Math.PI / 2;
        plate.position.x = side * (x + p.w / 2);
        group.add(plate);
        // hub ring detail
        const hub = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 12, 32), brass);
        hub.rotation.y = Math.PI / 2;
        hub.position.x = side * (x + p.w / 2);
        group.add(hub);
        x += p.w + 0.03;
      }
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.22, 24), brass);
      collar.rotation.z = Math.PI / 2;
      collar.position.x = side * (x + 0.12);
      group.add(collar);
    }

    // Soft ground disc (fake shadow / plinth)
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.8, 0.12, 48),
      new THREE.MeshStandardMaterial({ color: 0x16211a, roughness: 0.9, metalness: 0.05 })
    );
    plinth.position.y = -1.75;
    scene.add(plinth);

    group.rotation.x = 0.12;

    const resize = () => {
      const w = mount.clientWidth || 320;
      const h = mount.clientHeight || 300;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    // Drag to rotate (pointer events; vertical page scroll stays free
    // via touch-action: pan-y in gym.css).
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let velY = 0;
    const onDown = (e: PointerEvent) => {
      dragging = true; lastX = e.clientX; lastY = e.clientY; velY = 0;
      mount.setPointerCapture?.(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      group.rotation.y += dx * 0.012;
      group.rotation.x = THREE.MathUtils.clamp(group.rotation.x + dy * 0.006, -0.45, 0.6);
      velY = dx * 0.012;
      if (reduce) renderOnce();
    };
    const onUp = () => { dragging = false; };
    mount.addEventListener("pointerdown", onDown);
    mount.addEventListener("pointermove", onMove);
    mount.addEventListener("pointerup", onUp);
    mount.addEventListener("pointercancel", onUp);

    let raf = 0;
    let visible = true;
    const clock = new THREE.Clock();
    const renderOnce = () => renderer.render(scene, camera);
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden) return;
      const t = clock.getElapsedTime();
      if (!dragging) {
        group.rotation.y += 0.0035 + velY;
        velY *= 0.94;
        group.position.y = Math.sin(t * 1.1) * 0.06;
      }
      renderOnce();
    };
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    io.observe(mount);

    if (reduce) {
      group.rotation.y = -0.5;
      renderOnce();
    } else {
      loop();
    }

    return () => {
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
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  if (failed) {
    return (
      <div className="gym-scene" role="img" aria-label="Weight plate">
        <div className="gym-plate-fallback">
          <span>{topSetKg ? `${topSetKg} kg` : "Verve Gym"}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className="gym-scene"
      ref={mountRef}
      role="img"
      aria-label={
        topSetKg
          ? `Interactive 3D barbell. Your heaviest logged set is ${topSetKg} kilograms. Drag to rotate.`
          : "Interactive 3D barbell. Drag to rotate."
      }
    >
      <span className="gym-scene-hint">Drag to rotate</span>
    </div>
  );
}
