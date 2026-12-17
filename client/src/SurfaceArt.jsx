import { useEffect, useRef } from 'react';

export default function SurfaceArt() {
  const host = useRef(null);

  useEffect(() => {
    const node = host.current;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let dispose;
    let cancelled = false;
    const observer = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting || motion.matches) return;
      observer.disconnect();
      try {
        const [THREE, { gsap }] = await Promise.all([import('three'), import('gsap')]);
        if (cancelled || motion.matches) return;
        const renderer = new THREE.WebGLRenderer({ alpha: true });
        renderer.setSize(360, 160, false);
        node.append(renderer.domElement);
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(36, 360 / 160, 0.1, 30);
        camera.position.set(0, 2.5, 8);
        camera.lookAt(0, 0, 0);
        const geometry = new THREE.PlaneGeometry(5, 3, 28, 20);
        const vertices = geometry.attributes.position;
        for (let i = 0; i < vertices.count; i++) {
          vertices.setZ(i, Math.sin(vertices.getX(i) * 1.6) * Math.cos(vertices.getY(i)) * 0.55);
        }
        const material = new THREE.MeshBasicMaterial({ color: 0xaefbec, wireframe: true });
        const surface = new THREE.Mesh(geometry, material);
        scene.add(surface);
        surface.rotation.set(-1.05, 0, -0.4);
        const render = () => renderer.render(scene, camera);
        render();
        const timeline = gsap.timeline({ onUpdate: render });
        timeline.to(surface.rotation, { z: 0.12, x: -0.83, duration: 1.3, ease: 'power3.out' });
        const banner = node.parentElement;
        function tilt(event) {
          if (event.pointerType !== 'mouse') return;
          timeline.kill();
          const rect = banner.getBoundingClientRect();
          const u = (event.clientX - rect.left) / rect.width;
          const v = (event.clientY - rect.top) / rect.height;
          gsap.to(surface.rotation, {
            z: 0.12 + (u - 0.5) * 0.7,
            x: -0.83 + (v - 0.5) * 0.4,
            duration: 0.45,
            overwrite: true,
            onUpdate: render,
          });
        }
        banner.addEventListener('pointermove', tilt, { passive: true });
        dispose = () => {
          banner.removeEventListener('pointermove', tilt);
          gsap.killTweensOf(surface.rotation);
          timeline.kill();
          geometry.dispose();
          material.dispose();
          renderer.dispose();
          renderer.domElement.remove();
        };
      } catch {
        // The static artwork remains visible when WebGL is unavailable.
      }
    });
    if (matchMedia('(min-width: 760px) and (pointer: fine)').matches) observer.observe(node);
    const stop = () => {
      if (motion.matches) dispose?.();
    };
    motion.addEventListener('change', stop);
    return () => {
      cancelled = true;
      observer.disconnect();
      motion.removeEventListener('change', stop);
      dispose?.();
    };
  }, []);

  return <div className="surface-art" ref={host} aria-hidden="true" />;
}
