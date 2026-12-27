import { dogForeleg } from './dogForeleg';
import { ground, liftHeight, radius, type Rally } from './petRally';

type Drawing = CanvasRenderingContext2D;
type Point = Rally['ball'];
export type Expression = {
  gaze: Point;
  blink: number;
  breath: number;
  wag: number;
  play: number;
  listen: number;
  hide: number;
  peek: number;
};

export function readPalette(canvas: HTMLCanvasElement) {
  const styles = getComputedStyle(canvas);
  const names = [
    'ink', 'paper', 'cream', 'sock', 'rose', 'violet', 'mask', 'lilac', 'shade',
    'cover', 'binding', 'gold', 'russet', 'chestnut', 'cocoa', 'honey',
    'ginger', 'whisker', 'shadow', 'ball', 'seam',
  ] as const;
  return Object.fromEntries(names.map(name => [name, styles.getPropertyValue(`--pet-${name}`).trim()])) as
    Record<typeof names[number], string>;
}

type Palette = ReturnType<typeof readPalette>;
const sides = [-1, 1];
// The desktop panel mirrors the entire scene, including the direction of the gaze.
const towardForm = -1;

// Static outlines are shared by every frame. Articulated parts use their own local axes.
const paths = new Map<string, Path2D>();
function path(d: string) {
  let shape = paths.get(d);
  if (!shape) {
    shape = new Path2D(d);
    paths.set(d, shape);
  }
  return shape;
}

function fill(ctx: Drawing, color: string, d: string) {
  ctx.fillStyle = color;
  ctx.fill(path(d));
}

function line(ctx: Drawing, color: string, width: number, d: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(path(d));
}

function oval(ctx: Drawing, color: string, x: number, y: number, rx: number, ry = rx) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
}

