// This route only sees what the player sees. No deadline, NPC inventories or event schedule.
export function nextChoice(v) {
  const ids = v.actions.map(a => a.id);
  if (v.transit) return 'access_or_return:retreat';
  if (v.event) return ids.includes('pass') ? 'pass' : 'withdraw';
  if (v.body.I && v.inside && ids.some(k => k.startsWith('treat'))) return ids.find(k => k.startsWith('treat'));
  if (!v.inside) return ids.includes('access_or_return') ? 'access_or_return' : 'wait:60';
  if (!v.worn) return 'wear_or_remove';
  if (ids.includes('setup')) return 'setup';
  if (v.body.W < 3600 && v.bag.water) return 'drink';
  if (v.body.N < 3700 && v.bag.food) return 'eat';
  if (v.bag.water < 2 || v.bag.food < 2) {
    const kind = v.bag.food < 2 ? 'food' : 'water';
    const supply = v.actions.filter(a => a.group === 'stock').map(a => a.id);
    for (const qty of [5, 1]) {
      const take = supply.find(k => k.endsWith(kind + ':' + qty));
      if (take) return take;
    }
    if (ids.includes('walk:G')) return 'walk:G';
    if (ids.includes('sleep:4')) return 'sleep:4';
  }
  return ids.includes('sleep:12') ? 'sleep:12' : 'wait:60';
}
