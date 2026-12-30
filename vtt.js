import { applyPlay, randomDie } from './play.js';
const int = (v, l, h) => Number.isSafeInteger(v) && v >= l && v <= h;
const obj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const str = (x) => typeof x === 'string' && x.length > 0 && x.length <= 160;
const exact = (x, keys) => obj(x) && Object.keys(x).length === keys.length && keys.every(k => Object.hasOwn(x, k));
function need(v, m) { if (!v)
    throw Error(m); }
const key = (c) => c.x + ',' + c.y;
const same = (a, b) => a.x === b.x && a.y === b.y;
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
function validCell(p, g) { return exact(p, ['x', 'y']) && int(p.x, 0, g.width - 1) && int(p.y, 0, g.height - 1); }
function validAttack(p) { return exact(p, ['bonus', 'count', 'sides', 'damageBonus']) && int(p.bonus, -20, 40) && int(p.count, 1, 20) && [4, 6, 8, 10, 12, 20].includes(p.sides) && int(p.damageBonus, -20, 40); }
function validateGrid(g) {
    need(obj(g) && str(g.id) && str(g.title) && int(g.width, 2, 40) && int(g.height, 2, 40) && g.feetPerCell === 5 && Array.isArray(g.blocked) && g.blocked.length <= 1600, '地图格式无效');
    need(g.blocked.every((p) => validCell(p, g)) && new Set(g.blocked.map(key)).size === g.blocked.length, '阻挡格无效');
}
function turn(c) { const b = c.play?.combat; need(b, '没有进行中的战斗'); return b.order[b.index].id; }
function hp(c, id) { return c.play?.combat?.enemies.find(e => e.id === id)?.hp ?? c.characters.find(h => h.id === id)?.currentHP ?? null; }
function verifyToken(t, g) { return obj(t) && str(t.id) && str(t.name) && ['hero', 'enemy'].includes(t.side) && validCell(t.cell, g) && !g.blocked.some(x => same(x, t.cell)) && int(t.speed, 0, 120) && validAttack(t.attack) && int(t.maxHP, 1, 9999) && int(t.hp, 0, t.maxHP); }
export function validateVtt(c) {
    const v = c.vtt;
    if (v === undefined)
        return;
    need(obj(v) && v.schema === 1 && str(v.id) && int(v.seq, 0, 100000) && ['active', 'victory', 'defeat', 'aborted'].includes(v.status) && str(v.turn) && int(v.used, 0, 120) && Array.isArray(v.tokens) && v.tokens.length >= 2 && v.tokens.length <= 51 && Array.isArray(v.log) && v.log.length <= 10000 && v.log.every(x => typeof x === 'string' && x.length <= 2000), 'VTT 存档无效');
    validateGrid(v.grid);
    need(v.tokens.every(t => verifyToken(t, v.grid)) && new Set(v.tokens.map(t => t.id)).size === v.tokens.length && new Set(v.tokens.filter(t => t.hp > 0).map(t => key(t.cell))).size === v.tokens.filter(t => t.hp > 0).length, '棋子位置或属性无效');
    need(v.tokens.filter(t => t.side === 'hero').length === 1 && v.tokens.some(t => t.side === 'enemy') && v.tokens.some(t => t.id === v.turn), '遭遇参照无效');
    if (v.status === 'active') {
        const b = c.play?.combat;
        need(b && turn(c) === v.turn && b.order.length === v.tokens.length && b.order.every(t => v.tokens.some(x => x.id === t.id)), '棋盘与战斗回合不同步');
        for (const t of v.tokens)
            need(hp(c, t.id) === t.hp && (t.side === 'hero' ? c.characters.some(h => h.id === t.id) : b.enemies.some(e => e.id === t.id)), '棋盘与战斗生命值不同步');
        need(v.used <= (v.tokens.find(t => t.id === v.turn)?.speed ?? 0), '移动预算无效');
    }
}
export function demoSpec(heroId) { return { grid: { id: 'riverglass-workshop', title: '荒弃工坊 · 原创训练遭遇', width: 10, height: 8, feetPerCell: 5, blocked: [{ x: 4, y: 0 }, { x: 4, y: 1 }, { x: 4, y: 2 }, { x: 4, y: 4 }, { x: 4, y: 5 }, { x: 4, y: 6 }] }, heroes: [{ id: heroId, cell: { x: 1, y: 3 } }], enemies: [{ name: '失控木偶', hp: 9, ac: 12, initiative: 0, cell: { x: 7, y: 3 }, speed: 20, attack: { bonus: 3, count: 1, sides: 4, damageBonus: 1 } }] }; }
export function beginEncounter(c, spec, snaps, roll = randomDie) {
    need(!c.play?.combat && c.vtt?.status !== 'active', '已有战斗');
    validateGrid(spec.grid);
    need(Array.isArray(spec.heroes) && spec.heroes.length === 1 && Array.isArray(spec.enemies) && spec.enemies.length >= 1 && spec.enemies.length <= 20, 'P7 暂支持单英雄与 1–20 个敌人');
    const h = c.characters.find(h => h.id === spec.heroes[0].id), s = h && snaps[h.id];
    need(h && h.engine === 'wasm' && s && s.level === h.build.levels.length && int(s.speed?.walk, 5, 120) && int(s.proficiency_bonus, 2, 6) && int(s.abilities?.[0]?.modifier, -5, 10) && int(s.hit_points, 1, 9999), '需要有效 WASM 角色快照（先完成种族选择，使步行速度大于零）');
    need(spec.enemies.every(e => obj(e) && str(e.name) && int(e.hp, 1, 9999) && int(e.ac, 1, 40) && int(e.initiative, -20, 40) && int(e.speed, 0, 120) && validCell(e.cell, spec.grid) && validAttack(e.attack)), '敌人模板无效');
    const cells = [spec.heroes[0].cell, ...spec.enemies.map(e => e.cell)];
    need(cells.every(p => validCell(p, spec.grid) && !spec.grid.blocked.some(b => same(b, p))) && new Set(cells.map(key)).size === cells.length, '起始位置无效');
    const n = applyPlay(c, { type: 'start', heroes: [h.id], enemies: spec.enemies.map(({ name, hp, ac, initiative }) => ({ name, hp, ac, initiative })) }, snaps, roll);
    const b = n.play.combat;
    const mod = s.abilities[0].modifier;
    // Explicit training weapon profile, not auto equip: assumed proficient, 1d6 + STR.
    const tokens = [{ id: h.id, name: h.name, side: 'hero', cell: spec.heroes[0].cell, speed: s.speed.walk, attack: { bonus: mod + s.proficiency_bonus, count: 1, sides: 6, damageBonus: mod }, hp: h.currentHP, maxHP: s.hit_points }, ...b.enemies.map((e, i) => ({ id: e.id, name: e.name, side: 'enemy', cell: spec.enemies[i].cell, speed: spec.enemies[i].speed, attack: spec.enemies[i].attack, hp: e.hp, maxHP: e.maxHP }))];
    n.vtt = { schema: 1, id: crypto.randomUUID(), seq: 0, grid: structuredClone(spec.grid), tokens: structuredClone(tokens), used: 0, status: 'active', turn: turn(n), log: ['开始遭遇；训练武器已明确指定（1d6+力量，假定熟练）。'] };
    validateVtt(n);
    return n;
}
// Four-direction shortest path; blocked terrain and occupied living cells are impassable.
export function path(v, actor, to) {
    const a = v.tokens.find(t => t.id === actor);
    if (!a || !validCell(to, v.grid))
        return null;
    const blocked = new Set([...v.grid.blocked.map(key), ...v.tokens.filter(t => t.id !== actor && t.hp > 0).map(t => key(t.cell))]);
    if (blocked.has(key(to)))
        return null;
    const pending = [a.cell], prev = new Map([[key(a.cell), null]]);
    for (let i = 0; i < pending.length; i++) {
        const p = pending[i];
        if (same(p, to)) {
            const out = [];
            let cur = p;
            while (cur) {
                out.unshift(cur);
                cur = prev.get(key(cur)) ?? null;
            }
            return out;
        }
        for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
            const q = { x: p.x + dx, y: p.y + dy }, k = key(q);
            if (validCell(q, v.grid) && !blocked.has(k) && !prev.has(k)) {
                prev.set(k, p);
                pending.push(q);
            }
        }
    }
    return null;
}
export function envelope(c, command) { need(c.vtt, '没有棋盘'); return { protocol: 'farlanders-vtt/1', campaignId: c.id, revision: c.revision, encounterId: c.vtt.id, seq: c.vtt.seq, command }; }
export function parseEnvelope(c, raw) {
    let p = raw;
    if (typeof raw === 'string') {
        need(raw.length <= 4096, '命令过大');
        let s = raw.trim();
        if (s.startsWith('```'))
            s = s.replace(/^```(?:json)?\s*\n/, '').replace(/\n```$/, '');
        try {
            p = JSON.parse(s);
        }
        catch {
            throw Error('命令不是 JSON');
        }
    }
    const v = c.vtt;
    need(v?.status === 'active', '没有进行中的地图遭遇');
    need(exact(p, ['protocol', 'campaignId', 'revision', 'encounterId', 'seq', 'command']) && p.protocol === 'farlanders-vtt/1' && p.campaignId === c.id && p.revision === c.revision && p.encounterId === v.id && p.seq === v.seq, '命令过期、跨战役或协议不匹配');
    const a = p.command;
    need(obj(a) && str(a.actor), '命令无效');
    if (a.type === 'move')
        need(exact(a, ['type', 'actor', 'to']) && validCell(a.to, v.grid), '移动命令无效');
    else if (a.type === 'attack')
        need(exact(a, ['type', 'actor', 'target']) && str(a.target), '攻击命令无效');
    else
        need(a.type === 'endTurn' && exact(a, ['type', 'actor']), '动作未授权');
    return p;
}
export function applyVtt(c, raw, role, snaps, roll = randomDie) {
    validateVtt(c);
    const req = parseEnvelope(c, raw), a = req.command, v = c.vtt, t = v.tokens.find(x => x.id === a.actor);
    need(t && t.hp > 0 && t.id === v.turn, '不是存活单位的当前回合');
    need((role === 'player' && t.side === 'hero') || (role === 'dm' && t.side === 'enemy'), '角色操作权限不匹配');
    let n = structuredClone(c), w = n.vtt;
    if (a.type === 'move') {
        const route = path(v, t.id, a.to);
        need(route && route.length > 1, '路线不存在或无需移动');
        const cost = (route.length - 1) * 5;
        need(w.used + cost <= t.speed, '超过本回合剩余移动');
        w.tokens.find(x => x.id === t.id).cell = structuredClone(a.to);
        w.used += cost;
        w.log.push(t.name + ' 移动 ' + cost + ' 尺至 ' + key(a.to));
    }
    else if (a.type === 'attack') {
        const target = v.tokens.find(x => x.id === a.target);
        need(target && target.side !== t.side && target.hp > 0 && dist(t.cell, target.cell) === 1, '近战目标无效或超出 5 尺');
        n = applyPlay(n, { type: 'attack', actor: t.id, target: target.id, mode: 'normal', ...t.attack }, snaps, roll);
        w = n.vtt;
        w.log.push(n.play.events.at(-1).text);
    }
    else {
        do {
            n = applyPlay(n, { type: 'next' }, snaps, roll);
        } while (hp(n, turn(n)) === 0);
        w = n.vtt;
        w.used = 0;
        w.turn = turn(n);
        w.log.push(n.play.events.at(-1).text);
    }
    for (const x of w.tokens) {
        const v = hp(n, x.id);
        need(v !== null, '战斗数据缺失');
        x.hp = v;
    }
    const outcome = w.tokens.every(x => x.side !== 'enemy' || x.hp === 0) ? 'victory' : w.tokens.every(x => x.side !== 'hero' || x.hp === 0) ? 'defeat' : null;
    if (outcome) {
        w.status = outcome;
        w.log.push(outcome === 'victory' ? '遭遇胜利' : '英雄失去行动能力；停止本实验遭遇（死亡豁免仍由原战斗面板人工处理）');
        n = applyPlay(n, { type: 'end' }, snaps, roll);
        w = n.vtt;
    }
    w.seq++;
    validateVtt(n);
    return n;
}
export function abortEncounter(c, snaps) { validateVtt(c); need(c.vtt?.status === 'active', '没有进行中的遭遇'); const n = applyPlay(c, { type: 'end' }, snaps); n.vtt.status = 'aborted'; n.vtt.seq++; n.vtt.log.push('用户中止遭遇'); validateVtt(n); return n; }
export function boardSnapshot(c) { validateVtt(c); need(c.vtt, '没有棋盘'); const { id, seq, grid, tokens, status, turn: active, used } = c.vtt; return { protocol: 'farlanders-board/1', campaignId: c.id, revision: c.revision, encounterId: id, seq, grid: structuredClone(grid), tokens: tokens.map(({ id, name, side, cell, hp, maxHP, speed }) => ({ id, name, side, cell, hp, maxHP, speed })), status, active, used, acted: c.play?.combat?.action ?? false }; }
export function dmBoardPrompt(c) { const b = boardSnapshot(c); need(b.status === 'active' && b.tokens.find(t => t.id === b.active)?.side === 'enemy', '只有敌人回合可请求 AI'); return '扮演敌人；仅提出一个动作，不自己掷骰、修改HP或编造结果。四方向移动，每格5尺，不能穿越墙和活棋子。攻击仅相邻敌对棋子。只输出以下同结构JSON（保留标识与版本），command 为 move {type,actor,to:{x,y}} / attack {type,actor,target} / endTurn {type,actor}。\n战况：' + JSON.stringify(b) + '\n响应模板：' + JSON.stringify(envelope(c, { type: 'endTurn', actor: b.active })); }
