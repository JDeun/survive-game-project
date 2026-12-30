// docs/10 §3–5. One displayed point is 60 units. Damage uses the opening state.
export const clamp = value => Math.max(0, Math.min(6000, value));

export function advanceBody(body, activity, grams, thermal) {
  const moving = activity === 'move';
  const [water, nutrition, stamina] = moving ? [5, 4, -(12 + Math.ceil(2 * (grams / 1000)))] :
    activity === 'rest' ? [2, 2, 12] : activity === 'wait' ? [3, 2, 5] : [4, 3, -6];
  const damage = (body.W === 0 ? 12 : 0) + (body.N === 0 ? 5 : 0) +
    (body.T === 0 ? 12 : body.T < 1200 ? 8 : 0) +
    (moving && body.S === 0 ? 6 : 0) + 3 * body.I;
  body.H = clamp(body.H - damage);
  body.W = clamp(body.W - water);
  body.N = clamp(body.N - nutrition);
  body.S = clamp(body.S + stamina);
  body.T = clamp(body.T + thermal);
}

export function walkMinutes(minutes, grams, body) {
  return Math.max(1, Math.ceil(minutes * (100000 + 12 * grams) *
    (body.S < 1500 ? 125 : 100) * (100 + 15 * body.I) / (142000 * 10000)));
}
