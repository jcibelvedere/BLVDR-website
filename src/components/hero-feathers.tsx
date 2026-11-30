import { useEffect, useRef } from 'react';

type Particle = { homeX: number; homeY: number; x: number; y: number; vx: number; vy: number; color: string; phase: number; radius: number };

// Decorative feather eyes, independent of the official mascot artwork.
export function HeroFeathers() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !host || !ctx) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const tokens = getComputedStyle(host);
    const colors = ['--foreground', '--teal-dark', '--teal', '--leaf', '--gold', '--teal-light'].map(token => tokens.getPropertyValue(token).trim());
    // Cache colored halos once instead of blurring thousands of dots every frame.
    const glows = new Map(colors.map(color => {
      const sprite = document.createElement('canvas');
      sprite.width = 32;
      sprite.height = 32;
      const glow = sprite.getContext('2d');
      if (glow) {
        glow.fillStyle = color;
        glow.shadowColor = color;
        glow.shadowBlur = 7;
        glow.beginPath();
        glow.arc(16, 16, 2, 0, Math.PI * 2);
        glow.fill();
        glow.shadowBlur = 0;
        glow.beginPath();
        glow.arc(16, 16, 1.1, 0, Math.PI * 2);
        glow.fill();
      }
      return [color, sprite] as const;
    }));
    let particles: Particle[] = [];
    let paths: number[][] = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let visible = true;
    const pointer = { x: 0, y: 0, active: false };

    const add = (x: number, y: number, color: string, phase: number, radius = 1.1) => {
      particles.push({ homeX: x, homeY: y, x, y, vx: 0, vy: 0, color, phase, radius });
      return particles.length - 1;
    };
    const build = () => {
      width = host.clientWidth;
      height = host.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      particles = [];
      paths = [];
      const scale = width < 640 ? 48 : 65;
      const spacing = scale * 3.2;
      for (let row = 0; row < height / (scale * 2.8) + 1; row++) {
        for (let col = -1; col < width / spacing + 1; col++) {
          const cx = col * spacing + (row % 2 ? spacing / 2 : 0) + 45;
          const cy = row * scale * 2.8 + 30;
          const phase = row * 1.7 + col * 2.3;
          colors.forEach((color, ring) => {
            const radius = (ring + 1) * scale * 0.12;
            const count = 12 + ring * 8;
            const path: number[] = [];
            for (let i = 0; i < count; i++) {
              const angle = i / count * Math.PI * 2;
              path.push(add(cx + Math.cos(angle) * radius * 0.8, cy + Math.sin(angle) * radius * 1.12, color, phase));
            }
            path.push(path[0] ?? 0);
            paths.push(path);
          });
          for (let barb = 0; barb < 24; barb++) {
            const angle = barb / 24 * Math.PI * 2;
            const path: number[] = [];
            for (let step = 0; step < 6; step++) {
              const distance = scale * (0.8 + step * 0.07);
              path.push(add(cx + Math.cos(angle) * distance, cy + Math.sin(angle) * distance + step * step * 0.5, colors[step < 3 ? 3 : 4] ?? '', phase, 0.8));
            }
            paths.push(path);
          }
          const quill: number[] = [];
          for (let step = 0; step < 12; step++) quill.push(add(cx, cy + scale * (0.8 + step * 0.065), colors[4] ?? '', phase, 0.9));
          paths.push(quill);
        }
      }
    };
    const draw = (time: number) => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        if (!motion.matches) {
          const wobble = Math.sin(time / 1800 + p.phase) * 3;
          p.vx += (p.homeX + wobble - p.x) * 0.025;
          p.vy += (p.homeY + Math.cos(time / 2200 + p.phase) * 4 - p.y) * 0.025;
          if (pointer.active) {
            const dx = p.x - pointer.x;
            const dy = p.y - pointer.y;
            const distance = Math.hypot(dx, dy) || 1;
            if (distance < 100) {
              const force = (1 - distance / 100) * 1.8;
              p.vx += dx / distance * force;
              p.vy += dy / distance * force;
            }
          }
          p.vx *= 0.86;
          p.vy *= 0.86;
          p.x += p.vx;
          p.y += p.vy;
        }
      }
      ctx.lineWidth = 0.85;
      ctx.globalAlpha = 0.55;
      for (const path of paths) {
        const first = particles[path[0] ?? -1];
        if (!first) continue;
        ctx.strokeStyle = first.color;
        ctx.beginPath();
        ctx.moveTo(first.x, first.y);
        for (const index of path) {
          const p = particles[index];
          if (p) ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }
      for (const p of particles) {
        ctx.globalAlpha = motion.matches ? 0.9 : 0.78 + Math.sin(time / 1000 + p.phase) * 0.18;
        const sprite = glows.get(p.color);
        const size = p.radius * 20;
        if (sprite) ctx.drawImage(sprite, p.x - size / 2, p.y - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
      if (!motion.matches && visible) frame = requestAnimationFrame(draw);
    };
    const restart = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(draw); };
    const move = (event: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      pointer.active = event.pointerType !== 'touch';
    };
    const leave = () => { pointer.active = false; };
    const scatter = (event: PointerEvent) => {
      if (motion.matches) return;
      move(event);
      for (const p of particles) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const distance = Math.hypot(dx, dy) || 1;
        if (distance < 180) {
          p.vx += dx / distance * (1 - distance / 180) * 12;
          p.vy += dy / distance * (1 - distance / 180) * 12;
        }
      }
    };
    const resize = new ResizeObserver(() => { build(); restart(); });
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false;
      if (visible) restart(); else cancelAnimationFrame(frame);
    });
    resize.observe(host);
    intersection.observe(host);
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerleave', leave);
    host.addEventListener('pointerdown', scatter);
    motion.addEventListener('change', restart);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      intersection.disconnect();
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerleave', leave);
      host.removeEventListener('pointerdown', scatter);
      motion.removeEventListener('change', restart);
    };
  }, []);
  return <canvas ref={ref} className="hero-feather-particles" aria-hidden="true" />;
}