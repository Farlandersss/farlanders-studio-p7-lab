const fail = (s) => { throw Error(s); };
const int = (v, l, h) => Number.isSafeInteger(v) && Number(v) >= l && Number(v) <= h;
const obj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const name = (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 160;
const hitDie = { Barbarian: 12, Bard: 8, Cleric: 8, Druid: 8, Fighter: 10, Monk: 8, Paladin: 10, Ranger: 10, Rogue: 8, Sorcerer: 6, Warlock: 8, Wizard: 6 };
const fresh = () => ({ slots: Array(9).fill(0), pact: 0, dice: {}, death: { success: 0, failure: 0, dead: false }, items: [] });
const uuid = () => crypto.randomUUID();
export function validatePlay(p, c) {
    if (!obj(p) || p.version !== 1 || !obj(p.heroes) || !Array.isArray(p.events) || p.events.length > 10000)
        fail('游戏状态无效');
    for (const [id, r] of Object.entries(p.heroes)) {
        if (!c.characters.some(h => h.id === id) || !obj(r) || !Array.isArray(r.slots) || r.slots.length !== 9 || !r.slots.every((v) => int(v, 0, 99)) || !int(r.pact, 0, 99) || !obj(r.dice) || Object.entries(r.dice).some(([k, v]) => !Object.hasOwn(hitDie, k) || !int(v, 0, 20)) || !obj(r.death) || !int(r.death.success, 0, 3) || !int(r.death.failure, 0, 3) || typeof r.death.dead !== 'boolean' || (r.death.dead !== (r.death.failure === 3)) || !Array.isArray(r.items) || r.items.length > 500 || r.items.some((i) => !obj(i) || !name(i.id) || !name(i.name) || !int(i.quantity, 1, 9999)) || new Set(r.items.map((i) => i.id)).size !== r.items.length)
            fail('角色资源无效');
    }
    if (p.events.some((e) => !obj(e) || !name(e.id) || typeof e.at !== 'string' || typeof e.text !== 'string' || !e.text || e.text.length > 2000) || new Set(p.events.map((e) => e.id)).size !== p.events.length)
        fail('行动日志无效');
    if (p.combat !== undefined) {
        const b = p.combat;
        if (!obj(b) || !int(b.round, 1, 99999) || !Array.isArray(b.order) || !int(b.index, 0, b.order.length - 1) || !Array.isArray(b.enemies) || !b.enemies.length || b.enemies.length > 50 || typeof b.action !== 'boolean' || typeof b.bonus !== 'boolean' || typeof b.deathRolled !== 'boolean' || !Array.isArray(b.reactionUsed) || new Set(b.reactionUsed).size !== b.reactionUsed.length)
            fail('战斗状态无效');
        const ids = new Set(c.characters.map(h => h.id));
        for (const e of b.enemies) {
            if (!obj(e) || !name(e.id) || ids.has(e.id) || !name(e.name) || !int(e.maxHP, 1, 9999) || !int(e.hp, 0, e.maxHP) || !int(e.ac, 1, 40) || !int(e.initiative, -20, 60))
                fail('敌人状态无效');
            ids.add(e.id);
        }
        const order = new Set();
        for (const t of b.order) {
            if (!obj(t) || !ids.has(t.id) || order.has(t.id) || !int(t.initiative, -20, 60))
                fail('先攻顺序无效');
            order.add(t.id);
        }
        if (b.enemies.some((e) => !order.has(e.id)) || b.reactionUsed.some((id) => !order.has(id)))
            fail('战斗参照无效');
    }
}
export const randomDie = s => { if (!int(s, 2, 100))
    fail('骰子无效'); const a = new Uint32Array(1), limit = Math.floor(2 ** 32 / s) * s; do {
    crypto.getRandomValues(a);
} while (a[0] >= limit); return a[0] % s + 1; };
export function d20(mode, roll = randomDie) { if (!['normal', 'advantage', 'disadvantage'].includes(mode))
    fail('骰子模式无效'); const dice = [roll(20)]; if (mode !== 'normal')
    dice.push(roll(20)); if (dice.some(v => !int(v, 1, 20)))
    fail('骰值无效'); return { dice, selected: mode === 'advantage' ? Math.max(...dice) : mode === 'disadvantage' ? Math.min(...dice) : dice[0] }; }
const hero = (c, id) => c.characters.find(h => h.id === id) ?? fail('角色不存在');
function limits(h, s) {
    if (!s || s.level !== h.build.levels.length || !int(s.hit_points, 1, 9999))
        fail('角色规则快照无效');
    const standard = s.multiclass_slots?.slots ?? s.spellcasting?.find((x) => !x.pact)?.slots ?? Array(9).fill(0);
    const pact = s.spellcasting?.find((x) => x.pact)?.pact ?? [0, 0];
    if (!Array.isArray(standard) || standard.length !== 9 || !standard.every(v => int(v, 0, 99)) || !int(pact[0], 0, 99) || !int(pact[1], 0, 9))
        fail('法术位快照无效');
    const dice = {};
    for (const k of h.build.levels)
        dice[k] = (dice[k] ?? 0) + 1;
    return { hp: s.hit_points, ac: s.armor_class, initiative: s.initiative, con: s.abilities?.[2]?.modifier ?? Math.floor((h.build.abilities[2] - 10) / 2), standard, pact, dice };
}
export function resourceView(c, id, s) { const h = hero(c, id), l = limits(h, s), r = c.play && Object.hasOwn(c.play.heroes, id) ? c.play.heroes[id] : fresh(); return { limits: l, used: structuredClone(r), hp: h.currentHP, tempHP: h.tempHP }; }
export function applyPlay(c, cmd, snaps, roll = randomDie) {
    const n = structuredClone(c);
    const p = n.play ??= ({ version: 1, heroes: {}, events: [] });
    validatePlay(p, n);
    const event = (text) => { if (p.events.length >= 10000)
        fail('日志达到上限，请先备份'); p.events.push({ id: uuid(), at: new Date().toISOString(), text }); };
    const r = (id) => { hero(n, id); if (!Object.hasOwn(p.heroes, id))
        Object.defineProperty(p.heroes, id, { value: fresh(), enumerable: true, writable: true, configurable: true }); return p.heroes[id]; };
    const l = (id) => limits(hero(n, id), snaps[id]);
    const b = () => p.combat ?? fail('没有进行中的战斗');
    const active = (id) => { const x = b(); if (x.order[x.index].id !== id)
        fail('不是该单位的回合'); if (hp(id) <= 0)
        fail('该单位无法行动'); return x; };
    const enemy = (id) => p.combat?.enemies.find(e => e.id === id);
    const label = (id) => enemy(id)?.name ?? hero(n, id).name;
    const hp = (id) => enemy(id)?.hp ?? hero(n, id).currentHP ?? fail('请先确认当前 HP');
    const dice = (count, sides) => { if (!int(count, 1, 40) || ![4, 6, 8, 10, 12, 20].includes(sides))
        fail('伤害骰无效'); return Array.from({ length: count }, () => { const v = roll(sides); if (!int(v, 1, sides))
        fail('骰值无效'); return v; }); };
    const damage = (id, amount, crit = false) => {
        if (!int(amount, 0, 9999))
            fail('伤害无效');
        const e = enemy(id);
        if (e) {
            e.hp = Math.max(0, e.hp - amount);
            return;
        }
        const h = hero(n, id), v = l(id), z = r(id).death, old = hp(id);
        if (z.dead)
            fail('角色已死亡');
        const absorbed = Math.min(h.tempHP, amount);
        h.tempHP -= absorbed;
        const real = amount - absorbed;
        h.currentHP = Math.max(0, old - real);
        if (real > 0 && real - old >= v.hp) {
            z.failure = 3;
            z.success = 0;
            z.dead = true;
        }
        else if (real > 0 && old === 0) {
            z.success = 0;
            z.failure = Math.min(3, z.failure + (crit ? 2 : 1));
            z.dead = z.failure === 3;
        }
        else if (old > 0 && h.currentHP === 0) {
            z.success = 0;
            z.failure = 0;
        }
    };
    const heal = (id, amount) => { if (!int(amount, 0, 9999))
        fail('治疗无效'); const e = enemy(id); if (e) {
        e.hp = Math.min(e.maxHP, e.hp + amount);
        return;
    } const h = hero(n, id), z = r(id).death; if (z.dead)
        fail('死亡角色不能普通治疗'); h.currentHP = Math.min(l(id).hp, hp(id) + amount); if (h.currentHP > 0) {
        z.success = 0;
        z.failure = 0;
    } };
    switch (cmd.type) {
        case 'start': {
            if (p.combat)
                fail('已有战斗');
            if (!Array.isArray(cmd.heroes) || !cmd.heroes.length || new Set(cmd.heroes).size !== cmd.heroes.length || !cmd.enemies.length || cmd.enemies.length > 50)
                fail('参战名单无效');
            const order = cmd.heroes.map(id => { const v = l(id); if (hp(id) <= 0 || r(id).death.dead || !int(v.initiative, -20, 40) || !int(v.ac, 1, 40))
                fail('参战角色须有有效 WASM AC、先攻和正 HP'); return { id, initiative: d20('normal', roll).selected + v.initiative }; });
            const enemies = cmd.enemies.map(e => { if (!name(e.name) || !int(e.hp, 1, 9999) || !int(e.ac, 1, 40) || !int(e.initiative, -20, 40))
                fail('敌人参数无效'); return { id: uuid(), name: e.name, hp: e.hp, maxHP: e.hp, ac: e.ac, initiative: d20('normal', roll).selected + e.initiative }; });
            order.push(...enemies.map(e => ({ id: e.id, initiative: e.initiative })));
            order.sort((a, b) => b.initiative - a.initiative);
            p.combat = { round: 1, index: 0, order, enemies, action: false, bonus: false, reactionUsed: [], deathRolled: false };
            event('开始战斗：' + order.map(t => label(t.id) + ' ' + t.initiative).join('、'));
            break;
        }
        case 'end':
            b();
            delete p.combat;
            event('结束战斗（人工确认）');
            break;
        case 'next': {
            const x = b();
            x.index = (x.index + 1) % x.order.length;
            if (x.index === 0)
                x.round++;
            x.action = x.bonus = x.deathRolled = false;
            x.reactionUsed = x.reactionUsed.filter(id => id !== x.order[x.index].id);
            event('第 ' + x.round + ' 轮：' + label(x.order[x.index].id) + ' 的回合');
            break;
        }
        case 'spendAction': {
            const x = b();
            if (cmd.kind === 'reaction') {
                if (!x.order.some(t => t.id === cmd.actor) || hp(cmd.actor) <= 0 || x.reactionUsed.includes(cmd.actor))
                    fail('反应不可用');
                x.reactionUsed.push(cmd.actor);
            }
            else {
                active(cmd.actor);
                if (!['action', 'bonus'].includes(cmd.kind) || x[cmd.kind])
                    fail('行动已使用');
                x[cmd.kind] = true;
            }
            event(label(cmd.actor) + ' 使用 ' + cmd.kind);
            break;
        }
        case 'attack': {
            const x = active(cmd.actor);
            if (x.action)
                fail('主要动作已使用');
            if (cmd.actor === cmd.target || !x.order.some(t => t.id === cmd.target) || hp(cmd.target) <= 0 || !int(cmd.bonus, -20, 40) || !int(cmd.damageBonus, -20, 40) || !int(cmd.count, 1, 20) || !int(cmd.sides, 2, 20) || ![4, 6, 8, 10, 12, 20].includes(cmd.sides))
                fail('攻击参数无效');
            const ac = enemy(cmd.target)?.ac ?? l(cmd.target).ac;
            if (!int(ac, 1, 40))
                fail('目标 AC 无效');
            const d = d20(cmd.mode, roll), total = d.selected + cmd.bonus, crit = d.selected === 20, hit = crit || (d.selected !== 1 && total >= ac);
            x.action = true;
            let detail = '未命中';
            if (hit) {
                const ds = dice(cmd.count * (crit ? 2 : 1), cmd.sides), amt = Math.max(0, ds.reduce((a, b) => a + b, cmd.damageBonus));
                damage(cmd.target, amt, crit);
                detail = (crit ? '重击 ' : '命中 ') + ds.join('+') + ' + (' + cmd.damageBonus + ') = ' + amt + ' 伤害';
            }
            event(label(cmd.actor) + ' 攻击 ' + label(cmd.target) + '：d20 [' + d.dice.join(',') + '] 取 ' + d.selected + ' + (' + cmd.bonus + ') = ' + total + ' / AC ' + ac + '；' + detail);
            break;
        }
        case 'damage':
            damage(cmd.actor, cmd.amount, cmd.critical === true);
            event(label(cmd.actor) + ' 受到 ' + cmd.amount + ' 伤害（人工裁定）');
            break;
        case 'heal':
            heal(cmd.actor, cmd.amount);
            event(label(cmd.actor) + ' 治疗 ' + cmd.amount + '（人工裁定）');
            break;
        case 'death': {
            if (p.combat && (b().order[b().index].id !== cmd.actor || b().deathRolled))
                fail('死亡豁免须在该角色回合且每回合一次');
            const z = r(cmd.actor).death;
            if (hp(cmd.actor) !== 0 || z.dead || z.success === 3)
                fail('无需死亡豁免');
            if (p.combat)
                b().deathRolled = true;
            const v = d20('normal', roll).selected;
            if (v === 20)
                heal(cmd.actor, 1);
            else if (v === 1)
                z.failure = Math.min(3, z.failure + 2);
            else if (v >= 10)
                z.success++;
            else
                z.failure++;
            z.dead = z.failure === 3;
            if (z.success === 3) {
                z.failure = 0;
            }
            if (z.dead)
                z.success = 0;
            event(label(cmd.actor) + ' 死亡豁免 ' + v + '：' + JSON.stringify(z));
            break;
        }
        case 'slot': {
            const v = l(cmd.actor), z = r(cmd.actor);
            if (hp(cmd.actor) <= 0 || z.death.dead)
                fail('角色无法施法');
            if (cmd.pool === 'pact') {
                if (cmd.level !== v.pact[1] || z.pact >= v.pact[0])
                    fail('契约位不可用');
                z.pact++;
            }
            else {
                if (cmd.pool !== 'standard' || !int(cmd.level, 1, 9) || z.slots[cmd.level - 1] >= v.standard[cmd.level - 1])
                    fail('法术位不可用');
                z.slots[cmd.level - 1]++;
            }
            event(label(cmd.actor) + ' 消耗 ' + cmd.level + ' 环 ' + cmd.pool + ' 法术位（仅资源记账）');
            break;
        }
        case 'short': {
            if (p.combat)
                fail('先结束战斗');
            const z = r(cmd.actor), v = l(cmd.actor);
            if (z.death.dead || hp(cmd.actor) <= 0 || !Array.isArray(cmd.dice) || cmd.dice.length > 20)
                fail('短休不可用');
            const results = [];
            for (const k of cmd.dice) {
                if (!Object.hasOwn(v.dice, k) || (z.dice[k] ?? 0) >= v.dice[k])
                    fail('生命骰不足');
                z.dice[k] = (z.dice[k] ?? 0) + 1;
                results.push(Math.max(0, dice(1, hitDie[k])[0] + v.con));
            }
            heal(cmd.actor, results.reduce((a, b) => a + b, 0));
            z.pact = 0;
            event(label(cmd.actor) + ' 短休：生命骰治疗 ' + results.join('+') + '，恢复契约位');
            break;
        }
        case 'long': {
            if (p.combat || cmd.confirmed !== true || hp(cmd.actor) <= 0 || r(cmd.actor).death.dead)
                fail('长休资格未确认');
            const z = r(cmd.actor);
            heal(cmd.actor, l(cmd.actor).hp);
            hero(n, cmd.actor).tempHP = 0;
            z.slots = Array(9).fill(0);
            z.pact = 0;
            z.dice = {};
            event(label(cmd.actor) + ' 完成长休（人工确认时间及资格）');
            break;
        }
        case 'item': {
            if (!name(cmd.name) || !int(cmd.delta, -9999, 9999) || !cmd.delta)
                fail('物品变更无效');
            const z = r(cmd.actor), key = cmd.name.trim(), i = z.items.find(x => x.name === key), qty = (i?.quantity ?? 0) + cmd.delta;
            if (!int(qty, 0, 9999))
                fail('物品数量不足或过多');
            if (i) {
                i.quantity = qty;
                if (!qty)
                    z.items = z.items.filter(x => x !== i);
            }
            else
                z.items.push({ id: uuid(), name: key, quantity: qty });
            event(label(cmd.actor) + ' 物品 ' + key + ' ' + (cmd.delta > 0 ? '+' : '') + cmd.delta);
            break;
        }
        default: fail('未知游戏指令');
    }
    validatePlay(p, n);
    return n;
}
