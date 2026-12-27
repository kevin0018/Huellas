import { describe, expect, it } from 'vitest';
import { dogForeleg } from './dogForeleg';
import { createRally, dogToe, ground, radius, type Rally } from './petRally';

const step = 1 / 120;
const floor = ground - radius;
const epsilon = 1e-6;

function gap(ball: Rally['ball'], paw: Rally['dog']) {
  return Math.hypot(ball.x - paw.x, ball.y - paw.y) - 2 * radius;
}

function closestGap({ ball, dog, cat }: Rally) {
  return Math.min(gap(ball, dog), gap(ball, cat));
}

describe('pet rally', () => {
  it('keeps the upper arm and forearm rigid through the bow and follow-through', () => {
    const rally = createRally();
    for (let i = 0; i < 3 / step; i++) {
      const { dog } = rally.advance(step, true);
      for (const bow of [0, 0.6, 1]) {
        const { shoulder, elbow, wrist } = dogForeleg(dog, bow);
        expect(Math.hypot(elbow.x - shoulder.x, elbow.y - shoulder.y)).toBeCloseTo(23, 6);
        expect(Math.hypot(wrist.x - elbow.x, wrist.y - elbow.y)).toBeCloseTo(30, 6);
        expect(elbow.y).toBeGreaterThan(shoulder.y);
        expect(wrist.y).toBeGreaterThan(elbow.y);
        expect(wrist.x).toBeGreaterThan(elbow.x);
      }
    }
  });

  it('lifts the ball with the paw and brings the foot home before landing', () => {
    const rally = createRally();
    rally.park();
    let liftedTogether = false;
    let separated = false;
    for (let i = 0; i < 0.5 / step; i++) {
      const { ball, dog } = rally.advance(step, true);
      if (gap(ball, dog) < epsilon) {
        expect(ball.y).toBeCloseTo(dog.y, 6);
        if (dog.y < floor - epsilon) liftedTogether = true;
      } else {
        expect(liftedTogether).toBe(true);
        if (dog.y < floor - epsilon) separated = true;
        else expect(dog.x).toBeCloseTo(dogToe, 6);
      }
    }
    expect(separated).toBe(true);
    expect(rally.advance(0, true).dog).toEqual({ x: dogToe, y: floor });
  });

  it('uses the same grounded pose for reduced motion and resumes from that contact', () => {
    const rally = createRally();
    const parked = rally.park();
    expect(closestGap(parked)).toBeCloseTo(0, 6);
    expect(parked.ball.y).toBe(floor);
    for (let i = 0; i < 0.6 / step; i++) rally.advance(step, true);
    expect(rally.park()).toEqual(parked);
    expect(rally.advance(0, true)).toEqual(parked);
    expect(closestGap(rally.advance(step, true))).toBeCloseTo(0, 6);
  });

  it('keeps the receiving paw back until contact and reverses the ball against that paw', () => {
    const rally = createRally();
    let previous = rally.advance(0, true);
    let direction = 0;
    let returns = 0;
    for (let i = 0; i < 9 / step; i++) {
      const frame = rally.advance(step, true);
      const { ball } = frame;
      expect(closestGap(frame)).toBeGreaterThanOrEqual(-epsilon);
      expect(ball.y).toBeLessThanOrEqual(floor + epsilon);
      const travel = Math.sign(ball.x - previous.ball.x);
      const receiver = travel > 0 ? 'cat' : 'dog';
      if (gap(ball, frame[receiver]) > epsilon) {
        expect(travel * (frame[receiver].x - previous[receiver].x)).toBeGreaterThanOrEqual(-epsilon);
      }
      if (direction && travel === -direction) {
        const striker = travel > 0 ? 'dog' : 'cat';
        expect(gap(previous.ball, previous[striker])).toBeCloseTo(0, 6);
        expect(previous.ball.y).toBeCloseTo(floor, 6);
        expect(gap(ball, frame[striker])).toBeCloseTo(0, 6);
        returns++;
      }
      direction = travel || direction;
      previous = frame;
    }
    expect(returns).toBeGreaterThanOrEqual(6);
  });

  it('makes two successively lower hops and rolls into each catch', () => {
    const rally = createRally();
    const peaks: number[] = [];
    let catches = 0;
    let wasTouching = false;
    let height = 0;
    let rising = false;
    for (let i = 0; i < 6 / step; i++) {
      const frame = rally.advance(step, true);
      const touching = closestGap(frame) < epsilon;
      if (touching && !wasTouching) {
        if (catches) {
          expect(peaks).toHaveLength(2);
          expect(peaks[0]).toBeGreaterThan(peaks[1]);
          expect(height).toBeCloseTo(0, 6);
        }
        peaks.length = 0;
        catches++;
      }
      const next = floor - frame.ball.y;
      if (rising && next <= height) peaks.push(height);
      rising = next > height;
      height = next;
      wasTouching = touching;
    }
    expect(catches).toBeGreaterThanOrEqual(4);
  });

  it.each([0.1, 0.6, 1.1, 1.5, 2])('finishes the pass when interrupted at %ss and restarts at the paw', seconds => {
    const rally = createRally();
    for (let i = 0; i < seconds / step; i++) rally.advance(step, true);
    for (let i = 0; i < 1.6 / step; i++) rally.advance(step, false);
    const parked = rally.advance(0, false);
    expect(parked.ball.y).toBeCloseTo(floor, 6);
    expect(closestGap(parked)).toBeCloseTo(0, 6);
    expect(rally.advance(step, false)).toEqual(parked);
    expect(closestGap(rally.advance(step, true))).toBeCloseTo(0, 6);
    for (let i = 0; i < 0.5 / step; i++) rally.advance(step, true);
    expect(rally.advance(0, true).ball.x).not.toBeCloseTo(parked.ball.x);
  });
});
