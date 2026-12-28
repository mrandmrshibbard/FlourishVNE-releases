import type { ScriptAPI } from '../../types/scripting';

export interface ScriptTransport {
    send(message: unknown): void;
    onMessage(handler: (message: any) => void): () => void;
}

let transport: ScriptTransport | null = null;
export function setScriptTransport(next: ScriptTransport | null): void { transport = next; }
export const scriptTransport = (): ScriptTransport | null => transport;

export const SCRIPT_REALM_SOURCE = String.raw`function createScriptRealm(send) {
  var pending = new Map(), nextCall = 0;
  function cloneable(value) { try { structuredClone(value); return value; } catch (e) { return String(value); } }
  function makeGame(runId, s) {
    var vars = s.variables, names = s.varNames, rules = s.varRules || {}, byLowerName = {}, unconfirmed = {};
    Object.keys(names).forEach(function (id) { byLowerName[String(names[id]).toLowerCase()] = id; });
    // The game's values of the moment, except for what this script set and the game hasn't answered yet.
    function refresh(callId, now) {
      Object.keys(unconfirmed).forEach(function (id) { if (unconfirmed[id] === callId) delete unconfirmed[id]; });
      Object.keys(now || {}).forEach(function (id) { if (!Object.prototype.hasOwnProperty.call(unconfirmed, id)) vars[id] = now[id]; });
    }
    function call(method, args, changedId) {
      return new Promise(function (resolve, reject) {
        var id = ++nextCall;
        if (changedId !== undefined) unconfirmed[changedId] = id;
        pending.set(id, { resolve: resolve, reject: reject, refresh: refresh });
        send({ type: 'call', runId: runId, id: id, method: method, args: args.map(cloneable) });
      });
    }
    // The value as the variable keeps it (the same rules as valueForVariable in ScriptExecutor.ts).
    function fit(id, value) {
      var r = rules[id], n;
      if (!r || !r.type) return value;
      if (r.type === 'number') {
        n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
        if (!isFinite(n) || r.min > r.max) return undefined;
        if (typeof r.min === 'number') n = Math.max(r.min, n);
        if (typeof r.max === 'number') n = Math.min(r.max, n);
        return n;
      }
      if (r.type === 'boolean') {
        n = typeof value === 'string' ? value.trim().toLowerCase() : value;
        return n === true || n === 1 || n === 'true' || n === '1' ? true : n === false || n === 0 || n === 'false' || n === '0' ? false : undefined;
      }
      return String(value);
    }
    function varId(n) { return Object.prototype.hasOwnProperty.call(names, n) ? n : byLowerName[String(n).toLowerCase()]; }
    function item(n) {
      var items = s.items, lower = String(n).toLowerCase(), i;
      for (i = 0; i < items.length; i++) if (items[i].id === n) return items[i];
      for (i = 0; i < items.length; i++) if (String(items[i].name).toLowerCase() === lower) return items[i];
      return undefined;
    }
    function count(it) { var v = vars[it.countVariableId]; return typeof v === 'number' ? v : (Number(v) || 0); }
    function byName() { var r = {}; Object.keys(vars).forEach(function (id) { r[names[id] || id] = vars[id]; }); return r; }
    function clamp(v, min, max) { return Math.min(Math.max(v, min), max); }
    function lerp(a, b, t) { return a + (b - a) * t; }
    var local = {
      getVariable: function (n) { var id = varId(n); return id === undefined ? undefined : vars[id]; },
      setVariable: function (n, value) {
        var id = varId(n), next = id === undefined ? undefined : fit(id, value);
        if (next !== undefined) vars[id] = next;
        return call('setVariable', [n, value], next === undefined ? undefined : id);
      },
      getAllVariables: byName,
      getVariables: byName,
      getScenes: function () { return s.scenes.slice(); },
      getCharacters: function () { return s.characters.map(function (c) { return { id: c.id, name: c.name }; }); },
      getItemCount: function (n) { var it = item(n); return it ? count(it) : 0; },
      hasItem: function (n) { var it = item(n); return it ? count(it) > 0 : false; },
      getItems: function () { return s.items.map(function (it) { return { id: it.id, name: it.name, count: Number(vars[it.countVariableId]) || 0 }; }); },
      addItem: function (n, amount) {
        if (amount === undefined) amount = 1;
        var it = item(n);
        if (it) { var next = (Number(vars[it.countVariableId]) || 0) + amount; if (it.unique) next = Math.min(1, Math.max(0, next)); vars[it.countVariableId] = next; }
        return call('addItem', [n, amount], it && it.countVariableId);
      },
      removeItem: function (n, amount) {
        if (amount === undefined) amount = 1;
        var it = item(n);
        if (it) vars[it.countVariableId] = Math.max(0, (Number(vars[it.countVariableId]) || 0) - amount);
        return call('removeItem', [n, amount], it && it.countVariableId);
      },
      random: function (min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; },
      clamp: clamp,
      lerp: lerp,
      math: { clamp: clamp, lerp: lerp, randomFloat: function (min, max) { return Math.random() * (max - min) + min; } },
      currentScene: s.currentScene,
      currentSceneId: s.currentSceneId,
      args: s.args
    };
    var game = {};
    s.methods.forEach(function (m) { game[m] = function () { return call(m, Array.prototype.slice.call(arguments)); }; });
    Object.keys(local).forEach(function (k) { game[k] = local[k]; });
    return game;
  }
  return {
    receive: function (msg) {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'reply') {
        var p = pending.get(msg.id);
        if (!p) return;
        pending.delete(msg.id);
        p.refresh(msg.id, msg.variables);
        if (msg.ok) p.resolve(msg.value); else p.reject(new Error(msg.error));
        return;
      }
      if (msg.type !== 'run') return;
      var runId = msg.runId, game = makeGame(runId, msg.snapshot);
      var body = '"use strict";\n' + msg.blocked.map(function (n) { return 'var ' + n + ' = undefined;'; }).join('\n')
        + '\nreturn (async () => {\n' + msg.code + '\n})();';
      Promise.resolve().then(function () { return new Function('game', body)(game); }).then(
        function (value) { send({ type: 'done', runId: runId, ok: true, value: cloneable(value) }); },
        function (error) { send({ type: 'done', runId: runId, ok: false, error: (error && error.message) || String(error), stack: error && error.stack }); });
    }
  };
}`;

