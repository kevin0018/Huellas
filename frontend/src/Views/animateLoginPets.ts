import type { PetPose } from './LoginPets';
import { paintScene, readPalette } from './drawLoginPets';
import { createRally, smooth } from './petRally';

const poses: PetPose[] = ['idle', 'attentive', 'hiding', 'watching'];
const pets = [
  { x: 267, y: 104, lag: 0.04, peekLag: 0.17, phase: 0.5, tracking: 2, wagSpeed: 0 },
  { x: 120, y: 198, lag: 0, peekLag: 0, phase: 0, tracking: 1, wagSpeed: 10 },
  { x: 426, y: 158, lag: 0.1, peekLag: 0.32, phase: 1, tracking: 1, wagSpeed: 3.3 },
];

export function animateLoginPets(canvas: HTMLCanvasElement, pose: () => PetPose) {
  const context = typeof CanvasRenderingContext2D !== 'undefined' && canvas.getContext('2d');
  if (!context) return;
  const ctx = context;
  const palette = readPalette(canvas);
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const wide = window.matchMedia('(min-width: 56rem)');
  const rally = createRally();
  let target = pose();
  let weights = pets.map(() => poses.map(state => Number(state === target)));
  let start = weights;
  let age = 0;
  let clock = 0;
  let previous = 0;
  let frame = 0;

  function draw(now = performance.now()) {
    cancelAnimationFrame(frame);
    const dt = previous ? Math.max(0, Math.min((now - previous) / 1000, 0.05)) : 0;
    previous = now;
    const still = motion.matches;
    if (target !== pose()) {
      target = pose();
      start = weights;
      age = 0;
    }
    age += dt;
    clock += dt;
    weights = pets.map(({ lag, peekLag }, index) => {
      const peek = target === 'watching';
      const blend = still ? 1 : smooth((age - (peek ? peekLag : lag)) / (peek ? 0.46 : 0.32));
      return poses.map((state, row) => start[index][row] * (1 - blend) + Number(state === target) * blend);
    });

    // Resuming motion must not replay a previous expression (e.g. open eyes).
    if (still) start = weights;
    // Let both players turn back to the ball before the next serve.
    const ready = target === 'idle' && weights.every(([play]) => play >= 0.75);
    const match = still ? rally.park() : rally.advance(dt, ready);
    // Desktop mirrors the canvas. On phones the fields are below and to the left.
    const faces = pets.map(({ x, y, phase, tracking, wagSpeed }, index) => {
      const [play, listen, hide, peek] = weights[index];
      const angle = Math.atan2(match.ball.y - y, match.ball.x - x);
      const blinkTime = (clock + phase * 1.9) % (3.3 + phase);
      const blink = !still && blinkTime < 0.17 && clock > 0.2 ? Math.sin(blinkTime / 0.17 * Math.PI) : 0;
      return {
        play, listen, hide, peek,
        gaze: {
          x: Math.cos(angle) * 4.3 * tracking * play - (wide.matches ? 4 : 2) * (listen + peek) + 3 * hide,
          y: Math.sin(angle) * 4.5 * play + (wide.matches ? 0 : 4) * (listen + peek),
        },
        blink: Math.max(blink, Math.min(1, hide * 2.4)),
        breath: still ? 0 : Math.sin(clock * 2.8 + phase * 3) * 1.7,
        wag: still ? 0 : Math.sin(clock * wagSpeed) * (play + 0.25 * listen),
      };
    });
    paintScene(ctx, palette, match, faces);
    if (!still && !document.hidden) frame = requestAnimationFrame(draw);
  }

  const refresh = () => { previous = 0; draw(); };
  motion.addEventListener('change', refresh);
  wide.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
  draw();
  return { draw, stop() {
    cancelAnimationFrame(frame);
    motion.removeEventListener('change', refresh);
    wide.removeEventListener('change', refresh);
    document.removeEventListener('visibilitychange', refresh);
  } };
}
