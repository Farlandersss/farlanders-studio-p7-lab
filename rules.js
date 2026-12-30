const names = ['strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma'];
const zero = () => Array(9).fill(0);
export function makeRules(pack) {
    const index = new Map(pack.elements.map(x => [x.id, x]));
    if (index.size !== 1446 || pack.files.length !== 69)
        throw Error('Unexpected SRD pack');
    const classes = pack.elements.filter(x => x.type === 'Class' && x.id.startsWith('ID_2024_CLASS_'));
    const profile = index.get('ID_2024_PROFILE_TABLES').data;
    const find = (n) => { let c = classes.find(x => x.name === n); if (!c)
        throw Error('Unknown class: ' + n); return c.data; };
    const meets = (n, a) => { let c = find(n); let checks = c.primary_abilities.map((k) => a[names.indexOf(k)] >= 13); return c.primary_ability_mode === 'any' ? checks.some(Boolean) : checks.every(Boolean); };
    function build({ abilities: a, levels }) {
        if (a.length !== 6 || a.some(v => !Number.isInteger(v) || v < 1 || v > 20))
            throw Error('能力值需为 1–20 的整数');
        if (!levels.length || levels.length > 20)
            throw Error('等级需为 1–20');
        levels.forEach(find);
        const counts = new Map();
        for (const n of levels) {
            if (!counts.has(n) && counts.size && [...counts.keys(), n].some(c => !meets(c, a)))
                throw Error('不满足兼职属性前提: ' + n);
            counts.set(n, (counts.get(n) || 0) + 1);
        }
        const con = Math.floor((a[2] - 10) / 2);
        let hp = 0;
        levels.forEach((n, i) => { let d = find(n); hp += i === 0 ? d.hit_die + con : Math.max(1, d.fixed_hp_per_level + con); });
        const casters = [];
        let effective = 0;
        let fullCount = 0;
        for (const [n, l] of counts) {
            let d = find(n), p = d.progression, i = l - 1;
            const full = profile.multiclass_caster_levels.full.includes(n), half = profile.multiclass_caster_levels.half_round_up.includes(n), pact = profile.multiclass_caster_levels.pact.includes(n);
            if (full || half) {
                effective += full ? l : Math.ceil(l / 2);
                fullCount++;
            }
            if (full || half || pact)
                casters.push({ name: n, slots: zero().map((_, j) => p['slot_' + (j + 1)]?.[i] || 0), pact: pact ? [p.pact_slots[i], p.pact_slot_level[i]] : null, prepare_limit: p.prepared?.[i] ?? null });
        }
        return { state: { abilities: a, levels }, snapshot: { level: levels.length, hit_points: hp, proficiency_bonus: profile.proficiency_bonus[levels.length - 1], classes: [...counts].map(([n, l]) => ({ class: { name: n }, level: l })), spellcasting: casters, multiclass_slots: fullCount > 1 ? { caster_level: effective, slots: profile.multiclass_spell_slots[effective - 1] } : null, slots: [], limitations: ['表驱动备用内核：未实现职业特性、出身、专长、装备、子职和法术选择的完整求值。'] } };
    }
    return { build, classes: classes.map(x => x.name).sort(), count: index.size };
}
export function migrateLegacy(raw) {
    if (!raw || raw.schema !== 1 || raw.version !== 'Farlanders-5R-2024-v1' || !raw.character || !Number.isInteger(raw.character.level) || raw.character.level < 1 || raw.character.level > 20)
        throw Error('不支持或损坏的旧存档');
    const c = raw.character, l = c.level;
    // Exact fixed level path from legacy index.html derived(l). These are FINAL scores, not background inputs.
    const abilities = [l >= 13 ? 16 : 15, 8, l >= 20 ? 18 : l >= 17 ? 17 : 16, 8, 8, l >= 9 ? 20 : l >= 5 ? 18 : 17];
    return { schema: 2, format: 'farlanders-p0', character: { name: c.name, build: { abilities, levels: ['Paladin', ...Array(l - 1).fill('Warlock')] }, currentHP: c.hp, tempHP: c.temp, coinsCP: c.coins }, campaign: { inventory: structuredClone(raw.inventory ?? []), resources: structuredClone(raw.resources ?? {}), places: structuredClone(raw.places ?? []), events: structuredClone(raw.events ?? []), checkpoints: structuredClone(raw.checkpoints ?? []), world: structuredClone(raw.world ?? {}), npc: structuredClone(raw.npc ?? []), quests: structuredClone(raw.quests ?? []), rolls: structuredClone(raw.rolls ?? []), audit: structuredClone(raw.audit ?? []), combat: structuredClone(raw.combat ?? {}) }, legacyRaw: structuredClone(raw), migrationWarnings: ['原版固定职业路径 Paladin 1 / Warlock N；属性来自旧源码最终值。', '旧背景、专长、子职、装备、法术、已用资源未自动映射到 Borealis，保留原始字段供人工确认。', '历史 HP、资源和金钱原样保存，不用新规则覆盖。'] };
}
