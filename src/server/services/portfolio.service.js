const { AppError } = require('../middlewares/errorHandler');
const configService = require('./config.service');

async function getPortfolio() {
    return await configService.getPortfolio();
}

async function savePortfolio(items) {
    if (!Array.isArray(items)) {
        throw new AppError('作品格式不正确', 400);
    }

    const normalized = items
        .map(item => {
            const id = String(item?.id || '').trim().slice(0, 64);
            const name = String(item?.name || '').trim().slice(0, 100);
            const description = String(item?.description || '').trim().slice(0, 500);
            const cover = String(item?.cover || '').trim().slice(0, 500);
            const url = String(item?.url || '').trim().slice(0, 500);
            const tags = Array.isArray(item?.tags) ? item.tags.map(t => String(t).trim().slice(0, 30)).filter(Boolean) : [];
            const status = ['已上线', '开发中', '已下线'].includes(item?.status) ? item.status : '开发中';
            return { id, name, description, cover, url, tags, status };
        });

    const ids = new Set();
    for (const entry of normalized) {
        if (!entry.id || !entry.name) throw new AppError('请填写所有名称', 400);
        if (ids.has(entry.id)) throw new AppError('发现重复编号，请检查后保存', 400);
        ids.add(entry.id);
        if (entry.url && (!URL.canParse(entry.url) || !['http:', 'https:'].includes(new URL(entry.url).protocol))) {
            throw new AppError('作品链接应以 https:// 或 http:// 开头', 400);
        }
    }

    await configService.savePortfolio(normalized);
    return normalized;
}

module.exports = {
    getPortfolio,
    savePortfolio
};
