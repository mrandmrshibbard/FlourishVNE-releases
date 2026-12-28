const { randomUUID } = require('node:crypto');
function equal(a, b) {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && a.length !== b.length) return false;
  const left = Object.keys(a), right = Object.keys(b);
  return left.length === right.length && left.every((key, index) => key === right[index] && equal(a[key], b[key]));
}
const own = (v, key) => v != null && Object.prototype.hasOwnProperty.call(v, key);
const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const slot = (v, key) => own(v, key) ? { exists: true, value: v[key] } : { exists: false };
const put = (target, key, value) => {
  if (value.exists) Object.defineProperty(target, key, { value: value.value, enumerable: true, writable: true, configurable: true });
  else delete target[key];
};

function merge(base, incoming, current, path, conflicts, force) {
  if (equal(base, incoming) || equal(incoming, current)) return current;
  if (equal(base, current)) return incoming;
  if (base.exists && incoming.exists && current.exists && record(base.value) && record(incoming.value) && record(current.value)) {
    const baseKeys = Object.keys(base.value), incomingKeys = Object.keys(incoming.value), currentKeys = Object.keys(current.value);
    const incomingOrderChanged = !equal(baseKeys, incomingKeys);
    if (incomingOrderChanged && !equal(baseKeys, currentKeys) && !equal(incomingKeys, currentKeys)) {
      conflicts.push(path);
      if (!force) return current;
    }
    const result = { ...current.value };
    for (const key of new Set([...Object.keys(base.value), ...Object.keys(incoming.value)])) {
      put(result, key, merge(slot(base.value, key), slot(incoming.value, key), slot(current.value, key), [...path, key], conflicts, force));
    }
    if (incomingOrderChanged) {
      const ordered = {};
      for (const key of new Set([...incomingKeys, ...Object.keys(result)])) {
        if (own(result, key)) put(ordered, key, slot(result, key));
      }
      return { exists: true, value: ordered };
    }
    return { exists: true, value: result };
  }
  conflicts.push(path);
  return force ? incoming : current;
}

function apply(project, changes, force = false) {
  const next = { ...project }, conflicts = [];
  for (const change of changes) {
    const [key, id] = change.path;
    if (change.path.length === 1) put(next, key, merge(change.before, change.after, slot(project, key), change.path, conflicts, force));
    else {
      const collection = record(next[key]) ? { ...next[key] } : {};
      put(collection, id, merge(change.before, change.after, slot(project[key], id), change.path, conflicts, force));
      Object.defineProperty(next, key, { value: collection, enumerable: true, writable: true, configurable: true });
    }
  }
  return { project: next, conflicts };
}

