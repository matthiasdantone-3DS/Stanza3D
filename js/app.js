import { listProjects, saveProject, loadProject, loadCurrent, newProject, deleteProject } from './storage.js';
import { currentUser, login, register, logout } from './auth.js';
import { roomArea, rectInPolygon, overlapsDoorWindow } from './room.js';
import { createCanvasRenderer } from './room.js';
import { PRESETS, makeFurniture } from './furniture.js';
import { render3D } from './view3d.js';

const state = {
  project: null,
  selected: null,
  view: '2d',
  renderer: null,
  handlers: null,
};

function $(id) { return document.getElementById(id); }

function init() {
  if (!window.dcodeIO) {
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/bcryptjs/2.4.3/bcrypt.min.js';
    s.async = true;
    document.head.appendChild(s);
  }

  let p = loadCurrent();
  if (!p) p = newProject();
  state.project = p;
  state.project.room.points = state.project.room.points || [{x:0,y:0},{x:4,y:0},{x:4,y:3},{x:0,y:3}];
  state.project.room.doors = state.project.room.doors || [];
  state.project.room.windows = state.project.room.windows || [];
  state.project.furniture = state.project.furniture || [];

  setupUI();
  setupCanvas();
  updateAll();
}

function setupUI() {
  $('btn-view-2d').addEventListener('click', () => switchView('2d'));
  $('btn-view-3d').addEventListener('click', () => switchView('3d'));
  $('btn-save').addEventListener('click', doSave);
  $('btn-new').addEventListener('click', doNew);
  $('btn-auth').addEventListener('click', openAuth);
  $('btn-apply-room').addEventListener('click', applyRoomRect);
  $('btn-add-door').addEventListener('click', () => {
    state.handlers.pendingOpening = (hit) => addOpening('door', hit);
    alert('Clicca su una parete per posizionare la porta.');
  });
  $('btn-add-window').addEventListener('click', () => {
    state.handlers.pendingOpening = (hit) => addOpening('window', hit);
    alert('Clicca su una parete per posizionare la finestra.');
  });
  $('btn-add-furn').addEventListener('click', addFurniture);

  $('btn-login').addEventListener('click', doLogin);
  $('btn-register').addEventListener('click', doRegister);
  $('btn-logout').addEventListener('click', doLogout);
  $('btn-close-auth').addEventListener('click', () => $('auth-modal').classList.add('hidden'));

  ['rot-x','rot-y','zoom'].forEach(id => {
    $(id).addEventListener('input', render3DView);
  });

  $('furn-type').addEventListener('change', () => {
    const t = $('furn-type').value;
    if (PRESETS[t]) {
      const pr = PRESETS[t];
      $('furn-name').value = pr.name;
      $('furn-w').value = pr.w;
      $('furn-d').value = pr.d;
      $('furn-h').value = pr.h;
      $('furn-color').value = pr.color;
    }
  });
}

function setupCanvas() {
  const canvas = $('canvas2d');
  state.handlers = {
    onChange: () => { updateWarnings(); updateFurnList(); },
    onSelectFurn: (i) => { state.selected = i; state.project.selected = i; updateFurnList(); },
    pendingOpening: null,
  };
  state.renderer = createCanvasRenderer(canvas, state.project, state.handlers);
}

function applyRoomRect() {
  const w = parseFloat($('room-w').value);
  const d = parseFloat($('room-d').value);
  state.project.room.points = [{x:0,y:0},{x:w,y:0},{x:w,y:d},{x:0,y:d}];
  state.renderer.draw();
  updateAll();
}

function addOpening(type, hit) {
  if (type === 'door') state.project.room.doors.push({ wallIndex: hit.index, t: hit.t, width: 0.9, type: 'door' });
  else state.project.room.windows.push({ wallIndex: hit.index, t: hit.t, width: 0.8, type: 'window' });
  state.handlers.pendingOpening = null;
  state.renderer.draw();
  updateWarnings();
}

function addFurniture() {
  const type = $('furn-type').value;
  const name = $('furn-name').value || 'Mobile';
  const w = parseInt($('furn-w').value);
  const d = parseInt($('furn-d').value);
  const h = parseInt($('furn-h').value);
  const color = $('furn-color').value;
  const f = makeFurniture({ name, w, d, h, color, x: 1, y: 1 });
  state.project.furniture.push(f);
  state.selected = state.project.furniture.length - 1;
  state.project.selected = state.selected;
  state.renderer.draw();
  updateAll();
}

