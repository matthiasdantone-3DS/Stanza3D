const USERS_KEY = 'stanza3d_users';
const SESSION_KEY = 'stanza3d_session';

function loadUsers() {
  try { return JSON.parse(localStorage.getItem(USERS_KEY) || '{}'); } catch (e) { return {}; }
}
function saveUsers(u) { localStorage.setItem(USERS_KEY, JSON.stringify(u)); }

// Try bcrypt (global from CDN), fallback to PBKDF2 via Web Crypto
async function hashPassword(password, salt) {
  if (window.dcodeIO && window.dcodeIO.bcrypt) {
    const bcrypt = window.dcodeIO.bcrypt;
    if (!salt) salt = bcrypt.genSaltSync(10);
    const hash = bcrypt.hashSync(password, salt);
    return { hash, salt, algo: 'bcrypt' };
  }
  // Fallback PBKDF2
  const enc = new TextEncoder();
  const s = salt || crypto.randomUUID();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(s), iterations: 200000, hash: 'SHA-256' }, keyMaterial, 256);
  const hash = btoa(String.fromCharCode(...new Uint8Array(bits)));
  return { hash, salt: s, algo: 'pbkdf2' };
}

async function verifyPassword(password, stored) {
  if (stored.algo === 'bcrypt' && window.dcodeIO && window.dcodeIO.bcrypt) {
    return window.dcodeIO.bcrypt.compareSync(password, stored.hash);
  }
  const { hash } = await hashPassword(password, stored.salt);
  return hash === stored.hash;
}

export function currentUser() {
  const u = localStorage.getItem(SESSION_KEY);
  return u ? JSON.parse(u) : null;
}

export async function register(username, password) {
  if (!username || !password) throw new Error('Compila tutti i campi');
  const users = loadUsers();
  if (users[username]) throw new Error('Utente gia esistente');
  const { hash, salt, algo } = await hashPassword(password);
  users[username] = { username, hash, salt, algo, createdAt: Date.now() };
  saveUsers(users);
  localStorage.setItem(SESSION_KEY, JSON.stringify({ username }));
  return { username };
}

export async function login(username, password) {
  const users = loadUsers();
  const u = users[username];
  if (!u) throw new Error('Utente non trovato');
  const ok = await verifyPassword(password, u);
  if (!ok) throw new Error('Password errata');
  localStorage.setItem(SESSION_KEY, JSON.stringify({ username }));
  return { username };
}

export function logout() {
  localStorage.removeItem(SESSION_KEY);
}
