// Shared public pages. Keep the masthead mounted during navigation.
const pages = [
    ['/', '首页', '又来', '笔记', 'DEV NOTES', '记录 Unity、C# 与 Web 开发中的实践和灵感。', '最新文章', 'file-lines'],
    ['/columns', '专栏', '技术', '专栏', 'COLUMNS', '从一个主题出发，按系列阅读开发笔记。', '全部专栏', 'layer-group'],
    ['/message-board', '留言板', '留言', '板', 'GUESTBOOK', '聊聊开发中的难题，或是来打个招呼。', '最新留言', 'comments'],
    ['/discovery', '发现', '发现', '标签', 'DISCOVER', '选一个感兴趣的标签，看看相关的笔记。', '文章标签', 'hashtag'],
    ['/portfolio', '作品集', '作品', '集', 'PROJECTS', '独立开发的游戏、应用与工具。', '项目一览', 'cubes'],
    ['/about', '关于', '关于', '我', 'PROFILE', '代码之外，认识一下笔记的作者。', '个人简介', 'id-card']
];
const $ = id => document.getElementById(id);
const link = (url, text, cls = '') => {
    const a = document.createElement('a');
    a.href = url;
    a.textContent = text;
    a.className = cls;
    return a;
};
function element(tag, text, cls = '') {
    const child = document.createElement(tag);
    child.className = cls;
    child.textContent = text;
    return child;
}
function icon(name) {
    const i = element('i', '', 'fa-solid fa-' + name);
    i.setAttribute('aria-hidden', 'true');
    return i;
}
function route(url) {
    const path = url.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
    return pages.findIndex(([p]) => p === (path === '/index' ? '/' : path));
}
async function json(path, options) {
    const response = await fetch(path, options);
    if (!response.ok) throw Error(path);
    return response.json();
}
function navigation() {
    const header = element('header', '', 'mast');
    header.innerHTML = `
        <div class="wrap bar">
          <a class="logo" href="/" aria-label="又来笔记首页">YOULAI <em>NOTE</em></a>
          <nav aria-label="主导航"></nav>
          <form role="search" action="/">
            <button aria-label="搜索"><i class="fa-solid fa-magnifying-glass"></i></button>
            <input id="query" name="search" type="search" placeholder="搜索笔记" aria-label="搜索笔记" autocomplete="off">
            <kbd>/</kbd>
          </form>
        </div>`;
    const nav = header.querySelector('nav');
    pages.forEach(([url, name]) => nav.append(link(url, name)));
    document.body.prepend(header);
    document.addEventListener('keydown', e => {
        if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest('input,textarea,[contenteditable]')) {
            e.preventDefault();
            $('query').focus();
        }
    });
    return nav;
}
const nav = navigation();
if ($('site')) $('site').outerHTML = `
<section class="hero">
    <div class="wrap stage">
        <div class="titleblock">
            <b id="edition"></b>
            <h1 id="headline" tabindex="-1"></h1>
            <p id="intro"></p>
            <a id="cta" class="action" href="/message-board"><span>去留言</span> <i class="fa-solid fa-arrow-right"></i></a>
        </div>
        <img class="fox" src="/img/ink-fox.svg" alt="">
    </div>
</section>
<main class="wrap spread">
    <section id="board">
        <div class="section-title"><i id="symbol"></i><h2 id="caption"></h2><span></span></div>
        <div id="outlet" aria-live="polite"></div>
        <form id="message" hidden>
            <h3>发表留言</h3>
            <div class="fields">
                <label>昵称 <span class="nickname"><input name="nickname" maxlength="24" placeholder="匿名访客"><button id="dice" type="button" aria-label="随机昵称"><i class="fa-solid fa-dice"></i></button></span></label>
                <label>联系方式（可选）<input name="contact" maxlength="80" placeholder="仅管理员可见"></label>
            </div>
            <label>留言内容<textarea name="content" required maxlength="800" rows="4" placeholder="想聊点什么？"></textarea></label>
            <button id="send" class="action">提交留言 <i class="fa-solid fa-paper-plane"></i></button>
            <span id="status" role="status"></span>
        </form>
    </section>
    <aside>
        <div class="profile">
            <a class="identity" href="/about">
                <img id="avatar" src="/img/head.jpg" alt="">
                <div><h2 id="name"></h2><span id="role"></span></div>
                <i class="fa-solid fa-arrow-up-right-from-square"></i>
            </a>
            <p id="bio"></p>
            <div id="socials"></div>
            <div class="stats">
                <div><b id="post-count">—</b>文章</div>
                <div><b id="visits">—</b>访问</div>
                <div><b id="updated">—</b>最近更新</div>
            </div>
        </div>
        <div hidden id="topics" class="widget"><h3>热门标签<button>换一批</button></h3><div class="tags"></div></div>
        <div hidden id="random" class="widget"><h3>随便读读<button>换一批</button></h3><div></div></div>
    </aside>
</main>
<footer class="site-footer">
    <div class="footer-columns">
        <div>
            <div class="footer-name">YOULAI NOTE</div>
            <p class="footer-tagline">代码即世界</p>
            <p>专注于全栈开发与个人风格探索。分享开发经验，记录生活点滴。</p>
            <p id="notice"></p>
        </div>
        <nav aria-label="网站导航">
            <h2>网站导航</h2>
            <a href="/">首页</a>
            <a href="/columns">专栏</a>
            <a href="/message-board">留言板</a>
            <a href="/portfolio">作品集</a>
            <a href="/about">关于</a>
        </nav>
        <nav aria-label="资源链接">
            <h2>资源链接</h2>
            <a href="/discovery">发现</a>
            <a href="/?search=Unity3D">Unity3D</a>
            <a href="/?search=C%23">C#</a>
            <a href="/?search=Web">Web开发</a>
        </nav>
        <div>
            <h2>联系我</h2>
            <img class="footer-qr" src="/img/VX.png" width="104" height="104" alt="微信二维码" loading="lazy">
        </div>
    </div>
    <div class="footer-bottom">
        <span id="copyright"><strong>YOULAI NOTE</strong> 2025 - ${new Date().getFullYear()}. All rights reserved.</span>
        <strong id="version"></strong>
        <a href="/about">关于我们</a>
        <a href="https://beian.miit.gov.cn/">湘ICP备2026001893号</a>
        <a href="https://beian.mps.gov.cn/#/query/webSearch?code=43010402002500" class="footer-beian">
            <img src="/img/备案图标.png" width="14" height="14" alt="">湘公网安备43010402002500号
        </a>
    </div>
</footer>
`;
const board = $('board');
if (board) {
    const config = json('/config.json').catch(() => ({}));
    const feed = json('/posts.json').then(rows => rows.filter(p => p.id !== 'about')).catch(() => null);
    const outlet = $('outlet');
    let current, sequence = 0, composing = false;
    const search = $('query');
    const toSearch = value => value ? '/?search=' + encodeURIComponent(value) : '/';
    const tags = p => Array.isArray(p.tags) ? p.tags : String(p.tags || '').split('/').map(t => t.trim()).filter(Boolean);
    const postUrl = p => {
        const base = window.SITE_CONFIG?.seo?.postSubdomainBase?.replace(/^https?:\/\//, '').replace(/\/$/, '');
        return base ? location.protocol + '//' + p.id + '.' + base + '/' : '/posts/' + encodeURIComponent(p.id);
    };

    function empty(root, symbol, title, description) {
        const panel = element('div', '', 'blank');
        panel.append(icon(symbol), element('h3', title), element('p', description));
        root.append(panel);
    }
    function paged(root, rows, size, draw) {
        const list = element('div', '', 'list');
        const controls = element('div', '', 'pager');
        root.append(list, controls);
        const count = Math.ceil(rows.length / size);
        function show(page) {
            list.replaceChildren(...rows.slice(page * size, (page + 1) * size).map(draw));
            if (count <= 1) return;
            const button = (label, next) => {
                const b = element('button', label);
                b.disabled = next < 0 || next >= count;
                b.onclick = () => {
                    show(next);
                    list.scrollIntoView({block:'start'});
                };
                return b;
            };
            controls.replaceChildren(button('上一页', page - 1), element('b', (page+1) + ' / ' + count), button('下一页', page + 1));
        }
        show(0);
    }
    function renderPost(p) {
        const card = element('article', '', 'entry');
        if (p.cover) {
            const img = element('img', '');
            img.src = p.cover;
            img.alt = '';
            img.loading = 'lazy';
            card.append(img);
        }
        const text = element('div', '', 'copy');
        const meta = element('div', p.date || '', 'meta');
        tags(p).forEach(t => meta.append(link(toSearch(t), '#' + t)));
        const title = element('h3', '');
        title.append(link(postUrl(p), p.title));
        text.append(meta, title, element('p', p.summary || ''));
        card.append(text);
        return card;
    }
    function renderPosts(root, posts, query) {
        const word = query.trim().toLowerCase();
        const rows = posts.filter(p => [p.title, p.summary, ...tags(p)].join(' ').toLowerCase().includes(word));
        if (word) root.dataset.caption = '搜索结果 · ' + rows.length;
        if (!rows.length) {
            empty(root, word ? 'magnifying-glass' : 'folder-open', word ? '没有找到相关笔记' : '还没有发布文章', word ? '试试其他关键词，或清空搜索框。' : '第一篇笔记发布后，会出现在这里。');
            if (word) root.firstChild.append(link('/', '查看全部文章', 'action'));
            return;
        }
        paged(root, rows, 6, renderPost);
    }
    function renderCollection(root, items, posts, columns) {
        if (!items.length) return empty(root, columns ? 'layer-group' : 'cubes', columns ? '暂无专栏' : '暂无作品', columns ? '专栏发布后，相关文章会在这里按主题归档。' : '有新项目上线时，欢迎回来看看。');
        const grid = element('div', '', 'tiles');
        items.forEach(item => {
            const card = element('article', '', 'tile');
            if (item.cover) {
                const cover = element('img', '');
                cover.src = item.cover;
                cover.alt = '';
                card.append(cover);
            }
            card.append(element('h3', item.name), element('p', item.description));
            if (columns) {
                const related = posts.filter(p => p.columnId === item.id);
                card.append(element('b', related.length + ' 篇笔记'));
                related.forEach(p => card.append(link(postUrl(p), p.title, 'related')));
            } else {
                card.append(element('b', item.status), element('p', tags(item).join(' / ')));
                if (item.url) {
                    const a = link(item.url, '查看项目 ↗', 'action');
                    a.target = '_blank';
                    a.rel = 'noopener noreferrer';
                    card.append(a);
                }
            }
            grid.append(card);
        });
        root.append(grid);
    }
    function tagLinks(posts) {
        const counts = new Map();
        posts.forEach(p => tags(p).forEach(t => counts.set(t, 1 + (counts.get(t) || 0))));
        return [...counts].sort((a,b) => b[1] - a[1]).map(([tag, n]) => {
            const a = link(toSearch(tag), '# ' + tag);
            a.append(element('small', n));
            return a;
        });
    }
    function showSidebar(cfg, posts) {
        const owner = cfg.owner || {};
        $('name').textContent = owner.name || '又来';
        $('role').textContent = owner.title || '独立开发者';
        $('bio').textContent = owner.bio || '吃得好，睡得好，就开心！';
        $('avatar').src = owner.avatar || '/img/head.jpg';
        $('post-count').textContent = posts?.length ?? '—';
        $('updated').textContent = posts?.[0]?.date?.split(' ')[0] || '—';
        if (cfg.footer?.copyright && cfg.footer.copyright !== 'YOULAI NOTE') {
            $('copyright').textContent = cfg.footer.copyright;
        }
        $('version').textContent = cfg.appVersion ? 'v' + cfg.appVersion : '';
        $('notice').textContent = cfg.footer?.marquee || '';
        Object.entries(cfg.social || {}).forEach(([key,v]) => {
            if (v.url) $('socials').append(link(v.url, v.label || key));
        });
        if (posts?.length) {
            function widget(id, rows, size) {
                if (!rows.length) return;
                const wrap = $(id);
                wrap.hidden = false;
                const shuffle = wrap.querySelector('button');
                shuffle.hidden = rows.length <= size;
                const paint = () => wrap.lastElementChild.replaceChildren(...rows.slice(0, size));
                shuffle.onclick = () => {
                    for (let i = rows.length - 1; i > 0; i--) {
                        const j = Math.floor(Math.random() * (i + 1));
                        [rows[i], rows[j]] = [rows[j], rows[i]];
                    }
                    paint();
                };
                paint();
            }
            widget('topics', tagLinks(posts), 8);
            widget('random', posts.map(p => link(postUrl(p), p.title, 'related')), 4);
        }
    }
    async function about(root, cfg) {
        const response = await fetch('/posts/about.md');
        const article = element('article', '', 'paper markdown-body');
        if (response.ok) {
            const text = (await response.text()).replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '');
            article.innerHTML = marked.parse(text);
            article.querySelectorAll('img').forEach(img => img.src = new URL(img.getAttribute('src'), response.url));
            window.Prism?.highlightAllUnder(article);
        } else if (response.status === 404) {
            article.append(element('h2', '你好，我是' + (cfg.owner?.name || '又来') + '。'),
                element('p', cfg.owner?.bio || '我是独立开发者，在这里写 Unity 游戏开发、C# 和 Web 应用的实践笔记，分享项目中遇到的问题与解决方法。'),
                link('/message-board', '给我留言 ↗', 'action'));
        } else throw Error('about');
        root.append(article);
    }
    function drawComment(c) {
        const card = element('article', '', 'comment');
        card.append(element('strong', c.name || '匿名访客'), element('time', new Date(c.createdAt).toLocaleString('zh-CN')), element('p', c.content));
        for (const r of c.replies || []) card.append(element('blockquote', (r.name || '作者') + ' · ' + r.content));
        return card;
    }
    const form = $('message');
    $('dice').onclick = () => {
        const pick = list => list[Math.floor(Math.random() * list.length)];
        form.elements.nickname.value = pick(['勇敢的','快乐的','好奇的','机智的','神秘的']) + pick(['狐狸','西瓜','芒果','猫头鹰','苹果']);
    };
    form.onsubmit = async e => {
        e.preventDefault();
        const content = form.elements.content.value.trim();
        if (!content) return form.elements.content.focus();
        $('send').disabled = true;
        $('status').textContent = '提交中…';
        try {
            await json('/api/comments/site', {
                method:'POST', headers:{'Content-Type':'application/json'},
                body: JSON.stringify({name:form.elements.nickname.value, contact:form.elements.contact.value, content})
            });
            form.elements.content.value = '';
            $('status').textContent = '已提交，审核通过后会显示在这里。';
        } catch { $('status').textContent = '提交失败，请稍后重试。'; }
        finally { $('send').disabled = false; }
    };
    async function change(url, reset = true) {
        const id = route(url);
        const ticket = ++sequence;
        const [, label, first, last, badge, desc, heading, symbol] = pages[id];
        const query = url.searchParams.get('search') || '';
        const legacy = url.searchParams.get('id');
        if (!id && legacy) return location.replace('/posts/' + encodeURIComponent(legacy) + url.hash);
        const root = element('div', '', 'results');
        let title = heading;
        try {
            const extra = [null, '/api/columns', '/api/comments/site', null, '/api/portfolio'][id];
            const [cfg, posts, data] = await Promise.all([config,feed,extra && json(extra)]);
            if (!posts && [0,1,3].includes(id)) throw Error('posts');
            if (!id) {
                renderPosts(root, posts, query);
                title = root.dataset.caption || heading;
            }
            if (id === 1 || id === 4) renderCollection(root, data.columns || data.items, posts, id === 1);
            if (id === 2) {
                const comments = data.comments.reverse();
                if (!comments.length) empty(root, 'comments', '还没有留言', '来写下第一条留言吧。');
                else paged(root, comments, 5, drawComment);
            }
            if (id === 3) {
                const cloud = element('div', '', 'tags cloud');
                cloud.append(...tagLinks(posts));
                if (cloud.children.length) root.append(cloud);
                else empty(root, 'hashtag', '暂无标签', '文章发布后，可以在这里按标签查找笔记。');
            }
            if (id === 5) await about(root, cfg);
        } catch {
            empty(root, 'triangle-exclamation', '暂时无法加载', '请检查网络连接后重试。');
            root.firstChild.append(link(url.href, '重试', 'action'));
        }
        if (ticket !== sequence) return;
        const switchPage = current !== id;
        const update = () => {
            if (ticket !== sequence) return;
            current = id;
            document.title = id ? label + ' | 又来笔记' : '又来笔记 · 独立开发者技术博客';
            document.body.dataset.page = id;
            [...nav.children].forEach((a,i) => i === id ? a.setAttribute('aria-current','page') : a.removeAttribute('aria-current'));
            $('headline').replaceChildren(first, element('em',last));
            $('edition').textContent = '0' + (id + 1) + '   /   ' + badge;
            $('intro').textContent = desc;
            $('caption').textContent = title;
            $('symbol').className = 'fa-solid fa-' + symbol;
            $('cta').href = id === 2 ? '#message' : id === 5 ? '/portfolio' : '/message-board';
            $('cta').firstElementChild.textContent = id === 2 ? '写留言' : id === 5 ? '查看作品' : '去留言';
            if (search.value !== query) search.value = query;
            form.hidden = id !== 2;
            outlet.replaceChildren(root);
            if (reset) window.scrollTo({top:0, behavior:'instant'});
            if (url.hash === '#message') form.scrollIntoView();
        };
        if (switchPage && current !== undefined && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
            document.startViewTransition(update);
        } else update();
        if (switchPage) json('/api/visit').then(v => $('visits').textContent = v.count.toLocaleString()).catch(() => {});
    }
    function go(url, replace = false) {
        history[replace ? 'replaceState' : 'pushState'](null, '', url);
        change(url);
    }
    document.addEventListener('click', e => {
        const a = e.target.closest('a[href]');
        if (!a || e.defaultPrevented || e.button || e.altKey || e.shiftKey || e.ctrlKey || e.metaKey || a.target || a.hasAttribute('download')) return;
        const url = new URL(a.href);
        if (url.origin !== location.origin || route(url) < 0 || url.hash) return;
        e.preventDefault();
        go(url);
        if (e.detail === 0) $('headline').focus({preventScroll:true});
    });
    window.addEventListener('popstate', () => change(new URL(location.href), false));
    search.form.onsubmit = e => { e.preventDefault(); go(new URL(toSearch(search.value),location.origin)); search.blur(); };
    function filter() {
        if (current === 0 && !composing) go(new URL(toSearch(search.value), location.origin), true);
    }
    search.oncompositionstart = () => composing = true;
    search.oncompositionend = () => { composing = false; filter(); };
    search.oninput = filter;
    Promise.all([config,feed]).then(([cfg, posts]) => {
        window.SITE_CONFIG = cfg;
        showSidebar(cfg, posts);
    });
    change(new URL(location.href), false);
}
