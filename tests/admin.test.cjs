// Run with Node 24: node --test tests/admin.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {randomUUID} = require('node:crypto');

test('local administration', async t => {
    const repo = path.resolve(__dirname, '..');
    const cache = path.join(repo, '.cache');
    fs.mkdirSync(cache, {recursive:true});
    const root = fs.mkdtempSync(path.join(cache, 'admin-check-'));
    for (const file of ['src', 'package.json', 'public/img/icon.png']) {
        fs.cpSync(path.join(repo, file), path.join(root, file), {recursive:true});
    }
    delete process.env.ADMIN_PASSWORD;
    delete process.env.R2_BUCKET_NAME;
    process.env.BLOG_HOST = '127.0.0.1';
    const db = require(path.join(root,'src/server/db'));
    const app = require(path.join(root,'src/server/app')).createApp();
    const server = app.listen(0, '127.0.0.1');
    t.after(async () => {
        await new Promise(done=>server.close(done));
        db.close();
        fs.rmSync(root, {recursive:true,force:true});
    });
    await require('node:events').once(server,'listening');
    const origin = 'http://127.0.0.1:' + server.address().port;
    let token = '';
    async function api(url, data, expected = 200) {
        const headers = {origin, 'x-admin-token':token};
        const isFile = data instanceof FormData;
        if (!isFile) headers['Content-Type'] = 'application/json';
        const response = await fetch(origin + url, {
            headers, method:data ? 'POST' : 'GET', body:isFile ? data : JSON.stringify(data)
        });
        assert.equal(response.status, expected, url);
        return response.json();
    }
    const credentials = {password:randomUUID()};
    await t.test('initialize once, revoke session, log back in', async () => {
        await api('/api/admin/me',undefined,401);
        assert.equal((await api('/api/admin/session')).canSetup,true);
        token = (await api('/api/admin/setup', credentials)).token;
        await api('/api/admin/setup',credentials,403);
        await api('/api/admin/logout',{});
        await api('/api/admin/me',undefined,401);
        token = (await api('/api/admin/login',credentials)).token;
    });
    await t.test('preserve Chinese names and reject invalid replacement',async () => {
        const item = {id:'笔记',name:'技术笔记'};
        await api('/api/portfolio',{items:[item]});
        await api('/api/portfolio',{items:[item,item]},400);
        assert.equal((await api('/api/portfolio')).items[0].name, item.name);
        await api('/api/columns',{columns:[item]});
        await api('/api/upload',{id:'demo',title:'测试文章',date:'2026.01.01',content:'Test',columnId:item.id});
        await api('/api/columns',{columns:[]},409);
    });
    await t.test('local image library and saved profile',async () => {
        const form = new FormData();
        form.append('image',new Blob([fs.readFileSync(path.join(root,'public/img/icon.png'))],{type:'image/png'}),'icon.png');
        const {url} = await api('/api/upload-image',form);
        assert.ok((await api('/api/images')).data.some(file => file.url === url));
        await api('/api/admin/settings',{config:{owner:{avatar:url,name:'测试'},seo:{siteUrl:'https://example.org'}}});
        assert.equal((await api('/config.json')).owner.avatar,url);
        assert.match(await (await fetch(origin+'/sitemap.xml')).text(), /example\.org/);
    });
    await t.test('moderation, reply and post cleanup', async () => {
        await api('/api/comments/site',{content:'留言'});
        await api('/api/comments/post/demo',{content:'评论'});
        const commentId = (await api('/api/admin/comments')).data.site[0].id;
        await api('/api/admin/comments/moderate',{scope:'site',action:'approve',commentId});
        await api('/api/comments/site/'+commentId+'/reply',{content:'收到',name:'作者'});
        const {site,posts} = (await api('/api/admin/comments?status=all')).data;
        assert.equal(site.length + posts.length,2);
        assert.equal((await api('/api/comments/site')).comments[0].replies[0].content,'收到');
        await api('/api/delete',{id:'demo'});
        assert.equal((await api('/api/admin/dashboard')).data.overview.pendingComments,0);
    });
});
