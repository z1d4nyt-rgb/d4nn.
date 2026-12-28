import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../lib/scroll';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  a: number;
}

/**
 * Monochrome particle constellation for the hero.
 * - particles drift slowly and connect with hairline links
 * - the pointer gently repels nearby particles
 * - pauses off-screen / on hidden tabs, static for reduced-motion users
 */
export function HeroCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const hero = canvas.parentElement;
    const reduce = prefersReducedMotion();

    let width = 1;
    let height = 1;
    let particles: Particle[] = [];
    let raf = 0;
    let running = false;
    let visible = true;
    const mouse = { x: -9999, y: -9999, active: false };

    function resize() {
      const rect = canvas!.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = Math.round(width * dpr);
      canvas!.height = Math.round(height * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = Math.round(Math.min(96, Math.max(34, (width * height) / 19000)));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.24,
        vy: (Math.random() - 0.5) * 0.24,
        r: Math.random() * 1.25 + 0.45,
        a: Math.random() * 0.48 + 0.14,
      }));

      if (reduce) draw(false);
    }

    function draw(animate: boolean) {
      ctx!.clearRect(0, 0, width, height);
      const linkDist = Math.min(155, Math.max(92, width * 0.105));
      const linkDistSq = linkDist * linkDist;
      const mouseRadius = 170;
      const mouseRadiusSq = mouseRadius * mouseRadius;

      for (const p of particles) {
        if (!animate) continue;
        p.x += p.vx;
        p.y += p.vy;

        if (mouse.active) {
          const dx = p.x - mouse.x;
          const dy = p.y - mouse.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > 0.5 && distSq < mouseRadiusSq) {
            const dist = Math.sqrt(distSq);
            const force = ((mouseRadius - dist) / mouseRadius) * 0.62;
            p.x += (dx / dist) * force;
            p.y += (dy / dist) * force;
          }
        }

        if (p.x < -24) p.x = width + 24;
        if (p.x > width + 24) p.x = -24;
        if (p.y < -24) p.y = height + 24;
        if (p.y > height + 24) p.y = -24;
      }

      ctx!.lineWidth = 0.7;
      for (let i = 0; i < particles.length; i += 1) {
        const a = particles[i];

        for (let j = i + 1; j < particles.length; j += 1) {
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < linkDistSq) {
            const alpha = (1 - Math.sqrt(distSq) / linkDist) * 0.2;
            ctx!.strokeStyle = `rgba(244,244,241,${alpha.toFixed(3)})`;
            ctx!.beginPath();
            ctx!.moveTo(a.x, a.y);
            ctx!.lineTo(b.x, b.y);
            ctx!.stroke();
          }
        }

        if (mouse.active) {
          const dx = a.x - mouse.x;
          const dy = a.y - mouse.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < mouseRadiusSq * 1.2) {
            const alpha = (1 - Math.sqrt(distSq) / Math.sqrt(mouseRadiusSq * 1.2)) * 0.3;
            ctx!.strokeStyle = `rgba(244,244,241,${alpha.toFixed(3)})`;
            ctx!.beginPath();
            ctx!.moveTo(a.x, a.y);
            ctx!.lineTo(mouse.x, mouse.y);
            ctx!.stroke();
          }
        }
      }

      for (const p of particles) {
        ctx!.fillStyle = `rgba(244,244,241,${p.a.toFixed(3)})`;
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx!.fill();
      }
    }

    function loop() {
      if (!visible) {
        running = false;
        return;
      }
      draw(true);
      raf = requestAnimationFrame(loop);
    }

    function start() {
      if (reduce || running) return;
      running = true;
      raf = requestAnimationFrame(loop);
    }

    function stop() {
      running = false;
      cancelAnimationFrame(raf);
    }

    const onMove = (event: PointerEvent) => {
      const rect = canvas!.getBoundingClientRect();
      mouse.x = event.clientX - rect.left;
      mouse.y = event.clientY - rect.top;
      mouse.active = true;
    };
    const onLeave = () => {
      mouse.active = false;
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else if (visible) start();
    };
    const onResize = () => {
      resize();
      start();
    };

    resize();
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        ([entry]) => {
          visible = entry.isIntersecting;
          if (visible) start();
          else stop();
        },
        { threshold: 0.02 },
      );
      observer.observe(canvas);
    } else {
      visible = true;
    }

    if (!reduce) {
      hero?.addEventListener('pointermove', onMove);
      hero?.addEventListener('pointerleave', onLeave);
      start();
    }

    return () => {
      stop();
      observer?.disconnect();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      hero?.removeEventListener('pointermove', onMove);
      hero?.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return <canvas ref={canvasRef} className="hero__canvas" aria-hidden="true" />;
}
