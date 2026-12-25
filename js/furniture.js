export const PRESETS = {
  bed: { name: 'Letto', w: 160, d: 200, h: 50, color: '#9ca3af' },
  sofa: { name: 'Divano', w: 200, d: 90, h: 85, color: '#6b7280' },
  table: { name: 'Tavolo', w: 140, d: 80, h: 75, color: '#8b5a2b' },
  chair: { name: 'Sedia', w: 45, d: 45, h: 90, color: '#a16207' },
  wardrobe: { name: 'Armadio', w: 120, d: 60, h: 200, color: '#78350f' },
  desk: { name: 'Scrivania', w: 120, d: 60, h: 75, color: '#57534e' },
};

export function makeFurniture(opts) {
  return {
    id: 'f_' + Date.now() + '_' + Math.random().toString(36).slice(2,6),
    name: opts.name,
    w: opts.w, d: opts.d, h: opts.h,
    x: opts.x ?? 1, y: opts.y ?? 1,
    rot: opts.rot ?? 0,
    color: opts.color ?? '#8b5a2b'
  };
}
