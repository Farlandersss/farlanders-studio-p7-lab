const validString = (x, max) => typeof x === 'string' && x.trim().length > 0 && x.length <= max;
const fail = (s) => { throw Error(s); };
const kinds = ['public', 'unknown', 'private'];
const date = (x) => typeof x === 'string' && x.length <= 64 && Number.isFinite(Date.parse(x));
export function validateMemory(m) {
    if (!m || typeof m !== 'object' || Array.isArray(m) || m.version !== 1 || !Array.isArray(m.cards) || m.cards.length > 10000)
        fail('记忆数据无效');
    const ids = new Set();
    for (const x of m.cards) {
        if (!x || typeof x !== 'object' || Array.isArray(x) || !validString(x.id, 160) || ids.has(x.id) || !date(x.at) || !kinds.includes(x.kind) || !validString(x.text, 3000) || !Array.isArray(x.tags) || x.tags.length > 12 || !x.tags.every((t) => validString(t, 80)) || new Set(x.tags).size !== x.tags.length || typeof x.pinned !== 'boolean' || (x.kind === 'private' && x.pinned))
            fail('记忆卡无效（私密信息不能加入公开固定记忆）');
        ids.add(x.id);
    }
}
export function addCard(c, input) {
    if (!Array.isArray(input.tags) || input.tags.some(t => typeof t !== 'string') || typeof input.text !== 'string')
        fail('记忆卡格式错误');
    const m = structuredClone(c.memory ?? { version: 1, cards: [] });
    m.cards.push({ id: crypto.randomUUID(), at: new Date().toISOString(), kind: input.kind, text: input.text.trim(), tags: [...new Set(input.tags.map(x => x.trim()).filter(Boolean))], pinned: input.pinned });
    validateMemory(m);
    return { ...c, memory: m };
}
export function removeCard(c, id) {
    const m = structuredClone(c.memory ?? { version: 1, cards: [] });
    if (!m.cards.some(x => x.id === id))
        fail('记忆卡不存在');
    m.cards = m.cards.filter(x => x.id !== id);
    return { ...c, memory: m };
}
export const bytes = (s) => new TextEncoder().encode(s).length;
// Approximation only, not a trained model tokenizer.
export function estimateTokens(s) { let ascii = 0, nonAscii = 0; for (const ch of s) {
    if ((ch.codePointAt(0) ?? 0) < 128)
        ascii++;
    else
        nonAscii++;
} return Math.ceil(ascii / 4 + nonAscii * 1.3); }
const han = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
export function tokenize(text) {
    const out = [];
    const parts = text.normalize('NFKC').toLowerCase().match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+|[\p{L}\p{N}]+/gu) ?? [];
    for (const part of parts) {
        if (han.test(part)) { // regex's Latin alternative can include CJK after Latin; split mixed runs
            let prev = '';
            let word = '';
            for (const ch of part) {
                if (han.test(ch)) {
                    if (word) {
                        out.push(word);
                        word = '';
                    }
                    out.push(ch);
                    if (prev)
                        out.push(prev + ch);
                    prev = ch;
                }
                else {
                    prev = '';
                    word += ch;
                }
            }
            if (word)
                out.push(word);
        }
        else
            out.push(part);
    }
    return out;
}
export function chunks(text, max = 900, overlap = 100) { const a = Array.from(text); if (a.length <= max)
    return [text]; let out = []; for (let i = 0; i < a.length; i += max - overlap) {
    out.push(a.slice(i, i + max).join(''));
    if (i + max >= a.length)
        break;
} return out; }
const formatTurn = (t) => '玩家：' + t.intent + '\nDM：' + t.narration + (t.roll ? '\n检定：' + t.roll.total + ' / DC ' + t.roll.dc + ' · ' + (t.roll.success ? '成功' : '失败') : '') + (t.facts.length ? '\n已确认：' + t.facts.join('；') : '');
export function publicEvidence(c) {
    const out = [];
    const add = (source, id, at, kind, text, tags = [], pinned = false) => {
        if (kind === 'private')
            return;
        chunks(text).forEach((part, i) => out.push({ source, id, part: i, at, kind, text: part, tags, pinned }));
    };
    // Explicit allowlist: NEVER traverse c.world, c.legacy, play audit, private cards/facts, future module content.
    for (const x of c.memory?.cards ?? [])
        add('card', x.id, x.at, x.kind, x.text, x.tags, x.pinned);
    for (const x of c.dm?.facts ?? [])
        add('fact', x.id, x.at, x.kind, x.text);
    const turns = c.dm?.turns ?? [];
    const generated = new Map();
    for (const t of turns) {
        const prefix = '玩家：' + t.intent + '\nDM：' + t.narration;
        generated.set(t.at, [...(generated.get(t.at) ?? []), prefix]);
        add('turn', t.id, t.at, 'public', formatTurn(t));
    }
    // Automatic DM journal duplicate still retained in storage, but index chooses the structured turn.
    for (const j of c.journal)
        if (!(generated.get(j.at) ?? []).some(x => j.text.startsWith(x)))
            add('journal', j.id, j.at, 'public', j.text);
    return out;
}
export function key(e) { return JSON.stringify([e.source, e.id, e.part]); }
export function retrieve(docs, query, limit = 30, focus = []) {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200)
        fail('检索数量无效');
    const q = new Set(tokenize(query.slice(0, 4000))), f = new Set(tokenize(focus.join(' ').slice(0, 4000)));
    // Intent carries greater weight than scene/entity focus. No embeddings/model/network.
    const weights = new Map();
    for (const t of f)
        weights.set(t, 0.35);
    for (const t of q)
        weights.set(t, 1);
    if (!weights.size || !docs.length)
        return [];
    const df = new Map();
    let sumLen = 0;
    const rows = [];
    for (const d of docs) {
        const ts = tokenize(d.text + ' ' + d.tags.join(' '));
        sumLen += ts.length;
        const tf = new Map();
        for (const t of ts)
            if (weights.has(t))
                tf.set(t, (tf.get(t) ?? 0) + 1);
        for (const t of tf.keys())
            df.set(t, (df.get(t) ?? 0) + 1);
        if (tf.size)
            rows.push({ d, tf, len: ts.length });
    }
    const avg = Math.max(1, sumLen / docs.length), N = docs.length, k = 1.2, b = .75;
    const normalized = query.normalize('NFKC').toLowerCase();
    const result = rows.map(({ d, tf, len }) => {
        let score = 0;
        for (const [t, n] of tf) {
            const freq = df.get(t);
            const idf = Math.log(1 + (N - freq + .5) / (freq + .5));
            score += weights.get(t) * idf * (n * (k + 1)) / (n + k * (1 - b + b * len / avg));
        }
        // Exact explicit tag mentions boost linked records; arbitrary substrings do not create new facts.
        for (const t of d.tags)
            if (normalized.includes(t.normalize('NFKC').toLowerCase()))
                score += 3;
        return { ...d, score };
    });
    // Only matched docs, with recency as deterministic tie-break. Do not return unrelated fallback.
    result.sort((a, b) => b.score - a.score || (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0) || key(a).localeCompare(key(b)));
    const resultDocs = [];
    const seen = new Set();
    for (const d of result) {
        const identity = JSON.stringify([d.source, d.id]);
        if (seen.has(identity))
            continue;
        seen.add(identity);
        resultDocs.push(d);
        if (resultDocs.length === limit)
            break;
    }
    return resultDocs;
}
export function searchCampaign(c, query, limit = 30) { return retrieve(publicEvidence(c), query, limit); }
export function tagIndex(c) { const counts = new Map(); const links = new Map(); for (const card of c.memory?.cards ?? []) {
    if (card.kind === 'private')
        continue;
    for (const tag of card.tags) {
        if (!counts.has(tag))
            counts.set(tag, new Set());
        counts.get(tag).add(card.id);
    }
    const tags = [...card.tags].sort();
    for (let i = 0; i < tags.length; i++)
        for (let j = i + 1; j < tags.length; j++) {
            const id = JSON.stringify([tags[i], tags[j]]);
            links.set(id, (links.get(id) ?? 0) + 1);
        }
} return { tags: [...counts].map(([tag, ids]) => ({ tag, count: ids.size })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag)), links: [...links].map(([id, count]) => ({ tags: JSON.parse(id), count })).sort((a, b) => b.count - a.count) }; }
