import { validateModule } from './modules.js';
import { validateCampaign, now } from './model.js';
export const DB_NAME = 'fs-lab-p71';
function req(r) { return new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error ?? Error('数据库操作失败')); }); }
export async function openDB() { const r = indexedDB.open(DB_NAME, 2); r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains('campaigns'))
    db.createObjectStore('campaigns', { keyPath: 'id' }); if (!db.objectStoreNames.contains('modules'))
    db.createObjectStore('modules', { keyPath: 'id' }); if (!db.objectStoreNames.contains('meta'))
    db.createObjectStore('meta'); }; r.onblocked = () => console.warn('数据库升级受旧窗口阻塞，请关闭旧版本页面'); const db = await req(r); db.onversionchange = () => db.close(); return db; }
function done(t) { return new Promise((resolve, reject) => { t.oncomplete = () => resolve(); t.onabort = () => reject(t.error ?? Error('事务已取消')); t.onerror = () => reject(t.error ?? Error('事务失败')); }); }
export async function listCampaigns(db) { const t = db.transaction('campaigns', 'readonly'); return (await req(t.objectStore('campaigns').getAll())).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)); }
export async function getCampaign(db, id) { return req(db.transaction('campaigns', 'readonly').objectStore('campaigns').get(id)); }
export async function saveCampaign(db, c, expected) {
    validateCampaign(c);
    const t = db.transaction('campaigns', 'readwrite'), s = t.objectStore('campaigns');
    const complete = done(t);
    let saved;
    try {
        const old = await req(s.get(c.id));
        if (expected === null ? old !== undefined : !old || old.revision !== expected)
            throw Error('存档已被另一窗口更新；请重新载入后再操作');
        saved = { ...structuredClone(c), revision: (old?.revision ?? -1) + 1, updatedAt: now() };
        await req(s.put(saved));
        await complete;
        return saved;
    }
    catch (e) {
        try {
            t.abort();
        }
        catch { }
        await complete.catch(() => { });
        throw e;
    }
}
export async function deleteCampaign(db, id, expected) { const t = db.transaction('campaigns', 'readwrite'), s = t.objectStore('campaigns'), complete = done(t); try {
    const old = await req(s.get(id));
    if (!old || old.revision !== expected)
        throw Error('存档版本冲突');
    await req(s.delete(id));
    await complete;
}
catch (e) {
    try {
        t.abort();
    }
    catch { }
    await complete.catch(() => { });
    throw e;
} }
export async function metaGet(db, key) { return req(db.transaction('meta', 'readonly').objectStore('meta').get(key)); }
export async function metaPut(db, key, value) { const t = db.transaction('meta', 'readwrite'), complete = done(t); await req(t.objectStore('meta').put(value, key)); await complete; }
export async function listModules(db) { return (await req(db.transaction('modules', 'readonly').objectStore('modules').getAll())).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)); }
export async function getModule(db, id) { return req(db.transaction('modules', 'readonly').objectStore('modules').get(id)); }
export async function saveModule(db, id, pkg, expected) {
    validateModule(pkg);
    const t = db.transaction('modules', 'readwrite'), s = t.objectStore('modules'), complete = done(t);
    try {
        const old = await req(s.get(id));
        if (expected === null ? old !== undefined : !old || old.revision !== expected)
            throw Error('模组已被另一窗口更新，请重新打开');
        const saved = { id, revision: (old?.revision ?? -1) + 1, updatedAt: now(), package: structuredClone(pkg) };
        await req(s.put(saved));
        await complete;
        return saved;
    }
    catch (e) {
        try {
            t.abort();
        }
        catch { }
        await complete.catch(() => { });
        throw e;
    }
}
export async function deleteModule(db, id, expected) { const t = db.transaction('modules', 'readwrite'), s = t.objectStore('modules'), complete = done(t); try {
    const old = await req(s.get(id));
    if (!old || old.revision !== expected)
        throw Error('模组版本冲突');
    await req(s.delete(id));
    await complete;
}
catch (e) {
    try {
        t.abort();
    }
    catch { }
    await complete.catch(() => { });
    throw e;
} }
