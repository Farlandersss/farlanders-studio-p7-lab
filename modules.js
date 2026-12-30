export const STATUSES = ['inactive', 'active', 'completed', 'failed'];
export const copy = (x) => structuredClone(x);
const obj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const text = (x, max = 160, empty = false) => typeof x === 'string' && x.length <= max && (empty || x.trim().length > 0);
const id = (x) => typeof x === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(x) && !['constructor', 'prototype'].includes(x);
const arr = (x, max) => Array.isArray(x) && x.length <= max;
const integer = (x, min, max) => Number.isSafeInteger(x) && x >= min && x <= max;
const coord = (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 100;
function check(ok, msg) { if (!ok)
    throw Error(msg); }
function ids(xs, kind) { const set = new Set(); for (const x of xs) {
    check(obj(x) && id(x.id) && !set.has(x.id), kind + ' ID 无效或重复');
    set.add(x.id);
} return set; }
export function validateModule(m) {
    check(obj(m) && m.format === 'farlanders-module' && (m.schema === 1 || m.schema === 2) && id(m.id) && text(m.version, 32) && text(m.title) && text(m.author) && text(m.description, 4000, true) && text(m.world, 10000, true), '模组格式或基础信息无效');
    check(arr(m.scenes, 100) && m.scenes.length > 0 && arr(m.npcs, 200) && arr(m.quests, 200) && arr(m.flags, 200), '模组数量超限或缺少场景');
    const scenes = ids(m.scenes, '场景'), npcs = ids(m.npcs, 'NPC'), quests = ids(m.quests, '任务'), flags = ids(m.flags, '标记');
    check(scenes.has(m.start), '起始场景不存在');
    for (const n of m.npcs)
        check(text(n.name) && text(n.description, 4000, true), 'NPC 信息无效');
    for (const q of m.quests)
        check(text(q.title) && text(q.description, 4000, true), '任务信息无效');
    for (const f of m.flags)
        check(text(f.label) && typeof f.initial === 'boolean', '标记信息无效');
    const validOp = (op) => obj(op) && ((op.kind === 'flag' && flags.has(op.id) && typeof op.value === 'boolean') || (op.kind === 'quest' && quests.has(op.id) && STATUSES.includes(op.value)));
    check(m.schema === 2 ? m.sandbox !== undefined : m.sandbox === undefined, '沙盒模组须使用 schema 2');
    if (m.sandbox !== undefined) {
        check(obj(m.sandbox) && arr(m.sandbox.events, 100) && arr(m.sandbox.secrets, 100), '沙盒数据无效');
        ids(m.sandbox.events, '时间事件');
        ids(m.sandbox.secrets, '秘密');
        for (const e of m.sandbox.events)
            check(integer(e.at, 0, 2880000) && text(e.text, 2000) && arr(e.conditions, 30) && e.conditions.every(validOp) && arr(e.effects, 30) && e.effects.every((op) => validOp(op) && op.kind === 'flag'), '时间事件无效：' + e.id);
        for (const k of m.sandbox.secrets)
            check(text(k.text, 2000) && arr(k.conditions, 30) && k.conditions.length > 0 && k.conditions.every(validOp), '秘密条件无效：' + k.id);
    }
    for (const s of m.scenes) {
        check(text(s.title) && text(s.location) && text(s.text, 10000, true) && coord(s.x) && coord(s.y) && arr(s.npcs, 200) && s.npcs.every((n) => npcs.has(n)) && new Set(s.npcs).size === s.npcs.length && arr(s.choices, 50), '场景信息无效：' + s.id);
        ids(s.choices, '选项');
        for (const c of s.choices) {
            check(text(c.label) && scenes.has(c.to) && text(c.result, 4000, true) && arr(c.conditions, 30) && arr(c.effects, 30), '选项无效或目标场景不存在：' + c.id);
            check(c.minutes === undefined || (m.schema === 2 && integer(c.minutes, 0, 1440)), '行动耗时无效：' + c.id);
            for (const op of [...c.conditions, ...c.effects])
                check(validOp(op), '条件或效果引用无效：' + c.id);
        }
    }
}
export function newModule() { return { format: 'farlanders-module', schema: 1, id: 'module-' + crypto.randomUUID(), version: '1.0.0', title: '新模组', author: '匿名作者', description: '', world: '', start: 'start', flags: [], quests: [], npcs: [], scenes: [{ id: 'start', title: '开端', location: '未命名地点', text: '', x: 50, y: 50, npcs: [], choices: [] }] }; }
export function newAdventure(m) { validateModule(m); return { definition: copy(m), history: [] }; }
function initial(m) { const p = { sceneId: m.start, flags: Object.fromEntries(m.flags.map(x => [x.id, x.initial])), quests: Object.fromEntries(m.quests.map(x => [x.id, 'inactive'])), visited: [m.start], lastResult: '', minutes: 0, fired: [], revealed: [] }; settle(m, p); return p; }
function meets(p, conditions) { return conditions.every(x => x.kind === 'flag' ? p.flags[x.id] === x.value : p.quests[x.id] === x.value); }
export function enabled(p, c) { return meets(p, c.conditions); }
// Deterministic fixed point: overdue eligible events fire once, in time then declaration order.
function settle(m, p) {
    const events = (m.sandbox?.events ?? []).slice().sort((a, b) => a.at - b.at);
    let changed = true;
    while (changed) {
        changed = false;
        for (const e of events) {
            if (e.at > p.minutes || p.fired.includes(e.id) || !meets(p, e.conditions))
                continue;
            p.fired.push(e.id);
            for (const effect of e.effects)
                p.flags[effect.id] = effect.value;
            changed = true;
        }
    }
    for (const k of m.sandbox?.secrets ?? []) {
        if (!p.revealed.includes(k.id) && meets(p, k.conditions))
            p.revealed.push(k.id);
    }
}
export function publicSandbox(m, p) { return { minutes: p.minutes, events: p.fired.slice(-5).map(id => m.sandbox.events.find(e => e.id === id).text), revealed: p.revealed.map(id => m.sandbox.secrets.find(e => e.id === id).text) }; }
const transitions = { inactive: ['inactive', 'active'], active: ['active', 'completed', 'failed'], completed: ['completed'], failed: ['failed'] };
function reduce(m, p, choiceId) {
    const s = m.scenes.find(x => x.id === p.sceneId);
    const c = s.choices.find(x => x.id === choiceId);
    check(c && enabled(p, c), '当前选项不可用或条件未满足');
    const n = copy(p);
    for (const e of c.effects) {
        if (e.kind === 'flag')
            n.flags[e.id] = e.value;
        else {
            check(transitions[n.quests[e.id]].includes(e.value), '非法任务状态转换：' + e.id);
            n.quests[e.id] = e.value;
        }
    }
    n.sceneId = c.to;
    if (!n.visited.includes(c.to))
        n.visited.push(c.to);
    n.lastResult = c.result;
    // Fire events during travel before applying arrival effects is intentionally not supported: the action is atomic.
    n.minutes += c.minutes ?? 0;
    settle(m, n);
    return n;
}
export function evaluateAdventure(a) {
    check(obj(a) && arr(a.history, 2000), '模组进度无效或超过 2000 步');
    validateModule(a.definition);
    let p = initial(a.definition);
    for (const e of a.history) {
        check(obj(e) && e.sceneId === p.sceneId && id(e.choiceId) && text(e.at, 64) && Number.isFinite(Date.parse(e.at)), '历史事件顺序无效');
        p = reduce(a.definition, p, e.choiceId);
    }
    return p;
}
export function advanceAdventure(a, choiceId) {
    const p = evaluateAdventure(a);
    check(a.history.length < 2000, '已达到 2000 步存档限制');
    reduce(a.definition, p, choiceId);
    const n = copy(a);
    n.history.push({ sceneId: p.sceneId, choiceId, at: new Date().toISOString() });
    return n;
}
// Structural diagnostics only: conditions may still make a structurally reachable scene inaccessible.
export function diagnoseModule(m) {
    validateModule(m);
    const visited = new Set(), pending = [m.start];
    while (pending.length) {
        const i = pending.pop();
        if (visited.has(i))
            continue;
        visited.add(i);
        for (const c of m.scenes.find(s => s.id === i).choices)
            pending.push(c.to);
    }
    const unreachable = m.scenes.filter(s => !visited.has(s.id));
    const warnings = [];
    if (unreachable.length)
        warnings.push('存在 ' + unreachable.length + ' 个从起点无法到达的场景：' + unreachable.map(s => s.title).join('、'));
    if (!m.scenes.some(s => visited.has(s.id) && s.choices.length === 0))
        warnings.push('从起点没有可达的结局场景（循环故事可忽略）');
    return warnings;
}