function limb(ctx: Drawing, color: string, width: number, start: Point, joint: Point, end: Point) {
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.quadraticCurveTo(joint.x, joint.y, end.x, end.y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function eye(ctx: Drawing, p: Palette, face: Expression, x: number, y: number, wink = 0) {
  ctx.save();
  ctx.translate(x, y);
  const open = 1 - Math.max(face.blink, wink);
  if (open < 0.18) {
    line(ctx, p.ink, 3.8, 'M-8 0 Q0 6 8 0');
  } else {
    ctx.scale(1, open);
    oval(ctx, p.paper, 0, 0, 12, 14);
    ctx.clip();
    ctx.translate(face.gaze.x, face.gaze.y);
    oval(ctx, p.ink, 0, 0, 7.3, 9);
    oval(ctx, p.paper, 2.2, -3.4, 2);
  }
  ctx.restore();
}

function book(ctx: Drawing, p: Palette) {
  // The covers meet at the spine. The two cream page blocks show above them.
  fill(ctx, p.binding, 'M-53 -30 Q-53 -36 -46 -36 Q-15 -36 0 -29 Q15 -36 46 -36 Q53 -36 53 -30 V28 Q53 33 47 33 Q15 32 0 38 Q-15 32 -47 33 Q-53 33 -53 28Z');
  fill(ctx, p.cream, 'M-48 -33 Q-19 -35 0 -27 Q19 -35 48 -33 V-19 H-48Z');
  fill(ctx, p.cover, 'M-53 -26 Q-53 -30 -48 -29 Q-17 -30 0 -23 Q17 -30 48 -29 Q53 -30 53 -26 V25 Q53 30 48 30 Q16 29 0 36 Q-16 29 -48 30 Q-53 30 -53 25Z');
  line(ctx, p.binding, 3.5, 'M0 -23 V34');
  fill(ctx, p.rose, 'M21 30 H31 V40 L26 36 L21 40Z');
  fill(ctx, p.gold, 'M-35 5 Q-32 -2 -25 -2 Q-19 -2 -15 5 C-9 16 -20 14 -25 12 C-31 13 -41 16 -35 5');
  for (const x of [-36, -29, -21, -14]) oval(ctx, p.gold, x, Math.abs(x + 25) > 5 ? -5 : -11, 3, 4);
  for (const side of sides) {
    ctx.save();
    ctx.scale(side, 1);
    fill(ctx, p.mask, 'M61 1 C61 -11 49 -16 42 -10 Q37 -8 40 -2 Q35 2 39 7 Q37 13 44 15 Q57 20 61 10Z');
    line(ctx, p.shade, 2.4, 'M40 -2 L46 -1 M39 7 L45 7');
    ctx.restore();
  }
}

function pencilBelt(ctx: Drawing, p: Palette) {
  // Both loops and the pencil belong to the waist, independent of the head and book.
  fill(ctx, p.shade, 'M-65 -43 Q0 -29 65 -43 Q65 -33 62 -24 Q0 -12 -62 -24 Q-65 -33 -65 -43');
  ctx.translate(-6, -25);
  ctx.rotate(0.055);
  fill(ctx, p.gold, 'M-28 -5 H25 V5 H-28Z');
  fill(ctx, p.cream, 'M25 -5 L36 0 L25 5Z');
  fill(ctx, p.ink, 'M31 -2 L36 0 L31 2Z');
  fill(ctx, p.rose, 'M-27 -5 H-34 Q-37 -5 -37 -2 V2 Q-37 5 -34 5 H-27Z');
  fill(ctx, p.paper, 'M-29 -5 H-26 V5 H-29Z');
  line(ctx, p.mask, 7, 'M-15 -6 V6 M13 -6 V6');
}

function drawTinta(ctx: Drawing, p: Palette, face: Expression) {
  const { listen, hide, peek, breath, gaze } = face;
  const lean = towardForm * (12 * listen + 9 * peek - 9 * hide) + gaze.x * 1.8;
  const lift = 3 * listen - 10 * hide - 4 * peek + breath;
  ctx.save();
  ctx.translate(267, 261);

  // Feet stay planted as the long body leans towards the form.
  ctx.save();
  ctx.transform(1, 0, -lean / 160, 1 + lift / 160, 0, 0);
  fill(ctx, p.violet, 'M-57 -147 Q0 -179 57 -147 L65 -50 Q68 0 24 0 H-24 Q-68 0 -65 -50Z');
  oval(ctx, p.lilac, 0, -66, 45, 59);
  pencilBelt(ctx, p);
  ctx.restore();
  for (const side of sides) oval(ctx, p.mask, side * 35, -7, 23, 10);

  ctx.save();
  ctx.translate(lean, -157 - lift);
  ctx.rotate(towardForm * (0.07 * listen - 0.12 * hide + 0.08 * peek) + gaze.x * 0.018);
  for (const side of sides) {
    oval(ctx, p.mask, side * 52, -47, 22);
    oval(ctx, p.rose, side * 52, -47, 12);
  }
  fill(ctx, p.violet, 'M-73 7 Q-72 -46 -22 -55 Q-28 -61 -33 -63 Q-19 -67 -5 -61 L-11 -71 Q8 -71 20 -56 Q71 -49 73 7 L78 18 L70 19 L75 26 C49 54 -46 55 -75 26 L-70 19 L-78 18Z');
  ctx.translate(gaze.x * 1.9, gaze.y * 0.8);
  fill(ctx, p.mask, 'M-60 -9 C-51 -32 -23 -27 0 -18 C24 -28 50 -31 60 -9 Q68 15 43 23 Q23 28 0 15 Q-23 28 -43 23 Q-68 15 -60 -9');
  for (const side of sides) {
    eye(ctx, p, face, side * 23, -4, side === -towardForm ? peek : 0);
    ctx.save();
    ctx.scale(side, 1);
    ctx.translate(0, -3 * listen);
    line(ctx, p.mask, 4.5, 'M17 -32 Q25 -37 32 -33');
    ctx.restore();
  }
  fill(ctx, p.lilac, 'M-32 19 Q-27 4 0 11 Q27 4 32 19 Q36 39 0 41 Q-36 39 -32 19');
  fill(ctx, p.ink, 'M-9 12 Q-9 6 0 7 Q9 6 9 12 Q8 18 0 19 Q-8 18 -9 12');
  line(ctx, p.ink, 3, 'M-8 25 Q0 33 8 25');
  ctx.restore();

  const x = lean * 0.84 + 1 + towardForm * 5 * peek;
  const y = -72 - 88 * hide - 45 * peek - lift;
  const angle = -0.07 + 0.07 * hide - 0.10 * peek + gaze.x * 0.016;
  for (const side of sides) {
    // Grips and elbows follow the same rotated cover, even during a quick double toggle.
    const hand = { x: x + side * 52 * Math.cos(angle), y: y + side * 52 * Math.sin(angle) };
    limb(ctx, p.shade, 22, { x: lean * 0.65 + side * 48, y: -102 - lift },
      { x: x + side * 69, y: -67 - 45 * hide }, hand);
  }
  ctx.translate(x, y);
  ctx.rotate(angle);
  book(ctx, p);
  ctx.restore();
}

// Move the features into a foreshortened profile as the head turns away.
function turnFace(ctx: Drawing, face: Expression, outline: string, yaw: number, profile: number) {
  ctx.clip(path(outline));
  ctx.translate(yaw * 14 - towardForm * face.hide * profile, face.gaze.y);
  ctx.scale(1 - 0.27 * face.hide, 1);
}

// The rear thigh overlaps the far hock, which sits higher on the ground plane.
function hindquarters(ctx: Drawing, p: Palette, wag: number) {
  ctx.save();
  ctx.translate(50, 201);
  ctx.rotate(wag * 0.19);
  line(ctx, p.chestnut, 19, 'M0 0 Q-31 -11 -24 -41');
  line(ctx, p.cream, 19, 'M-24 -41 Q-22 -50 -15 -56');
  ctx.restore();

  oval(ctx, p.shadow, 65, 288, 18, 4);
  const hind = 'M44 203 Q85 195 82 226 Q82 240 69 249 Q57 272 73 273 Q84 274 84 283 Q84 288 77 288 H55 Q47 288 43 248Z';
  fill(ctx, p.chestnut, hind);
  ctx.save();
  ctx.clip(path(hind));
  fill(ctx, p.sock, 'M40 266 Q56 274 68 266 H85 V289 H40Z');
  ctx.restore();
  line(ctx, p.chestnut, 2, 'M70 281 Q72 282 72 286 M77 280 Q79 282 79 286');
}

// Only the paw and the bend of the far foreleg show under the breast.
function supportingForeleg(ctx: Drawing, p: Palette) {
  oval(ctx, p.shadow, 111, 291, 22, 4);
  const leg = 'M83 220 L118 232 Q105 250 111 266 Q113 273 122 273 Q134 273 134 284 Q134 291 127 291 H104 Q95 291 90 275 Q82 261 83 246Z';
  fill(ctx, p.chestnut, leg);
  ctx.save();
  ctx.clip(path(leg));
  fill(ctx, p.sock, 'M78 266 Q100 276 116 266 H136 V293 H78Z');
  ctx.restore();
  line(ctx, p.chestnut, 2.2, 'M118 283 Q120 285 120 289 M126 282 Q128 284 128 289');
}

function dogBody(ctx: Drawing, p: Palette, leg: ReturnType<typeof dogForeleg>) {
  const { x: sx, y: sy } = leg.shoulder;
  ctx.beginPath();
  ctx.moveTo(32, 235);
  ctx.bezierCurveTo(13, 184, 46, 159, 81, 186);
  ctx.quadraticCurveTo(95, 197, sx, sy - 41);
  ctx.bezierCurveTo(sx + 31, sy - 30, sx + 16, sy + 24, sx - 17, sy + 23);
  ctx.bezierCurveTo(92, sy + 18, 84, 226, 58, 232);
  ctx.closePath();
  ctx.fillStyle = p.russet;
  ctx.fill();

  // A rounded thigh folds into a narrow, sloping hock and a planted hind paw.
  fill(ctx, p.russet, 'M28 202 C30 177 71 185 72 220 C75 239 54 244 47 261 Q39 273 44 286 L21 286 Q17 267 30 242 Q23 219 28 202Z');
  line(ctx, p.chestnut, 2.8, 'M62 210 Q79 225 56 246');
  fill(ctx, p.cream, 'M20 278 Q30 282 42 277 Q43 284 51 285 Q61 287 61 296 Q61 302 53 302 H29 Q19 302 20 278');
  line(ctx, p.chestnut, 2.4, 'M45 293 Q48 295 48 300 M53 292 Q56 295 56 300');

  strikingForeleg(ctx, p, leg);
}

function strikingForeleg(ctx: Drawing, p: Palette, leg: ReturnType<typeof dogForeleg>) {
  const { shoulder, elbow, wrist, toe } = leg;
  const { x: sx, y: sy } = shoulder;
  const { x, y } = toe;
  // The toes curl only after losing contact, then flatten out before landing.
  const curl = Math.max(0, ground - radius - y - liftHeight);
  ctx.beginPath();
  ctx.moveTo(sx - 13, sy - 7);
  ctx.quadraticCurveTo(elbow.x - 18, elbow.y - 4, elbow.x - 8, elbow.y + 7);
  ctx.quadraticCurveTo(elbow.x - 3, elbow.y + 13, wrist.x - 6, wrist.y + 8);
  ctx.bezierCurveTo(x - 15, y + 9, x - 14, y + 14 - curl, x - 7, y + 14 - curl);
  ctx.lineTo(x + 4, y + 14);
  ctx.bezierCurveTo(x + 12, y + 14, x + radius, y + 10, x + radius, y);
  ctx.bezierCurveTo(x + radius, y - 7, x + 8, y - 9, x, y - 9);
  ctx.quadraticCurveTo(x - 6, y - 9, wrist.x + 5, wrist.y - 6);
  ctx.quadraticCurveTo(elbow.x + 15, elbow.y + 1, elbow.x + 12, elbow.y - 4);
  ctx.quadraticCurveTo(sx + 17, sy + 4, sx + 13, sy - 14);
  ctx.closePath();
  ctx.fillStyle = p.russet;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.translate(x, y);
  fill(ctx, p.cream, 'M-26 8 Q-22 -8 -9 -16 H16 V16 H-26Z');
  line(ctx, p.chestnut, 2.3, 'M6 5 Q9 7 9 12 M-2 5 Q1 7 1 12');
  ctx.restore();
  limb(ctx, p.chestnut, 2.7, { x: sx - 13, y: sy - 7 },
    { x: elbow.x - 16, y: elbow.y - 5 }, { x: elbow.x - 9, y: elbow.y + 6 });
}

function dogNeck(ctx: Drawing, p: Palette, shoulder: Point) {
  // The collar wraps around the base of the neck, independent of head turns.
  ctx.save();
  ctx.translate(shoulder.x, shoulder.y);
  fill(ctx, p.russet, 'M-54 -53 Q-38 -73 9 -67 Q22 -56 20 -16 Q14 3 -14 5 Q-40 2 -54 -53Z');
  fill(ctx, p.cream, 'M-6 -26 L20 -23 Q26 -6 15 10 L14 5 Q10 13 1 17 Q0 5 -6 -26Z');
  fill(ctx, p.chestnut, 'M-43 -47 H12 V-12 Q-35 2 -43 -47Z');
  fill(ctx, p.sock, 'M-16 -47 H14 Q24 -33 21 -15 L-5 -11Z');
  fill(ctx, p.binding, 'M-40 -46 C-39 -25 -14 -15 21 -20 Q24 -15 21 -10 C-22 -4 -52 -20 -45 -45Z');
  oval(ctx, p.gold, 3, -6, 7.5);
  oval(ctx, p.cream, 5, -8.5, 2.2);
  ctx.restore();
}

function dogEar(ctx: Drawing, p: Palette, side: number, turn: number, swing: number, front: boolean) {
  const depth = side * turn;
  ctx.save();
  ctx.scale(side, 1);
  ctx.translate(38 + 3 * depth, -39 + 3 * depth);
  ctx.rotate(-0.035 - swing);
  ctx.scale(1 - 0.075 * depth, 1 - 0.04 * depth);
  // Limit the fold to the ear silhouette as its root rolls behind the temple.
  const flap = 'M-4 3 C-1 -11 18 -5 24 11 C28 22 35 33 32 48 C29 67 6 76 -2 58 C-11 38 1 21 -4 3Z';
  if (front) {
    const edge = 33 * Math.max(0, depth);
    ctx.beginPath();
    ctx.moveTo(edge - 10, -12);
    ctx.quadraticCurveTo(edge + 1, 21, edge - 10, 78);
    ctx.lineTo(39, 78);
    ctx.lineTo(39, -12);
    ctx.clip();
  }
  fill(ctx, p.cocoa, flap);
  line(ctx, p.chestnut, 3.8, 'M11 7 Q17 13 18 21');
  ctx.restore();
}

function dogEye(ctx: Drawing, p: Palette, face: Expression, side: number, turn: number, brace: number) {
  const far = Math.max(0, side * turn);
  const wink = side === -towardForm ? face.peek : 0;
  const open = Math.max(0, 1 - face.blink - wink);
  ctx.save();
  ctx.translate(14 * turn + side * (21 - turn * turn * 2), -13 + face.gaze.y * 0.27);
  ctx.scale(1 - 0.1 * far, 1);
  ctx.save();
  ctx.scale(side, 1);
  line(ctx, p.cocoa, 3.6, 'M-4 -19 Q1 -23 7 -19');
  ctx.restore();
  if (open < 0.32) {
    line(ctx, p.ink, 3.6, 'M-8 0 Q0 6 8 0');
  } else {
    // Blink over the iris without scaling it into a line.
    oval(ctx, p.paper, 0, 0, 11.7, 13.5 * open);
    ctx.clip();
    // At the catch the ball sits below the muzzle, close to the forward toes.
    ctx.translate(face.gaze.x * (0.84 - 0.36 * brace), face.gaze.y * (0.8 + 0.53 * brace));
    oval(ctx, p.ink, 0, 0, 7.6, 9.2);
    oval(ctx, p.paper, 2.2, -3.4, 2.1);
  }
  ctx.restore();
}

function dogMuzzle(ctx: Drawing, p: Palette, turn: number, play: number) {
  ctx.save();
  ctx.translate(22 * turn, 10);
  ctx.scale(1 - turn * turn * 0.08, 1);
  fill(ctx, p.cream, 'M-33 13 Q-33 -5 -3 -5 C12 -5 33 -3 33 12 Q33 26 15 28 Q0 40 -15 28 Q-33 27 -33 13');
  for (const side of sides) {
    oval(ctx, p.sock, 23 * side, 11, 1.6);
    oval(ctx, p.sock, 20 * side, 6, 1.4);
  }
  ctx.translate(turn * 5, 0);
  fill(ctx, p.ink, 'M-12 1 C-12 -6 12 -6 12 1 Q11 7 0 10 Q-11 7 -12 1');
  oval(ctx, p.paper, 5, 0.5, 2.6, 1.5);
  if (play > 0.22) {
    ctx.save();
    ctx.translate(0, 16);
    ctx.scale(1, 0.64 * play);
    fill(ctx, p.ink, 'M-13 0 Q-10 14 0 14 Q10 14 13 0Z');
    fill(ctx, p.rose, 'M-8 4 Q0 1 8 4 V10 Q8 21 0 21 Q-8 21 -8 10Z');
    line(ctx, p.chestnut, 2, 'M0 5 V10');
    ctx.restore();
  }
  line(ctx, p.ink, 3.3, 'M0 8 V14 M-16 13 Q-9 22 0 14 Q9 22 16 13');
  ctx.restore();
}

function dogHead(ctx: Drawing, p: Palette, face: Expression, brace: number) {
  const { play, listen, hide, peek, wag } = face;
  const turn = 0.84 * play + 1.1 * hide + towardForm * (0.67 * listen + 0.63 * peek);
  const swing = 0.025 * brace + 0.03 * listen - wag * 0.03;
  for (const side of sides) dogEar(ctx, p, side, turn, swing, false);
  ctx.beginPath();
  ctx.moveTo(-54, -5);
  ctx.bezierCurveTo(-54, -39, -30, -56, 0, -56);
  ctx.bezierCurveTo(30, -56, 54, -39, 54, -5);
  ctx.quadraticCurveTo(61 + 2 * turn, 43, 9 * turn, 45);
  ctx.quadraticCurveTo(-61 + 2 * turn, 43, -54, -5);
  ctx.fillStyle = p.russet;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // The blaze follows the crown at the top and the bridge of the nose below.
  ctx.transform(1, 0, 0.16 * turn, 1, 14 * turn, 0);
  fill(ctx, p.cream, 'M-7 -61 C-16 -35 2 -21 -10 6 L-17 18 H16 L9 6 C-2 -21 15 -35 8 -61Z');
  ctx.restore();
  for (const side of sides) dogEar(ctx, p, side, turn, swing, true);
  for (const side of sides) dogEye(ctx, p, face, side, turn, brace);
  dogMuzzle(ctx, p, turn, play);
}

function drawDog(ctx: Drawing, p: Palette, face: Expression, toe: Point, ball: Point) {
  const { listen, hide, peek, play, breath } = face;
  const brace = play * Math.max(0, 1 - (ball.x - toe.x - 2 * radius) / 80);
  const leg = dogForeleg(toe, play * 0.6 + brace * 0.4);
  hindquarters(ctx, p, face.wag);
  supportingForeleg(ctx, p);
  dogBody(ctx, p, leg);
  dogNeck(ctx, p, leg.shoulder);

  ctx.save();
  const headX = leg.shoulder.x - 13 + 4 * play + 5 * hide;
  const headY = leg.shoulder.y - 59 + 3 * brace - 5 * listen - 5 * peek + breath;
  ctx.translate(headX, headY);
  ctx.rotate(0.055 * brace + towardForm * (0.13 * peek - 0.09 * hide) - 0.04 * listen);
  ctx.scale(0.795, 0.795);
  dogHead(ctx, p, face, brace);
  ctx.restore();
}

function drawCat(ctx: Drawing, p: Palette, face: Expression, toe: Point, ball: Point) {
  const { play, listen, hide, peek, wag, breath, gaze } = face;
  const brace = play * Math.max(0, 1 - (toe.x - ball.x - 2 * radius) / 70);
  const yaw = -0.8 * play + towardForm * (listen + peek);
  const lean = 9 * yaw - 2 * brace - towardForm * 9 * hide;
  const headY = 158 - 10 * listen + 12 * brace + 11 * hide + 5 * peek + breath;

  ctx.save();
  ctx.translate(454, 281);
  ctx.rotate(0.09 * wag);
  line(ctx, p.ginger, 23, 'M0 0 Q56 2 55 -44');
  line(ctx, p.honey, 23, 'M51 -22 Q56 -34 54 -44');
  line(ctx, p.ginger, 23, 'M54 -44 Q52 -57 42 -63');
  line(ctx, p.cream, 23, 'M42 -63 Q34 -68 28 -65');
  ctx.restore();

  ctx.save();
  ctx.translate(434, ground);
  ctx.transform(1, 0, -lean / 144, (ground - headY) / 144, 0, 0);
  fill(ctx, p.honey, 'M-46 -135 H44 Q42 -100 56 -58 Q73 0 27 0 H-23 Q-55 0 -46 -60Z');
  fill(ctx, p.cream, 'M-39 -111 L4 -109 Q4 -77 -6 -66 L-9 -72 Q-13 -58 -21 -52 Q-39 -66 -39 -111');
  fill(ctx, p.ginger, 'M12 -5 Q-1 -54 34 -54 Q65 -54 57 -22 Q54 0 33 0 H19Z');
  ctx.restore();
  limb(ctx, p.honey, 30, { x: 447 + lean * 0.6, y: 207 }, { x: 435, y: 264 }, { x: 436, y: 287 });
  ctx.save();
  ctx.translate(9, 0);
  fill(ctx, p.cream, 'M412 279 Q427 286 442 279 Q449 302 434 302 H410 Q399 302 401 293 Q402 285 412 279');
  line(ctx, p.ginger, 2.5, 'M411 292 Q408 295 409 300 M421 292 Q418 295 419 300');
  ctx.restore();
  limb(ctx, p.honey, 27, { x: 389 + lean * 0.65, y: 202 }, { x: 391 + lean * 0.65, y: 282 }, toe);
  limb(ctx, p.cream, 2 * radius, { x: toe.x + 12, y: toe.y - 5 }, { x: toe.x + 6, y: toe.y }, toe);
  ctx.save();
  ctx.translate(toe.x, toe.y);
  line(ctx, p.ginger, 2.5, 'M-2 5 Q-5 7 -5 11 M8 4 Q5 7 5 12');
  ctx.restore();

  ctx.save();
  ctx.translate(434 + lean, headY);
  ctx.rotate(-0.09 * brace + towardForm * (0.12 * listen - 0.13 * hide - 0.18 * peek));
  // Each ear pivots inside the skull. Even at full tilt its base stays under the cheeks.
  for (const side of sides) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.translate(38, -26);
    ctx.rotate(0.12 * brace + 0.23 * hide - 0.13 * listen + 0.09 * side * peek);
    fill(ctx, p.honey, 'M-35 -6 L11 -52 Q20 -61 23 -48 L26 19 L-26 17Z');
    fill(ctx, p.rose, 'M-12 -12 L10 -36 Q15 -41 15 -31 L17 -3Z');
    ctx.restore();
  }
  const head = 'M-66 -2 Q-66 -51 0 -51 Q66 -51 66 -2 C76 37 40 56 0 55 C-43 56 -75 35 -66 -2';
  fill(ctx, p.honey, head);
  ctx.save();
  ctx.clip(path(head));
  ctx.translate(yaw * 9 + 19 * hide, 0);
  line(ctx, p.ginger, 9, 'M-17 -56 L-13 -40 M0 -54 V-34 M17 -56 L13 -40');
  ctx.restore();

  ctx.save();
  turnFace(ctx, face, head, yaw, 35);
  for (const side of sides) {
    eye(ctx, p, face, side * 22, -3, side === -towardForm ? peek : 0);
    ctx.save();
    ctx.scale(side, 1);
    line(ctx, p.whisker, 3.8, 'M17 -24 Q24 -29 30 -26');
    oval(ctx, p.rose, 36, 15, 8, 4);
    ctx.restore();
  }
  oval(ctx, p.cream, -8, 23, 16, 12);
  oval(ctx, p.cream, 8, 23, 16, 12);
  fill(ctx, p.ink, 'M-7 14 Q-7 10 0 11 Q7 10 7 14 Q7 17 0 21 Q-7 17 -7 14');
  line(ctx, p.ink, 2.8, 'M0 18 V23 M-12 24 Q-6 30 0 23 Q6 30 12 24');
  ctx.restore();
  for (const side of sides) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.translate(43 + side * (gaze.x + 10 * hide), 21);
    ctx.scale(side === 1 ? 0.64 : 0.94, 1);
    line(ctx, p.whisker, 2.8, 'M0 0 L31 -4 M1 7 L27 13');
    ctx.restore();
  }
  ctx.restore();
}

