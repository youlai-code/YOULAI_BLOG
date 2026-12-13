const { randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const derive = require('node:util').promisify(scrypt);
const { getAdminPassword, issueAdminToken } = require('../middlewares/auth');
const { AppError } = require('../middlewares/errorHandler');
const db = require('../db');

const record = () => db.prepare("SELECT value FROM config WHERE key = 'local_admin'").get();
const configured = () => Boolean(getAdminPassword() || (process.env.BLOG_HOST === '127.0.0.1' && record()));

function canSetup(req) {
    return process.env.BLOG_HOST === '127.0.0.1' && req.socket.remoteAddress === '127.0.0.1'
        && ['127.0.0.1', 'localhost'].includes(req.hostname) && !configured();
}

async function setup(req) {
    if (!canSetup(req) || req.get('origin') !== 'http://' + req.get('host') || !req.is('application/json')) {
        throw new AppError('请在未初始化的本机后台设置密码', 403);
    }
    const password = String(req.body?.password || '').trim();
    if (password.length < 10 || password.length > 200) throw new AppError('密码长度应为 10 至 200 位', 400);
    const salt = randomBytes(16).toString('hex');
    const hash = (await derive(password, salt, 64)).toString('hex');
    const result = db.prepare("INSERT OR IGNORE INTO config (key,value) VALUES ('local_admin',?)")
        .run(JSON.stringify({ salt, hash }));
    if (!result.changes) throw new AppError('已完成设置，请直接登录', 409);
    return { token: issueAdminToken() };
}

async function login(password) {
    const pwd = String(password || '').trim();
    const expected = getAdminPassword();
    const local = process.env.BLOG_HOST === '127.0.0.1' && record();
    if (!expected && !local) throw new AppError('请先在本机设置管理员密码', 409);
    let valid = false;
    if (expected) valid = pwd === expected;
    else if (pwd.length <= 200) {
        const { salt, hash } = JSON.parse(local.value);
        valid = timingSafeEqual(await derive(pwd, salt, 64), Buffer.from(hash, 'hex'));
    }
    if (!valid) throw new AppError('密码不正确，请重新输入', 401);
    return { token: issueAdminToken() };
}

module.exports = { configured, canSetup, setup, login };
