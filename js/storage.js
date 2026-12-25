const KEY = 'stanza3d_projects';
const CURRENT = 'stanza3d_current';

export function listProjects() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; }
}

export function saveProject(project) {
  const list = listProjects();
  const idx = list.findIndex(p => p.id === project.id);
  if (idx >= 0) list[idx] = project; else list.push(project);
  localStorage.setItem(KEY, JSON.stringify(list));
  localStorage.setItem(CURRENT, project.id);
}

export function loadProject(id) {
  const list = listProjects();
  return list.find(p => p.id === id) || null;
}

export function loadCurrent() {
  const id = localStorage.getItem(CURRENT);
  if (!id) return null;
  return loadProject(id);
}

export function newProject() {
  return {
    id: 'p_' + Date.now(),
    name: 'Nuovo progetto',
    room: { points: [{x:0,y:0},{x:4,y:0},{x:4,y:3},{x:0,y:3}], doors: [], windows: [] },
    furniture: [],
    updatedAt: Date.now()
  };
}

export function deleteProject(id) {
  const list = listProjects().filter(p => p.id !== id);
  localStorage.setItem(KEY, JSON.stringify(list));
}