export interface ScriptSnapshot {
    variables: Record<string, string | number | boolean>;
    varNames: Record<string, string>;
    varRules: Record<string, { type?: string; min?: number; max?: number }>;
    scenes: string[];
    characters: { id: string; name: string }[];
    items: { id: string; name: string; countVariableId: string; unique?: boolean }[];
    currentScene: string;
    currentSceneId: string;
    args: Record<string, string | number | boolean>;
    methods: string[];
}

const cloneable = (value: unknown) => { try { structuredClone(value); return value; } catch { return undefined; } };

export function runScriptIsolated(
    via: ScriptTransport, code: string, blocked: string[], gameAPI: ScriptAPI, snapshot: ScriptSnapshot,
    variablesNow: () => ScriptSnapshot['variables'],
): Promise<{ ok: boolean; value?: unknown; error?: string; stack?: string }> {
    const runId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    return new Promise(resolve => {
        const off = via.onMessage(async message => {
            if (!message || message.runId !== runId) return;
            if (message.type === 'done') { off(); resolve(message); return; }
            if (message.type !== 'call') return;
            try {
                const method = Object.prototype.hasOwnProperty.call(gameAPI, message.method) ? (gameAPI as any)[message.method] : undefined;
                if (typeof method !== 'function') throw new Error(`game.${String(message.method)} isn't available.`);
                const value = await method(...(Array.isArray(message.args) ? message.args : []));
                via.send({ type: 'reply', runId, id: message.id, ok: true, value: cloneable(value), variables: variablesNow() });
            } catch (error: any) {
                via.send({ type: 'reply', runId, id: message.id, ok: false, error: error?.message || String(error), variables: variablesNow() });
            }
        });
        via.send({ type: 'run', runId, code, blocked, snapshot });
    });
}
