const SCALE3D = 40; // px per meter

export function render3D(container, room, furniture, rotX, rotY, zoom) {
  container.innerHTML = '';
  const pts = room.points;
  // compute bounding box for centering
  const xs = pts.map(p=>p.x), ys = pts.map(p=>p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const cx = (minX+maxX)/2, cy = (minY+maxY)/2;

  const inner = document.createElement('div');
  inner.className = 'room-3d';
  inner.style.transform = `translate(-50%, -50%) scale(${zoom}) rotateX(${rotX}deg) rotateY(${rotY}deg)`;

  // floor polygon via clip-path
  const floor = document.createElement('div');
  floor.className = 'floor';
  // size enough to contain
  const w = (maxX-minX)*SCALE3D, h = (maxY-minY)*SCALE3D;
  floor.style.width = w + 'px';
  floor.style.height = h + 'px';
  floor.style.left = (minX - cx)*SCALE3D + 'px';
  floor.style.top = (minY - cy)*SCALE3D + 'px';
  // clip-path polygon relative to floor box
  const polyPts = pts.map(p => `${(p.x-minX)*SCALE3D}px ${(p.y-minY)*SCALE3D}px`).join(', ');
  floor.style.clipPath = `polygon(${polyPts})`;
  inner.appendChild(floor);

  // walls
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i+1)%pts.length];
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx) * 180 / Math.PI;
    const wall = document.createElement('div');
    wall.className = 'wall3d';
    wall.style.width = len * SCALE3D + 'px';
    wall.style.height = '2.5m'.replace('m','') ? '100px' : '100px';
    // height in px: assume 2.5m -> 100px (2.5*40)
    wall.style.height = (2.5 * SCALE3D) + 'px';
    wall.style.left = (a.x - cx) * SCALE3D + 'px';
    wall.style.top = (a.y - cy) * SCALE3D + 'px';
    wall.style.transform = `rotateY(${-ang}deg) rotateX(-90deg)`;
    wall.style.transformOrigin = '0 0';
    // doors/windows cutouts: skip for simplicity, just color
    inner.appendChild(wall);
  }

  // furniture
  furniture.forEach(f => {
    const box = document.createElement('div');
    box.className = 'furn3d';
    const w = f.w/100 * SCALE3D;
    const d = f.d/100 * SCALE3D;
    const h = f.h/100 * SCALE3D;
    box.style.width = w + 'px';
    box.style.height = d + 'px';
    box.style.left = (f.x - cx) * SCALE3D - w/2 + 'px';
    box.style.top = (f.y - cy) * SCALE3D - d/2 + 'px';
    box.style.transform = `rotateZ(${f.rot}rad)`;
    box.style.transformStyle = 'preserve-3d';
    // build 6 faces
    const faces = [
      {t:`translateZ(${h/2}px)`, w:w, h:d, color: f.color},
      {t:`translateZ(${-h/2}px) rotateY(180deg)`, w:w, h:d, color: shade(f.color,-20)},
      {t:`rotateY(90deg) translateZ(${w/2}px)`, w:d, h:h, color: shade(f.color,-10)},
      {t:`rotateY(-90deg) translateZ(${w/2}px)`, w:d, h:h, color: shade(f.color,-10)},
      {t:`rotateX(90deg) translateZ(${d/2}px)`, w:w, h:h, color: shade(f.color,10)},
      {t:`rotateX(-90deg) translateZ(${d/2}px)`, w:w, h:h, color: shade(f.color,10)},
    ];
    faces.forEach(fc => {
      const face = document.createElement('div');
      face.style.position = 'absolute';
      face.style.width = fc.w + 'px';
      face.style.height = fc.h + 'px';
      face.style.background = fc.color;
      face.style.opacity = '0.85';
      face.style.border = '1px solid rgba(0,0,0,0.3)';
      face.style.transform = fc.t;
      face.style.transformOrigin = 'center center';
      box.appendChild(face);
    });
    inner.appendChild(box);
  });

  container.appendChild(inner);
}

function shade(hex, pct) {
  const num = parseInt(hex.replace('#',''), 16);
  let r = (num >> 16) & 0xff;
  let g = (num >> 8) & 0xff;
  let b = num & 0xff;
  r = Math.max(0, Math.min(255, r + pct));
  g = Math.max(0, Math.min(255, g + pct));
  b = Math.max(0, Math.min(255, b + pct));
  return `rgb(${r},${g},${b})`;
}
