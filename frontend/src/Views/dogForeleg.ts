import { dogToe, type Rally } from './petRally';

// In a play bow the shoulder travels with the chest. The paw rolls forward
// under the wrist, but the upper arm and forearm keep their lengths.
export function dogForeleg(toe: Rally['dog'], bow: number) {
  const shift = (toe.x - dogToe) * 0.56;
  const shoulder = { x: 132 + shift, y: 236 + bow * 7 };
  const wrist = { x: toe.x - 12, y: toe.y - 6 };
  const upper = 23;
  const lower = 30;
  const dx = wrist.x - shoulder.x;
  const dy = wrist.y - shoulder.y;
  const span = Math.hypot(dx, dy);

  // The elbow is the rearward intersection of the two joint circles.
  const along = (span * span + upper * upper - lower * lower) / (2 * span);
  const back = Math.sqrt(Math.max(0, upper * upper - along * along));
  const elbow = {
    x: shoulder.x + (along * dx - back * dy) / span,
    y: shoulder.y + (along * dy + back * dx) / span,
  };
  return { shoulder, elbow, wrist, toe };
}
