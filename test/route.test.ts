import { describe, expect, it } from 'vitest';
import { ROUTE_TIME_STEPS, routeTimeColor, routeTimeStep } from '../web/src/map/look.js';

describe('route coloured by time', () => {
  it('runs from the first stop at the start to the last at the robot', () => {
    expect(routeTimeColor(0)).toBe('rgb(255,140,66)');
    expect(routeTimeColor(1)).toBe('rgb(52,199,120)');
    expect(routeTimeColor(-1)).toBe(routeTimeColor(0));
    expect(routeTimeColor(2)).toBe(routeTimeColor(1));
  });

  it('blends between neighbouring stops', () => {
    // A third of the way along is exactly the second stop.
    expect(routeTimeColor(1 / 3)).toBe('rgb(232,82,160)');
    expect(routeTimeColor(1 / 6)).toBe('rgb(244,111,113)');
  });

  it('splits a long route into evenly sized steps in driving order', () => {
    const count = 2401;
    const steps = Array.from({ length: count - 1 }, (_, k) => routeTimeStep(k + 1, count));
    expect(steps[0]).toBe(0);
    expect(steps.at(-1)).toBe(ROUTE_TIME_STEPS - 1);
    expect(steps.every((step, k) => k === 0 || step >= steps[k - 1]!)).toBe(true);
    expect(steps.filter((step) => step === 0)).toHaveLength((count - 1) / ROUTE_TIME_STEPS);
  });

  it('gives a short route one step per segment', () => {
    expect([1, 2, 3].map((i) => routeTimeStep(i, 4))).toEqual([0, 1, 2]);
    expect(routeTimeStep(1, 2)).toBe(0);
  });
});
