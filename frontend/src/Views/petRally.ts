// The ball and the arcs at the front of the toes share a radius in canvas units.
export const ground = 302;
export const radius = 14;
const floor = ground - radius;
export const dogToe = 162;
const catToe = 362;
const reach = 2 * radius;
const cushion = 0.075;
const release = cushion + 0.1;
const recovery = 0.28;
const give = 4;
const push = 7;
const launchSpeed = 1.5 * (push + give) / (release - cushion);
const flightTime = (fromDog: boolean) => fromDog ? 0.96 : 0.83;
const gravity = 840;
const flickDuration = 0.0375;
const liftSpeed = 160;
export const liftHeight = liftSpeed * flickDuration / 2;
const dogFlight = (liftSpeed + Math.sqrt(liftSpeed ** 2 + 2 * gravity * liftHeight)) / gravity;

export function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

// One leg starts with the catch. The toe yields, sends the ball, then follows through.
// The slope at release matches the horizontal launch velocity (165 units/second).
function extension(t: number) {
  if (t <= cushion) return -give * (1 - (1 - t / cushion) ** 2);
  if (t <= release) {
    const u = (t - cushion) / (release - cushion);
    return -give + (push + give) * u * u * (1.5 - 0.5 * u);
  }
  const u = Math.min(1, (t - release) / recovery);
  return push * (1 - smooth(u)) + launchSpeed * recovery * u * (1 - u) ** 2;
}

// The toes lift the ball through the end of the push. They share vertical
// velocity at release, then the carpus folds back sooner than the ball falls.
function pawLift(t: number) {
  const elapsed = t - release;
  if (elapsed < 0) return liftHeight * Math.max(0, 1 + elapsed / flickDuration) ** 2;
  const apex = 0.035;
  const peak = liftHeight + liftSpeed * apex / 2;
  if (elapsed < apex) return liftHeight + liftSpeed * elapsed * (1 - elapsed / (2 * apex));
  return peak * (1 - smooth((elapsed - apex) / (recovery - apex)));
}

function flightHeight(fromDog: boolean, t: number) {
  const first = fromDog ? dogFlight : 0.35;
  const start = fromDog ? liftHeight : 0;
  const speed = fromDog ? liftSpeed : gravity * first / 2;
  if (t < first) return start + t * (speed - gravity * t / 2);
  const bounceSpeed = (gravity * first - speed) * 0.55;
  const afterBounce = t - first;
  return Math.max(0, afterBounce * (bounceSpeed - gravity * afterBounce / 2));
}

function sample(fromDog: boolean, t: number) {
  const sign = fromDog ? 1 : -1;
  const start = fromDog ? dogToe : catToe;
  const end = fromDog ? catToe : dogToe;
  const offset = extension(t);
  const dog = { x: dogToe + (fromDog ? offset : 0), y: floor - (fromDog ? pawLift(t) : 0) };
  const cat = { x: catToe - (fromDog ? 0 : offset), y: floor };
  if (t <= release) {
    return { dog, cat, ball: { x: start + sign * (offset + reach), y: dog.y } };
  }

  // The cat sends a quicker return.
  const flight = flightTime(fromDog);
  const elapsed = t - release;
  const u = elapsed / flight;
  const height = flightHeight(fromDog, elapsed);

  // Hermite interpolation joins the push and the receiving paw without a speed jump.
  const distance = Math.abs(end - start) - 2 * reach - push;
  const travel = distance * smooth(u) + flight * u * (1 - u) *
    (launchSpeed * (1 - u) - (2 * give / cushion) * u);
  return { dog, cat, ball: { x: start + sign * (reach + push + travel), y: floor - height } };
}

export type Rally = ReturnType<typeof sample>;

export function createRally() {
  let fromDog = true;
  let time = 0.46;
  return {
    park() {
      fromDog = true;
      time = cushion;
      return sample(fromDog, time);
    },
    advance(dt: number, playing: boolean) {
      // Finish the current flight and park at maximum compression. Resuming always
      // starts with a real push, including when focus changes midway through a hop.
      const duration = release + flightTime(fromDog);
      const catching = time <= cushion;
      time += dt;
      if (!playing && catching) time = Math.min(time, cushion);
      if (time >= duration) {
        time -= duration;
        fromDog = !fromDog;
        if (!playing) time = Math.min(time, cushion);
      }
      return sample(fromDog, time);
    },
  };
}