function switchView(v) {
  state.view = v;
  $('view-2d').classList.toggle('hidden', v !== '2d');
  $('view-3d').classList.toggle('hidden', v !== '3d');
  $('btn-view-2d').classList.toggle('active', v === '2d');
  $('btn-view-3d').classList.toggle('active', v === '3d');
  if (v === '3d') render3DView();
}

function render3DView() {
  const rx = parseInt($('rot-x').value);
  const ry = parseInt($('rot-y').value);
  const zoom = parseFloat($('zoom').value);
  render3D($('room3d'), state.project.room, state.project.furniture, rx, ry, zoom);
}

function doSave() {
  state.project.updatedAt = Date.now();
  saveProject(state.project);
  alert('Progetto salvato.');
}

function doNew() {
  if (confirm('Creare un nuovo progetto? Le modifiche non salvate andranno perse.')) {
    state.project = newProject();
    state.selected = null;
    setupCanvas();
    updateAll();
  }
}

function openAuth() {
  const u = currentUser();
  if (u) {
    $('auth-msg').textContent = 'Connesso come ' + u.username;
    $('btn-logout').classList.remove('hidden');
  } else {
    $('auth-msg').textContent = '';
    $('btn-logout').classList.add('hidden');
  }
  $('auth-modal').classList.remove('hidden');
}

async function doLogin() {
  try {
    const u = await login($('auth-user').value, $('auth-pass').value);
    $('auth-msg').textContent = 'Benvenuto, ' + u.username;
    $('btn-logout').classList.remove('hidden');
  } catch (e) { $('auth-msg').textContent = e.message; }
}

async function doRegister() {
  try {
    const u = await register($('auth-user').value, $('auth-pass').value);
    $('auth-msg').textContent = 'Registrato: ' + u.username;
    $('btn-logout').classList.remove('hidden');
  } catch (e) { $('auth-msg').textContent = e.message; }
}

function doLogout() {
  logout();
  $('auth-msg').textContent = 'Disconnesso.';
  $('btn-logout').classList.add('hidden');
}

function updateAll() {
  $('room-area').textContent = roomArea(state.project.room.points).toFixed(2);
  updateFurnList();
  updateWarnings();
  if (state.renderer) state.renderer.draw();
}

function updateFurnList() {
  const ul = $('furn-list');
  ul.innerHTML = '';
  state.project.furniture.forEach((f, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<span>${f.name} (${f.w}x${f.d}x${f.h}cm)</span>`;
    const del = document.createElement('button');
    del.textContent = 'Elimina';
    del.addEventListener('click', () => {
      state.project.furniture.splice(i, 1);
      state.selected = null;
      state.project.selected = null;
      updateAll();
    });
    li.appendChild(del);
    if (i === state.selected) li.style.background = '#fee2e2';
    li.addEventListener('click', (e) => {
      if (e.target.tagName === 'BUTTON') return;
      state.selected = i;
      state.project.selected = i;
      updateFurnList();
      if (state.renderer) state.renderer.draw();
    });
    ul.appendChild(li);
  });
}

function updateWarnings() {
  const box = $('warnings');
  box.innerHTML = '';
  const pts = state.project.room.points;
  const area = roomArea(pts);
  const msgs = [];
  state.project.furniture.forEach(f => {
    const rect = { x: f.x, y: f.y, w: f.w/100, d: f.d/100, rot: f.rot };
    if (!rectInPolygon(rect, pts)) {
      msgs.push({ type: 'err', text: f.name + ': non entra nella stanza.' });
    }
    const overlaps = overlapsDoorWindow(f, state.project.room);
    overlaps.forEach(o => {
      msgs.push({ type: 'warn', text: f.name + ': copre una ' + (o === 'door' ? 'porta' : 'finestra') + '.' });
    });
  });
  // import them lazily? already imported roomArea only. Add imports.
  msgs.unshift({ type: 'ok', text: 'Area stanza: ' + area.toFixed(2) + ' m2' });
  if (msgs.length === 1) msgs.push({ type: 'ok', text: 'Nessun problema rilevato.' });
  msgs.forEach(m => {
    const div = document.createElement('div');
    div.className = m.type;
    div.textContent = m.text;
    box.appendChild(div);
  });
}

init();
