export const SCALE = 40; // pixels per meter

export function roomArea(points) {
  // Shoelace, points in meters
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

export function wallLength(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function pointInPolygon(pt, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const inter = ((yi > pt.y) !== (yj > pt.y)) &&
      (pt.x < (xj - xi) * (pt.y - yi) / (yj - yi) + xi);
    if (inter) inside = !inside;
  }
  return inside;
}

export function rectInPolygon(rect, poly) {
  // rect: {x,y,w,d,rot} in meters, center at x,y. Check all 4 corners inside
  const cx = rect.x, cy = rect.y;
  const hw = rect.w / 2, hd = rect.d / 2;
  const c = Math.cos(rect.rot), s = Math.sin(rect.rot);
  const corners = [
    {x: cx + (-hw)*c - (-hd)*s, y: cy + (-hw)*s + (-hd)*c},
    {x: cx + (hw)*c - (-hd)*s, y: cy + (hw)*s + (-hd)*c},
    {x: cx + (hw)*c - (hd)*s, y: cy + (hw)*s + (hd)*c},
    {x: cx + (-hw)*c - (hd)*s, y: cy + (-hw)*s + (hd)*c},
  ];
  return corners.every(c => pointInPolygon(c, poly));
}

export function overlapsDoorWindow(furn, room) {
  // check if furniture overlaps any door/window on walls
  const results = [];
  const cx = furn.x, cy = furn.y;
  const hw = furn.w/2/100, hd = furn.d/2/100; // meters (cm->m)
  // furniture bounding box axis-aligned approx for simplicity using rotated corners
  const c = Math.cos(furn.rot), s = Math.sin(furn.rot);
  const corners = [
    {x: cx + (-hw)*c - (-hd)*s, y: cy + (-hw)*s + (-hd)*c},
    {x: cx + (hw)*c - (-hd)*s, y: cy + (hw)*s + (-hd)*c},
    {x: cx + (hw)*c - (hd)*s, y: cy + (hw)*s + (hd)*c},
    {x: cx + (-hw)*c - (hd)*s, y: cy + (-hw)*s + (hd)*c},
  ];
  const minX = Math.min(...corners.map(p=>p.x)), maxX = Math.max(...corners.map(p=>p.x));
  const minY = Math.min(...corners.map(p=>p.y)), maxY = Math.max(...corners.map(p=>p.y));
  for (const dw of [...(room.doors||[]), ...(room.windows||[])]) {
    // dw: {wallIndex, t, width} position t along wall 0..1
    const pts = room.points;
    const a = pts[dw.wallIndex];
    const b = pts[(dw.wallIndex+1)%pts.length];
    const wx = a.x + (b.x-a.x)*dw.t;
    const wy = a.y + (b.y-a.y)*dw.t;
    // door width along wall
    const half = dw.width/2;
    const dx = b.x-a.x, dy = b.y-a.y;
    const len = Math.hypot(dx,dy);
    const ux = dx/len, uy = dy/len;
    // door segment center (wx,wy) extends +/- half along wall
    const d1 = {x: wx - ux*half, y: wy - uy*half};
    const d2 = {x: wx + ux*half, y: wy + uy*half};
    // check if furniture bbox overlaps door segment (with small margin)
    // simple: distance from door center to furniture center < threshold
    const dist = Math.hypot(cx - wx, cy - wy);
    if (dist < (Math.max(hw,hd) + half + 0.2)) {
      results.push(dw.type || 'apertura');
    }
  }
  return results;
}

export function createCanvasRenderer(canvas, state, handlers) {
  const ctx = canvas.getContext('2d');
  let dragging = null; // {type, index, offset}
  let scale = SCALE;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * devicePixelRatio;
    canvas.height = rect.height * devicePixelRatio;
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  }

  function toPx(p) { return { x: p.x * scale + origin.x, y: p.y * scale + origin.y }; }
  function toM(px) { return { x: (px.x - origin.x) / scale, y: (px.y - origin.y) / scale }; }

  const origin = { x: 60, y: 60 };

  function draw() {
    const w = canvas.width / devicePixelRatio;
    const h = canvas.height / devicePixelRatio;
    ctx.clearRect(0, 0, w, h);
    const pts = state.room.points;
    // grid
    ctx.strokeStyle = '#f0f0f0';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += scale) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,h); ctx.stroke(); }
    for (let y = 0; y < h; y += scale) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(w,y); ctx.stroke(); }

    // room polygon
    ctx.fillStyle = 'rgba(200,220,255,0.3)';
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 2;
    ctx.beginPath();
    pts.forEach((p, i) => {
      const pp = toPx(p);
      if (i === 0) ctx.moveTo(pp.x, pp.y); else ctx.lineTo(pp.x, pp.y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // wall lengths
    ctx.fillStyle = '#1f2937';
    ctx.font = '12px sans-serif';
    for (let i = 0; i < pts.length; i++) {
      const a = toPx(pts[i]);
      const b = toPx(pts[(i+1)%pts.length]);
      const len = wallLength(pts[i], pts[(i+1)%pts.length]);
      const mx = (a.x+b.x)/2, my = (a.y+b.y)/2;
      ctx.fillText(len.toFixed(2) + ' m', mx+4, my-4);
    }

    // vertices (draggable)
    pts.forEach((p, i) => {
      const pp = toPx(p);
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, 7, 0, Math.PI*2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(i+1, pp.x, pp.y+3);
      ctx.textAlign = 'left';
    });

    // doors & windows
    (state.room.doors||[]).forEach(d => drawOpening(d, '#8b5a2b', 'P'));
    (state.room.windows||[]).forEach(w => drawOpening(w, '#60a5fa', 'F'));

    function drawOpening(dw, color, label) {
      const a = pts[dw.wallIndex];
      const b = pts[(dw.wallIndex+1)%pts.length];
      const t = dw.t;
      const cx = a.x + (b.x-a.x)*t;
      const cy = a.y + (b.y-a.y)*t;
      const pp = toPx({x:cx,y:cy});
      ctx.fillStyle = color;
      ctx.fillRect(pp.x-12, pp.y-4, 24, 8);
      ctx.fillStyle = '#fff';
      ctx.font = '9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, pp.x, pp.y+3);
      ctx.textAlign = 'left';
    }

    // furniture
    (state.furniture||[]).forEach((f, i) => {
      const cx = f.x, cy = f.y;
      const w = f.w/100, d = f.d/100; // meters
      const hw = w/2, hd = d/2;
      const c = Math.cos(f.rot), s = Math.sin(f.rot);
      const corners = [
        {x: cx + (-hw)*c - (-hd)*s, y: cy + (-hw)*s + (-hd)*c},
        {x: cx + (hw)*c - (-hd)*s, y: cy + (hw)*s + (-hd)*c},
        {x: cx + (hw)*c - (hd)*s, y: cy + (hw)*s + (hd)*c},
        {x: cx + (-hw)*c - (hd)*s, y: cy + (-hw)*s + (hd)*c},
      ];
      ctx.beginPath();
      corners.forEach((cc, idx) => {
        const pp = toPx(cc);
        if (idx === 0) ctx.moveTo(pp.x, pp.y); else ctx.lineTo(pp.x, pp.y);
      });
      ctx.closePath();
      ctx.fillStyle = f.color || '#8b5a2b';
      ctx.globalAlpha = 0.7;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = state.selected === i ? '#dc2626' : '#444';
      ctx.lineWidth = state.selected === i ? 2.5 : 1.5;
      ctx.stroke();

      // rotation handle
      if (state.selected === i) {
        // handle at front
        const hx = cx + (0)*c - (hd+0.3)*s;
        const hy = cy + (0)*s + (hd+0.3)*c;
        const hp = toPx({x:hx,y:hy});
        const cp = toPx({x:cx,y:cy});
        ctx.strokeStyle = '#dc2626';
        ctx.beginPath(); ctx.moveTo(cp.x, cp.y); ctx.lineTo(hp.x, hp.y); ctx.stroke();
        ctx.fillStyle = '#dc2626';
        ctx.beginPath(); ctx.arc(hp.x, hp.y, 6, 0, Math.PI*2); ctx.fill();
      }

      // label
      const cp = toPx({x:cx,y:cy});
      ctx.fillStyle = '#000';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(f.name, cp.x, cp.y+4);
      ctx.textAlign = 'left';
    });
  }

  function hitTestVertex(mx, my) {
    const pts = state.room.points;
    for (let i = 0; i < pts.length; i++) {
      const pp = toPx(pts[i]);
      if (Math.hypot(pp.x - mx, pp.y - my) < 12) return i;
    }
    return -1;
  }

  function hitTestFurniture(mx, my) {
    for (let i = state.furniture.length - 1; i >= 0; i--) {
      const f = state.furniture[i];
      const cx = f.x, cy = f.y;
      const w = f.w/100, d = f.d/100;
      const hw = w/2, hd = d/2;
      const c = Math.cos(f.rot), s = Math.sin(f.rot);
      // transform point to furniture local
      const dx = (mx/scale + origin.x/scale) - cx; // wrong, redo
      // proper:
      const mpt = toM({x: mx, y: my});
      const lx = (mpt.x - cx)*c + (mpt.y - cy)*s;
      const ly = -(mpt.x - cx)*s + (mpt.y - cy)*c;
      if (Math.abs(lx) <= hw && Math.abs(ly) <= hd) return i;
    }
    return -1;
  }

  function hitTestRotHandle(mx, my) {
    if (state.selected === null) return false;
    const f = state.furniture[state.selected];
    const cx = f.x, cy = f.y;
    const hd = f.d/100/2;
    const c = Math.cos(f.rot), s = Math.sin(f.rot);
    const hx = cx + 0*c - (hd+0.3)*s;
    const hy = cy + 0*s + (hd+0.3)*c;
    const hp = toPx({x:hx,y:hy});
    return Math.hypot(hp.x - mx, hp.y - my) < 12;
  }

  function hitTestWall(mx, my) {
    // returns wall index if click near a wall segment
    const mpt = toM({x: mx, y: my});
    const pts = state.room.points;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i+1)%pts.length];
      // distance from mpt to segment
      const dx = b.x - a.x, dy = b.y - a.y;
      const len2 = dx*dx + dy*dy;
      let t = ((mpt.x-a.x)*dx + (mpt.y-a.y)*dy) / (len2 || 1);
      t = Math.max(0, Math.min(1, t));
      const px = a.x + t*dx, py = a.y + t*dy;
      const dist = Math.hypot(mpt.x-px, mpt.y-py);
      if (dist < 0.25) return { index: i, t };
    }
    return null;
  }

  let rotDragging = false;
  let dragOffset = null;

  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    // vertex?
    const vi = hitTestVertex(mx, my);
    if (vi >= 0) { dragging = { type: 'vertex', index: vi }; handlers.onSelectFurn(null); return; }
    // rot handle?
    if (state.selected !== null && hitTestRotHandle(mx, my)) { rotDragging = true; return; }
    // furniture?
    const fi = hitTestFurniture(mx, my);
    if (fi >= 0) { state.selected = fi; dragging = { type: 'furn', index: fi, offset: toM({x:mx,y:my}) }; 
      const f = state.furniture[fi];
      dragOffset = { x: f.x - toM({x:mx,y:my}).x, y: f.y - toM({x:mx,y:my}).y };
      handlers.onSelectFurn(fi); draw(); return;
    }
    // wall click -> add door/window pending
    const wallHit = hitTestWall(mx, my);
    if (wallHit && handlers.pendingOpening) {
      handlers.pendingOpening(wallHit);
      handlers.pendingOpening = null;
    }
    state.selected = null;
    handlers.onSelectFurn(null);
    draw();
  });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    if (dragging && dragging.type === 'vertex') {
      const mpt = toM({x: mx, y: my});
      state.room.points[dragging.index].x = Math.round(mpt.x * 100)/100;
      state.room.points[dragging.index].y = Math.round(mpt.y * 100)/100;
      draw();
      handlers.onChange();
    } else if (dragging && dragging.type === 'furn') {
      const mpt = toM({x: mx, y: my});
      const f = state.furniture[dragging.index];
      f.x = mpt.x + dragOffset.x;
      f.y = mpt.y + dragOffset.y;
      draw();
      handlers.onChange();
    } else if (rotDragging && state.selected !== null) {
      const mpt = toM({x: mx, y: my});
      const f = state.furniture[state.selected];
      f.rot = Math.atan2(mpt.y - f.y, mpt.x - f.x) - Math.PI/2;
      draw();
      handlers.onChange();
    }
  });

  canvas.addEventListener('mouseup', () => { dragging = null; rotDragging = false; });
  canvas.addEventListener('mouseleave', () => { dragging = null; rotDragging = false; });

  // touch support
  function touchToMouse(type, e) {
    if (e.touches.length === 0 && type !== 'end') return;
    const t = type === 'end' ? e.changedTouches[0] : e.touches[0];
    const ev = new MouseEvent(type === 'start' ? 'mousedown' : type === 'move' ? 'mousemove' : 'mouseup', {
      clientX: t.clientX, clientY: t.clientY, bubbles: true
    });
    canvas.dispatchEvent(ev);
    e.preventDefault();
  }
  canvas.addEventListener('touchstart', (e) => touchToMouse('start', e), { passive: false });
  canvas.addEventListener('touchmove', (e) => touchToMouse('move', e), { passive: false });
  canvas.addEventListener('touchend', (e) => touchToMouse('end', e), { passive: false });

  window.addEventListener('resize', () => { resize(); draw(); });

  resize();
  draw();

  return { draw, resize };
}
