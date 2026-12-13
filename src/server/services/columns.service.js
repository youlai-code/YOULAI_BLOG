const { AppError } = require('../middlewares/errorHandler');
const configService = require('./config.service');

function normalizeText(input, maxLen) {
    const text = String(input ?? '').replace(/\r\n/g, '\n').trim();
    if (!text) return '';
    if (text.length > maxLen) return text.slice(0, maxLen);
    return text;
}

async function getColumns() {
    return await configService.getColumns();
}

async function saveColumns(columns) {
    if (!Array.isArray(columns)) {
        throw new AppError('专栏格式不正确', 400);
    }

    const normalized = columns.map(c => {
        const id = normalizeText(c?.id, 64);
        const name = normalizeText(c?.name, 64);
        const description = normalizeText(c?.description, 120);
        const cover = normalizeText(c?.cover, 500);
        return { id, name, description, cover };
    });

    const ids = new Set();
    for (const entry of normalized) {
        if (!entry.id || !entry.name) throw new AppError('请填写所有名称', 400);
        if (ids.has(entry.id)) throw new AppError('发现重复编号，请检查后保存', 400);
        ids.add(entry.id);
    }

    const removed = (await getColumns()).filter(col => !ids.has(col.id));
    if (removed.length) {
        const posts = require('./posts.service').getAllPosts();
        if (removed.some(col => posts.some(p => p.columnId === col.id))) {
            throw new AppError('请先调整该专栏下的文章归属', 409);
        }
    }
    await configService.saveColumns(normalized);
    return normalized;
}

module.exports = {
    getColumns,
    saveColumns
};