function createProjectSession() {
  let state = null, nextConflict = 0;
  const members = new Map();
  const frame = () => state && ({ sessionId: state.id, sequence: state.sequence, revision: state.revision, ownerClientId: state.clientId,
    project: state.project, isDirty: state.conflicts.length > 0 || !equal(state.project, state.savedProject), canUndo: state.past.length > 0,
    canRedo: state.future.length > 0, conflicts: state.conflicts });
  function commit(project, owner, key, normalize = false, windowMs) {
    if (equal(project, state.project)) return;
    const now = Date.now();
    const within = Number.isFinite(windowMs) ? Math.min(2000, Math.max(0, windowMs)) : 300;
    if (normalize) {
      if (equal(state.project, state.savedProject)) state.savedProject = project;
    } else {
      if (!(key && state.group?.key === key && state.group.owner === owner && now - state.group.time < within)) {
        state.past = [...state.past.slice(-19), state.project];
      }
      state.future = [];
    }
    state.group = normalize ? null : { owner, key, time: now };
    state.project = project; state.revision++;
  }
  function request(owner, message, isMain = false, author = 'Another window') {
    if (message.op === 'join') {
      if (!message.project?.id || !message.clientId) throw Error('Missing project session identity');
      if (isMain && (!state || state.owner !== owner || state.clientId !== message.clientId)) {
        const othersOpen = [...members.keys()].some(member => member !== owner);
        if (state && state.project.id === message.project.id && othersOpen && frame().isDirty) {
          state.owner = owner; state.clientId = message.clientId; state.group = null;
          members.set(owner, message.clientId);
          return frame();
        }
        state = { id: randomUUID(), owner, clientId: message.clientId, sequence: 0, revision: 0,
          project: message.project, savedProject: message.project, past: [], future: [], conflicts: [], group: null };
        members.clear();
      }
      if (!state || state.project.id !== message.project.id) throw Error('Open this project in the main window first.');
      members.set(owner, message.clientId);
      return frame();
    }
    if (!state || message.sessionId !== state.id || members.get(owner) !== message.clientId) throw Error('This project session has ended. Reopen this panel from the main window.');
    if (message.op === 'read') return frame();
    if (message.op === 'edit') {
      const changes = message.changes;
      if (!Array.isArray(changes) || changes.some(c => !Array.isArray(c.path) || c.path.length < 1 || c.path.length > 2 || c.path.some(k => typeof k !== 'string') || c.path[0] === 'id' || typeof c.before?.exists !== 'boolean' || typeof c.after?.exists !== 'boolean')) throw Error('Invalid project edit');
      const next = apply(state.project, changes);
      const staleTransaction = message.revision !== state.revision && /^(DELETE_|SET_PROJECT|UPDATE_PROJECT$|APPLY_PROJECT_TRANSACTION$)/.test(message.action || '');
      if (next.conflicts.length || staleTransaction) {
        state.group = null;
        state.conflicts = [...state.conflicts, { id: ++nextConflict, author, paths: next.conflicts.length ? next.conflicts : changes.map(c => c.path), changes }];
      } else commit(next.project, owner, message.key, message.normalize === true, message.windowMs);
    } else if (message.op === 'resolve') {
      const conflict = state.conflicts.find(c => c.id === message.conflictId);
      if (!conflict) return frame();
      if (message.choice !== 'current' && message.choice !== 'incoming') throw Error('Choose a conflict resolution');
      if (message.choice === 'incoming') commit(apply(state.project, conflict.changes, true).project, owner, null);
      state.conflicts = state.conflicts.filter(c => c.id !== conflict.id); state.group = null;
    } else if (message.op === 'undo' || message.op === 'redo') {
      if (state.conflicts.length) return frame();
      const undo = message.op === 'undo', from = undo ? state.past : state.future;
      if (!from.length) return frame();
      if (undo) { state.future = [state.project, ...state.future]; state.project = state.past.at(-1); state.past = state.past.slice(0, -1); }
      else { state.past = [...state.past, state.project]; state.project = state.future[0]; state.future = state.future.slice(1); }
      state.group = null; state.revision++;
    } else if (message.op === 'saved') {
      if (message.project?.id !== state.project.id) throw Error('Saved project does not match this session');
      state.savedProject = message.project; state.group = null;
    } else throw Error('Unknown project session operation');
    state.sequence++;
    return frame();
  }
  return { request, frame, hasMember: owner => members.has(owner), disconnect(owner) { members.delete(owner); if (state?.owner === owner) { state = null; members.clear(); } } };
}
const collections = new Set(['scenes', 'variables', 'characters', 'uiScreens', 'images', 'backgrounds', 'videos', 'audio', 'fonts', 'commonEvents']);
function entryChangesPreserveOrder(before, after) {
  const previous = Object.keys(before), next = Object.keys(after);
  const oldKeys = new Set(previous), newKeys = new Set(next);
  const replayed = [...previous.filter(id => newKeys.has(id)), ...next.filter(id => !oldKeys.has(id))];
  return equal(replayed, next);
}
function projectDelta(before, after) {
  const changes = [];
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (equal(slot(before, key), slot(after, key))) continue;
    if (collections.has(key) && record(before[key]) && record(after[key]) && entryChangesPreserveOrder(before[key], after[key])) {
      for (const id of new Set([...Object.keys(before[key]), ...Object.keys(after[key])])) {
        if (!equal(slot(before[key], id), slot(after[key], id))) changes.push({ path: [key, id], after: slot(after[key], id) });
      }
    } else changes.push({ path: [key], after: slot(after, key) });
  }
  return changes;
}
module.exports = { createProjectSession, projectDelta, applyProjectChanges:apply };