function drawBall(ctx: Drawing, p: Palette, ball: Point) {
  const height = ground - radius - ball.y;
  oval(ctx, p.shadow, ball.x, ground + 1, radius - height * 0.16, 3);
  ctx.save();
  ctx.translate(ball.x, ball.y);
  ctx.rotate(ball.x / radius);
  oval(ctx, p.ball, 0, 0, radius);
  ctx.clip();
  line(ctx, p.seam, 5, 'M-14 -13 Q-1 0 -14 13 M14 -13 Q1 0 14 13');
  line(ctx, p.cream, 3, 'M-14 -13 Q-1 0 -14 13 M14 -13 Q1 0 14 13');
  ctx.restore();
}

export function paintScene(ctx: Drawing, palette: Palette, rally: Rally, faces: Expression[]) {
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, 540, 348);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  fill(ctx, palette.shadow, 'M19 300 Q19 260 271 250 Q521 260 521 300 Q522 318 270 318 Q18 318 19 300');
  oval(ctx, palette.shadow, 267, 261, 83, 8);
  oval(ctx, palette.shadow, 41, ground, 23, 5);
  const lift = ground - radius - rally.dog.y;
  oval(ctx, palette.shadow, rally.dog.x - 5, ground, 23 - lift, 5 - lift * 0.3);
  oval(ctx, palette.shadow, 425, ground - 2, 82, 6);
  drawTinta(ctx, palette, faces[0]);
  drawDog(ctx, palette, faces[1], rally.dog, rally.ball);
  drawCat(ctx, palette, faces[2], rally.cat, rally.ball);
  drawBall(ctx, palette, rally.ball);
}
