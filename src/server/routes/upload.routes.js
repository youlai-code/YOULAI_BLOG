const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { requireAdmin } = require('../middlewares/auth');
const { asyncHandler, AppError } = require('../middlewares/errorHandler');
const r2Service = require('../services/r2.service');
const aiService = require('../services/ai.service');

const { PUBLIC_DIR } = require('../utils/paths');
const { randomUUID } = require('crypto');

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
        return cb(null, true);
    } else {
        cb(new AppError('仅支持 PNG、JPEG、GIF 和 WebP 图片', 400));
    }
};

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: fileFilter
});

router.post('/upload-image', requireAdmin, upload.single('image'), asyncHandler(async (req, res) => {
    const file = req.file;
    if (!file) throw new AppError('请选择图片', 400);
    const bytes = file.buffer;
    const format = bytes.subarray(0,8).toString('hex') === '89504e470d0a1a0a' ? 'png'
        : bytes.subarray(0,3).toString('hex') === 'ffd8ff' ? 'jpg'
        : /^GIF8[79]a/.test(bytes.toString('ascii',0,6)) ? 'gif'
        : bytes.toString('ascii',0,4) === 'RIFF' && bytes.toString('ascii',8,12) === 'WEBP' ? 'webp' : null;
    if (!format) throw new AppError('仅支持 PNG、JPEG、GIF 和 WebP 图片', 400);
    file.originalname = 'image.' + format;
    file.mimetype = 'image/' + (format === 'jpg' ? 'jpeg' : format);
    let result;
    if (r2Service.configured()) {
        result = await r2Service.uploadImage(file);
    } else {
        const dir = path.join(PUBLIC_DIR, 'uploads');
        await fs.promises.mkdir(dir, { recursive:true });
        const filename = randomUUID() + '.' + format;
        await fs.promises.writeFile(path.join(dir, filename), bytes, { flag:'wx' });
        result = { filename, url:'/uploads/' + filename };
    }
    res.json({
        success: true,
        url: result.url,
        filename: result.filename
    });
}));

router.post('/ai-generate', requireAdmin, asyncHandler(async (req, res) => {
    const { content } = req.body;

    if (!content) {
        throw new AppError('NO_CONTENT', 400);
    }

    const metaData = await aiService.generateMetadata(content);
    res.json({
        success: true,
        data: metaData
    });
}));

router.post('/ai-image', requireAdmin, asyncHandler(async (req, res) => {
    const { prompt, size, n, model } = req.body;

    if (!prompt) {
        throw new AppError('NO_PROMPT', 400);
    }

    const result = await aiService.generateImage(prompt, { size, n, model });
    res.json({
        success: true,
        data: result
    });
}));

router.get('/ai-models', requireAdmin, asyncHandler(async (req, res) => {
    const models = aiService.getAvailableModels();
    res.json({
        success: true,
        data: models
    });
}));

router.get('/images', requireAdmin, asyncHandler(async (req, res) => {

    const images = [];

    for (const folder of ['img', 'uploads']) {
        const imgDir = path.join(PUBLIC_DIR, folder);
        if (!fs.existsSync(imgDir)) continue;
        const files = fs.readdirSync(imgDir);
        const allowedExts = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg'];

        files.forEach(file => {
            const ext = path.extname(file).toLowerCase();
            if (allowedExts.includes(ext)) {
                const filePath = path.join(imgDir, file);
                const stats = fs.statSync(filePath);
                images.push({
                    name: file,
                    url: `/${folder}/${encodeURIComponent(file)}`,
                    size: stats.size,
                    modified: stats.mtime
                });
            }
        });
    }

    images.sort((a, b) => b.modified - a.modified);

    res.json({
        success: true,
        data: images
    });
}));

module.exports = router;
