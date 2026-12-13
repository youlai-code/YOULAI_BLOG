function getToken() {
    return localStorage.getItem('YOULAI_ADMIN_TOKEN') || '';
}

function setToken(token) {
    if (token) {
        localStorage.setItem('YOULAI_ADMIN_TOKEN', token);
        localStorage.setItem('YOULAI_ADMIN', 'true');
    } else {
        localStorage.removeItem('YOULAI_ADMIN_TOKEN');
        localStorage.removeItem('YOULAI_ADMIN');
    }
}

async function api(path, options = {}) {
    const token = getToken();
    const headers = { ...(options.headers || {}) };
    if (token) headers['x-admin-token'] = token;
    const res = await fetch(path, { ...options, headers });
    if (res.status === 401) {
        setToken('');
        await showLogin('登录已过期，请重新登录。');
    }
    return res;
}

function qs(sel) {
    return document.querySelector(sel);
}

function formatDateTime(iso) {
    try {
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return '';
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const hh = String(d.getHours()).padStart(2, '0');
        const mm = String(d.getMinutes()).padStart(2, '0');
        return `${y}-${m}-${day} ${hh}:${mm}`;
    } catch {
        return '';
    }
}

function setStatus(id, text) {
    const el = document.getElementById(id);
    if (el) {
        el.textContent = text || '';
        el.classList.toggle('failed', /失败|错误|请先|过期|无法|不正确|不一致/.test(text));
    }
}

const MOBILE_BREAKPOINT = 768;

function isMobileViewport() {
    return window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT}px)`).matches;
}

function setSidebarOpen(open) {
    document.body.classList.toggle('sidebar-open', Boolean(open));
}

function closeSidebar() {
    setSidebarOpen(false);
}

function toggleSidebar() {
    setSidebarOpen(!document.body.classList.contains('sidebar-open'));
}

function syncSidebarState() {
    if (!isMobileViewport()) {
        closeSidebar();
    }
}

const pageTitles = {
    dashboard: '仪表盘',
    posts: '文章管理',
    comments: '留言审核',
    columns: '专栏管理',
    portfolio: '作品集管理',
    settings: '网站设置'
};

function showPanel(panel) {
    history.replaceState(null, '', '#' + panel);
    document.title = pageTitles[panel] + ' | 又来笔记';
    if (started && panel === 'dashboard') loadDashboard();
    if (started && panel === 'comments') loadComments();
    const panels = document.querySelectorAll('[data-panel]');
    panels.forEach(p => (p.style.display = p.getAttribute('data-panel') === panel ? '' : 'none'));

    document.querySelectorAll('.sidebar-link').forEach(t => t.classList.toggle('active', t.getAttribute('data-tab') === panel));

    const titleEl = document.getElementById('page-title');
    if (titleEl && pageTitles[panel]) {
        titleEl.textContent = pageTitles[panel];
    }

    if (isMobileViewport()) {
        closeSidebar();
    }
}

async function checkSession() {
    const token = getToken();
    if (!token) return false;
    try {
        const res = await fetch('/api/admin/me',{headers:{'x-admin-token': token}});
        if (!res.ok) return false;
        const data = await res.json();
        return Boolean(data?.success);
    } catch {
        return false;
    }
}

const byId = id => document.getElementById(id);
const dirty = new Set();
const columnNames = new Map();
let firstRun = false;
let started = false;
function changed(panel, value = true) {
    if (value) dirty.add(panel);
    else dirty.delete(panel);
    document.querySelector('[data-tab="' + panel + '"]').classList.toggle('dirty', value);
    setStatus(panel + '-status', value ? '修改尚未保存' : '已保存');
}
window.addEventListener('beforeunload', e => {
    if (dirty.size) { e.preventDefault(); e.returnValue = ''; }
});

async function showLogin(message = '') {
    closeSidebar();
    byId('app-panel').style.display = byId('sidebar').style.display = 'none';
    byId('login-panel').style.display = '';
    const button = byId('btn-login');
    button.disabled = true;
    try {
        const response = await fetch('/api/admin/session', { cache: 'no-store' });
        if (!response.ok) throw Error();
        const info = await response.json();
        firstRun = info.canSetup;
        byId('login-heading').textContent = firstRun ? '设置管理员密码' : '管理员登录';
        byId('admin-password').autocomplete = firstRun ? 'new-password' : 'current-password';
        byId('confirm-password').hidden = !firstRun;
        byId('login-hint').textContent = firstRun ? '首次使用，请设置 10 至 200 位密码。密码仅用于本地后台。'
            : info.configured ? '使用管理员密码继续。' : '未设置密码。请在服务器设置 ADMIN_PASSWORD，或用本机模式启动后初始化。';
        button.textContent = firstRun ? '设置密码并登录' : '登录';
        button.disabled = !firstRun && !info.configured;
        setStatus('login-status', message);
        byId('admin-password').focus();
    } catch { setStatus('login-status','无法连接后台，请刷新页面重试。'); }
}

async function login(event) {
    event.preventDefault();
    const button = byId('btn-login');
    if (button.disabled) return;
    const password = byId('admin-password').value.trim();
    if (!password) return setStatus('login-status','请输入管理员密码');
    if (firstRun && password !== byId('confirm-password').value.trim()) return setStatus('login-status','两次输入的密码不一致');
    button.disabled = true;
    try {
        const response = await fetch('/api/admin/' + (firstRun ? 'setup' : 'login'), {
            method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({password})
        });
        const result = await response.json();
        if (!response.ok || !result.token) throw Error(result.message || '登录失败');
        setToken(result.token);
        byId('login-form').reset();
        await boot();
    } catch (e) {
        setStatus('login-status', e.message);
    } finally { button.disabled = false; }
}

async function logout() {
    if (dirty.size && !confirm('有尚未保存的修改，确定放弃并退出？')) return;
    try { await api('/api/admin/logout', {method:'POST'}); }
    finally {
        dirty.clear();
        setToken('');
        location.reload();
    }
}

function buildActionButtons(actions) {
    const wrap = document.createElement('div');
    wrap.className = 'cell-actions';
    actions.forEach(a => wrap.appendChild(a));
    return wrap;
}

function buildBtn(text, cls, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `btn ${cls || ''}`.trim();
    btn.textContent = text;
    btn.onclick = onClick;
    return btn;
}

const postsState = {
    all: [],
    keyword: '',
    dateFrom: '',
    dateTo: '',
    page: 1,
    pageSize: 10
};

function getPostDateValue(postDate) {
    const match = String(postDate || '').match(/(\d{4})\D(\d{1,2})\D(\d{1,2})/);
    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (!year || !month || !day) return null;

    const dt = new Date(year, month - 1, day);
    if (Number.isNaN(dt.getTime())) return null;
    dt.setHours(0, 0, 0, 0);
    return dt.getTime();
}

function getFilteredPosts() {
    const keyword = postsState.keyword.trim().toLowerCase();
    const fromDate = postsState.dateFrom ? new Date(`${postsState.dateFrom}T00:00:00`).getTime() : null;
    const toDate = postsState.dateTo ? new Date(`${postsState.dateTo}T23:59:59.999`).getTime() : null;

    return postsState.all.filter((post) => {
        const searchable = [
            post.id,
            post.title,
            post.date,
            post.columnId, columnNames.get(post.columnId)
        ].filter(Boolean).join(' ').toLowerCase();

        if (keyword && !searchable.includes(keyword)) return false;

        if (fromDate !== null || toDate !== null) {
            const postDate = getPostDateValue(post.date);
            if (postDate === null) return false;
            if (fromDate !== null && postDate < fromDate) return false;
            if (toDate !== null && postDate > toDate) return false;
        }

        return true;
    });
}

function updatePostsMeta(total, filtered, start, end) {
    const metaEl = document.getElementById('posts-meta');
    if (!metaEl) return;

    const filterTips = [];
    if (postsState.keyword.trim()) filterTips.push(`\u5173\u952e\u8bcd\u201c${postsState.keyword.trim()}\u201d`);
    if (postsState.dateFrom || postsState.dateTo) {
        filterTips.push(`\u65e5\u671f ${postsState.dateFrom || '\u4e0d\u9650'} ~ ${postsState.dateTo || '\u4e0d\u9650'}`);
    }

    if (!filtered) {
        metaEl.textContent = `\u5171 ${total} \u7bc7\uff0c\u672a\u627e\u5230\u5339\u914d\u6587\u7ae0${filterTips.length ? `\uff08${filterTips.join('\uff0c')}\uff09` : ''}`;
        return;
    }

    metaEl.textContent = `\u5171 ${total} \u7bc7\uff0c\u7b5b\u9009\u540e ${filtered} \u7bc7\uff0c\u5f53\u524d\u663e\u793a ${start}-${end}${filterTips.length ? `\uff08${filterTips.join('\uff0c')}\uff09` : ''}`;
}

function normalizePostsDateRange() {
    if (!postsState.dateFrom || !postsState.dateTo) return;
    if (postsState.dateFrom <= postsState.dateTo) return;

    const tmp = postsState.dateFrom;
    postsState.dateFrom = postsState.dateTo;
    postsState.dateTo = tmp;

    const fromInput = document.getElementById('posts-date-from');
    const toInput = document.getElementById('posts-date-to');
    if (fromInput) fromInput.value = postsState.dateFrom;
    if (toInput) toInput.value = postsState.dateTo;
}

function createPageButton(label, onClick, options = {}) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `btn page-btn${options.active ? ' active' : ''}`;
    btn.textContent = label;
    btn.disabled = Boolean(options.disabled);
    if (typeof onClick === 'function' && !btn.disabled) {
        btn.addEventListener('click', onClick);
    }
    return btn;
}

function buildPageList(totalPages, currentPage) {
    if (totalPages <= 7) {
        return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const pages = [1];
    const left = Math.max(2, currentPage - 1);
    const right = Math.min(totalPages - 1, currentPage + 1);

    if (left > 2) pages.push('...');
    for (let i = left; i <= right; i++) pages.push(i);
    if (right < totalPages - 1) pages.push('...');
    pages.push(totalPages);
    return pages;
}

function renderPostsPagination(totalItems) {
    const pager = document.getElementById('posts-pagination');
    if (!pager) return;

    pager.innerHTML = '';

    const totalPages = Math.max(1, Math.ceil(totalItems / postsState.pageSize));
    if (postsState.page > totalPages) postsState.page = totalPages;

    const prevBtn = createPageButton('上一页', () => {
        postsState.page -= 1;
        renderPostsTable();
    }, { disabled: postsState.page <= 1 });
    pager.appendChild(prevBtn);

    buildPageList(totalPages, postsState.page).forEach((page) => {
        if (page === '...') {
            const dot = document.createElement('span');
            dot.className = 'page-ellipsis';
            dot.textContent = '...';
            pager.appendChild(dot);
            return;
        }

        pager.appendChild(createPageButton(String(page), () => {
            postsState.page = page;
            renderPostsTable();
        }, { active: page === postsState.page }));
    });

    const nextBtn = createPageButton('下一页', () => {
        postsState.page += 1;
        renderPostsTable();
    }, { disabled: postsState.page >= totalPages });
    pager.appendChild(nextBtn);
}

function renderPostsTable() {
    const tbody = document.getElementById('posts-tbody');
    if (!tbody) return;

    const filteredPosts = getFilteredPosts();
    const total = filteredPosts.length;
    const totalPages = Math.max(1, Math.ceil(total / postsState.pageSize));
    if (postsState.page > totalPages) postsState.page = totalPages;

    const startIndex = (postsState.page - 1) * postsState.pageSize;
    const pagePosts = filteredPosts.slice(startIndex, startIndex + postsState.pageSize);

    tbody.innerHTML = '';

    if (!pagePosts.length) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 5;
        td.className = 'empty-state';
        td.textContent = '暂无数据';
        tr.appendChild(td);
        tbody.appendChild(tr);
        updatePostsMeta(postsState.all.length, total, 0, 0);
        renderPostsPagination(total);
        return;
    }

    pagePosts.forEach((p, idx) => {
        const tr = document.createElement('tr');

        const tdIndex = document.createElement('td');
        tdIndex.className = 'mono posts-index-cell';
        tdIndex.textContent = String(startIndex + idx + 1);
        tdIndex.dataset.label = '序号';

        const tdTitle = document.createElement('td');
        tdTitle.className = 'posts-title-cell';
        const a = document.createElement('a');
        a.href = `/posts/${encodeURIComponent(p.id)}`;
        a.textContent = p.title || p.id;
        a.className = 'posts-title-link';
        tdTitle.appendChild(a);
        tdTitle.dataset.label = '标题';

        const tdDate = document.createElement('td');
        tdDate.textContent = p.date || '';
        tdDate.dataset.label = '日期';

        const tdCol = document.createElement('td');
        tdCol.textContent = columnNames.get(p.columnId) || p.columnId || '未分类';
        tdCol.dataset.label = '专栏';

        const tdActions = document.createElement('td');
        const btnEdit = buildBtn('编辑', '', () => (window.location.href = `/editor.html?id=${encodeURIComponent(p.id)}`));
        const btnDel = buildBtn('删除', 'btn-danger', async () => {
            if (!confirm('删除这篇文章及其所有评论？此操作无法撤销。')) return;
            await deletePost(p.id);
        });
        tdActions.appendChild(buildActionButtons([btnEdit, btnDel]));
        tdActions.dataset.label = '操作';

        tr.appendChild(tdIndex);
        tr.appendChild(tdTitle);
        tr.appendChild(tdDate);
        tr.appendChild(tdCol);
        tr.appendChild(tdActions);
        tbody.appendChild(tr);
    });

    updatePostsMeta(postsState.all.length, total, startIndex + 1, startIndex + pagePosts.length);
    renderPostsPagination(total);
}

async function loadPosts() {
    const tbody = document.getElementById('posts-tbody');
    if (!tbody) return;
    setStatus('posts-status', '加载中...');

    try {
        const res = await fetch('/posts.json');
        const posts = await res.json();
        postsState.all = Array.isArray(posts) ? posts : [];
        renderPostsTable();
        setStatus('posts-status', '');
    } catch {
        postsState.all = [];
        renderPostsTable();
        setStatus('posts-status', '加载失败');
    }
}

async function deletePost(id) {
    setStatus('posts-status', '删除中...');
    try {
        const res = await api('/api/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
        });
        const data = await res.json();
        if (!res.ok || !data?.success) throw new Error(data?.message || 'FAILED');
        setStatus('posts-status', '已删除');
        await Promise.all([loadPosts(),loadDashboard(),loadComments()]);
        setTimeout(() => setStatus('posts-status', ''), 1500);
    } catch {
        setStatus('posts-status', '删除失败');
    }
}

function buildCommentCard(c) {
    const card = document.createElement('div');
    card.className = 'comment-card-modern';

    // Avatar (Initials)
    const avatar = document.createElement('div');
    avatar.className = 'comment-avatar';
    avatar.textContent = (c.name || '?').charAt(0).toUpperCase();

    // Main Content
    const main = document.createElement('div');
    main.className = 'comment-main';

    // Header
    const header = document.createElement('div');
    header.className = 'comment-header';

    const userInfo = document.createElement('div');
    userInfo.className = 'comment-user-info';

    const authorLine = document.createElement('div');
    authorLine.style.display = 'flex';
    authorLine.style.alignItems = 'center';
    authorLine.style.gap = '8px';

    const author = document.createElement('span');
    author.className = 'comment-author';
    author.textContent = c.name;

    // Status Badge
    const statusBadge = document.createElement('span');
    statusBadge.className = 'pill';
    statusBadge.style.fontSize = '11px';
    if (c.status === 'approved') {
        statusBadge.textContent = '已通过';
        statusBadge.style.color = 'var(--success)';
        statusBadge.style.background = '#dcfce7';
    } else if (c.status === 'rejected') {
        statusBadge.textContent = '已拒绝';
        statusBadge.style.color = 'var(--danger)';
        statusBadge.style.background = '#fee2e2';
    } else {
        statusBadge.textContent = '待审核';
        statusBadge.style.color = 'var(--warning)';
        statusBadge.style.background = '#fef3c7';
    }

    authorLine.append(author, statusBadge);

    const time = document.createElement('span');
    time.className = 'comment-time';
    time.textContent = formatDateTime(c.createdAt) + (c.contact ? ` • ${c.contact}` : '');

    userInfo.append(authorLine, time);

    // Context (Source)
    const context = document.createElement('div');
    context.className = 'comment-context';
    context.textContent = c._scope === 'site' ? '留言板' : `文章: ${c.postId}`;
    if (c._scope === 'post') {
        context.style.cursor = 'pointer';
        context.onclick = () => window.open(`/posts/${encodeURIComponent(c.postId)}`, '_blank');
    }

    header.append(userInfo, context);

    // Content Text
    const text = document.createElement('div');
    text.className = 'comment-text collapsed';
    text.textContent = c.content;

    // Toggle Read More
    const toggleBtn = document.createElement('button');
    toggleBtn.className = 'btn-text';
    toggleBtn.textContent = '展开全文';
    toggleBtn.style.display = 'none';

    // Check text length
    if (c.content && c.content.length > 100) {
        toggleBtn.style.display = 'inline-block';
        toggleBtn.onclick = () => {
            if (text.classList.contains('collapsed')) {
                text.classList.remove('collapsed');
                toggleBtn.textContent = '收起';
            } else {
                text.classList.add('collapsed');
                toggleBtn.textContent = '展开全文';
            }
        };
    } else {
        text.classList.remove('collapsed');
    }

    // Actions
    const actions = document.createElement('div');
    actions.className = 'comment-actions';

    const createActionBtn = (icon, cls, title, onClick) => {
        const btn = document.createElement('button');
        btn.className = `action-btn ${cls}`;
        btn.title = title;
        btn.setAttribute('aria-label', title);
        btn.innerHTML = icon;
        btn.onclick = onClick;
        return btn;
    };

    if (c.status !== 'approved') {
        actions.appendChild(createActionBtn(
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>',
            'approve', '通过',
            () => moderateComment(c._scope, c, 'approve')
        ));
    }

    if (c.status !== 'rejected') {
        actions.appendChild(createActionBtn(
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
            'reject', '拒绝',
            () => moderateComment(c._scope, c, 'reject')
        ));
    }

    actions.appendChild(createActionBtn(
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
        'delete', '删除',
        () => {
            if (confirm('确定删除该留言？')) moderateComment(c._scope, c, 'delete');
        }
    ));

    main.append(header, text, toggleBtn, actions);
    if (c._scope === 'site') {
        for (const reply of c.replies || []) {
            const quote = document.createElement('blockquote');
            quote.className = 'admin-reply';
            quote.textContent = '作者回复 · ' + formatDateTime(reply.createdAt) + '\n' + reply.content;
            const remove = buildBtn('删除回复', 'btn-danger', () => {
                if (confirm('确定删除这条回复？')) moderateComment('site', reply, 'delete');
            });
            quote.append(remove);
            main.append(quote);
        }
        if (c.status === 'approved') {
            const form = document.createElement('form');
            form.hidden = true;
            form.className = 'reply-box';
            form.innerHTML = '<textarea class="input" rows="3" maxlength="800" required placeholder="以作者身份回复…" aria-label="回复内容"></textarea><button class="btn btn-primary">发布回复</button>';
            actions.append(buildBtn('回复', '', () => {
                form.hidden = !form.hidden;
                if (!form.hidden) form.firstChild.focus();
            }));
            form.onsubmit = async event => {
                event.preventDefault();
                const content = form.firstChild.value.trim();
                if (!content) return form.firstChild.focus();
                form.lastChild.disabled = true;
                try {
                    const res = await api('/api/comments/site/'+encodeURIComponent(c.id)+'/reply', {
                        method:'POST', headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'作者',content})
                    });
                    if (!res.ok) throw Error();
                    await loadComments();
                } catch { setStatus('comments-status-text','回复失败，请重试'); }
                finally { form.lastChild.disabled = false; }
            };
            main.append(form);
        }
    }
    card.append(avatar, main);

    return card;
}

let commentRequest = 0;
async function loadComments() {
    const request = ++commentRequest;
    const status = (document.getElementById('comments-status')?.value || 'pending').toString();
    setStatus('comments-status-text', '加载中...');

    const container = document.getElementById('comments-list-container');
    if (container) container.innerHTML = '';

    try {
        const queryStatus = status;

        const res = await api(`/api/admin/comments?scope=all&status=${encodeURIComponent(queryStatus)}`);
        const data = await res.json();
        if (!res.ok || !data?.success) throw new Error(data?.message || 'FAILED');

        if(request !== commentRequest) return;
        const site = Array.isArray(data.data?.site) ? data.data.site : [];
        const posts = Array.isArray(data.data?.posts) ? data.data.posts : [];

        // Merge and sort
        const allComments = [
            ...site.map(c => ({...c, _scope: 'site'})),
            ...posts.map(c => ({...c, _scope: 'post'}))
        ];
        allComments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        if (container) {
            if (allComments.length === 0) {
                container.innerHTML = '<div class="empty-state">暂无数据</div>';
            } else {
                allComments.forEach(c => container.appendChild(buildCommentCard(c)));
            }
        }

        setStatus('comments-status-text', '共 ' + allComments.length + ' 条');
    } catch {
        if (request === commentRequest) setStatus('comments-status-text', '加载失败');
    }
}

async function moderateComment(scope, comment, action) {
    setStatus('comments-status-text', '提交中...');
    try {
        const payload = {
            scope,
            action,
            commentId: comment.id
        };
        if (scope === 'post') payload.postId = comment.postId;

        const res = await api('/api/admin/comments/moderate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok || !data?.success) throw new Error(data?.message || 'FAILED');
        await Promise.all([loadComments(),loadDashboard()]);

    } catch {
        setStatus('comments-status-text', '操作失败');
    }
}

const collections = {
    columns: { key:'columns', label:'专栏', button:'btn-add-column' },
    portfolio: { key:'items', label:'作品', button:'btn-add-portfolio' }
};

function buildCard(type, item = {}) {
    const work = type === 'portfolio';
    const card = document.createElement('article');
    card.className = 'admin-card';
    const id = item.id || (work ? 'work-' : 'col-') +
        Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2,'0')).join('');
    const cover = buildBtn('', 'card-cover', () => chooseImage(setCover));
    cover.className = 'card-cover';
    cover.title = '选择封面';
    const image = document.createElement('img');
    image.alt = '';
    image.onerror = () => { image.hidden = true; };
    const hint = document.createElement('span');
    hint.className = 'upload-hint';
    cover.append(image,hint);
    let src;
    function setCover(url) {
        src = url || '';
        image.hidden = !src;
        if (src) image.src = src;
        hint.textContent = src ? '更换封面' : '＋ 添加封面';
        changed(type);
    }
    src = item.cover || '';
    image.hidden = !src;
    if (src) image.src = src;
    hint.textContent = src ? '更换封面' : '＋ 添加封面';
    const fields = document.createElement('div');
    fields.className = 'card-content';
    function field(label, key, max, multiline = false) {
        const wrap = document.createElement('label');
        wrap.className = 'card-field';
        wrap.textContent = label;
        const input = document.createElement(multiline ? 'textarea' : 'input');
        input.className = 'input';
        input.name = key;
        input.maxLength = max;
        input.value = Array.isArray(item[key]) ? item[key].join(', ') : item[key] || '';
        if (multiline) input.rows = 3;
        wrap.append(input);
        fields.append(wrap);
        return input;
    }
    const name = field('名称 *', 'name', work ? 100 : 64);
    const desc = field('描述', 'description', work ? 500 : 120, true);
    let url, tags, status;
    if (work) {
        url = field('作品链接','url',500);
        url.placeholder = 'https://';
        tags = field('标签（逗号分隔）','tags',500);
        status = document.createElement('select');
        status.className = 'input';
        status.setAttribute('aria-label','作品状态');
        for (const text of ['开发中','已上线','已下线']) status.add(new Option(text,text));
        status.value = item.status || '开发中';
        fields.append(status);
    }
    const controls = document.createElement('div');
    controls.className = 'card-controls';
    const move = dir => {
        const target = dir < 0 ? card.previousElementSibling : card.nextElementSibling;
        if (!target) return;
        if (dir < 0) target.before(card); else target.after(card);
        changed(type);
    };
    controls.append(buildBtn('上移','',()=>move(-1)),buildBtn('下移','',()=>move(1)),
        buildBtn('移除封面','',()=>setCover('')),
        buildBtn('删除','btn-danger',()=>{
            if (!work && postsState.all.some(p=>p.columnId === id)) {
                setStatus('columns-status','请先将该专栏下的文章移到其他专栏。');
                return;
            }
            if (name.value && !confirm('移除「' + name.value + '」？保存后生效。')) return;
            card.remove();
            changed(type);
        }));
    fields.append(controls);
    card.append(cover, fields);
    if (work) {
        const drag = buildBtn('⠿', 'card-drag-handle', null);
        drag.title = '拖动排序';
        card.append(drag);
    }
    card.read = () => {
        if (!name.value.trim()) { name.focus(); throw Error('请填写名称后再保存'); }
        const result = { id, name:name.value.trim(), description:desc.value.trim(), cover:src };
        if (work) {
            result.url = url.value.trim();
            result.status = status.value;
            result.tags = tags.value.split(/[,，]/).map(t=>t.trim()).filter(Boolean);
            if (result.tags.some(t=>t.length>30)) { tags.focus(); throw Error('单个标签最多 30 字'); }
        }
        return result;
    };
    return card;
}

function renderCollection(type, rows) {
    const grid = byId(type + '-grid');
    grid.replaceChildren(...rows.map(item=>buildCard(type, item)));
    if (type === 'columns') {
        columnNames.clear();
        rows.forEach(c=>columnNames.set(c.id,c.name));
        renderPostsTable();
    } else enablePortfolioSorting();
}
async function loadCollection(type) {
    const {key,button} = collections[type];
    const add = byId(button), save = byId('btn-save-' + type);
    add.disabled = save.disabled = true;
    setStatus(type+'-status','加载中…');
    try {
        const response = await fetch('/api/'+type);
        const result = await response.json();
        if (!response.ok || !Array.isArray(result[key])) throw Error();
        renderCollection(type, result[key]);
        add.disabled = save.disabled = false;
        setStatus(type+'-status','');
    } catch { setStatus(type+'-status','加载失败，请刷新页面重试。'); }
}
async function saveCollection(type) {
    const {key,button} = collections[type];
    const grid = byId(type+'-grid');
    const add = byId(button), save = byId('btn-save-'+type);
    try {
        const rows = [...grid.children].map(card=>card.read());
        grid.inert = add.disabled = save.disabled = true;
        setStatus(type+'-status','保存中…');
        const response = await api('/api/'+type,{
            method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({[key]:rows})
        });
        const result = await response.json();
        if (!response.ok || !result.success || result[key]?.length !== rows.length) throw Error(result.message || '请重试');
        renderCollection(type,result[key]);
        changed(type,false);
        loadDashboard();
    } catch(e) { setStatus(type+'-status','保存失败，'+e.message); }
    finally { grid.inert = add.disabled = save.disabled = false; }
}

async function boot() {
    if (!await checkSession()) {
        setToken('');
        return showLogin();
    }
    byId('login-panel').style.display = 'none';
    byId('app-panel').style.display = byId('sidebar').style.display = '';
    if (started) {
        return Promise.all([loadDashboard(),loadComments(),loadPosts(),
            !dirty.has('settings') && loadSettings(),
            !dirty.has('columns') && loadCollection('columns'),
            !dirty.has('portfolio') && loadCollection('portfolio')]);
    }
    const panel = location.hash.slice(1);
    showPanel(Object.hasOwn(pageTitles,panel) ? panel : 'dashboard');
    started = true;
    await Promise.all([loadDashboard(),loadPosts(),loadComments(),loadSettings(),loadCollection('columns'),loadCollection('portfolio')]);
}

let activePortfolioDragCard = null;

function cleanupPortfolioDragging(grid) {
    if (!grid) return;

    grid.querySelectorAll('.admin-card').forEach((card) => {
        card.classList.remove('drag-ready', 'dragging', 'drag-over-before', 'drag-over-after');
        card.draggable = false;
    });

    activePortfolioDragCard = null;
}

function enablePortfolioSorting() {
    const grid = document.getElementById('portfolio-grid');
    if (!grid || grid.dataset.sortableBound === '1') return;

    grid.dataset.sortableBound = '1';

    grid.addEventListener('pointerdown', (event) => {
        const handle = event.target.closest('.card-drag-handle');
        if (!handle) return;

        const card = handle.closest('.admin-card');
        if (!card) return;

        activePortfolioDragCard = card;
        card.draggable = true;
        card.classList.add('drag-ready');
    });

    grid.addEventListener('dragstart', (event) => {
        const card = event.target.closest('.admin-card');
        if (!card || card !== activePortfolioDragCard) {
            event.preventDefault();
            return;
        }

        card.classList.add('dragging');
        if (event.dataTransfer) {
            event.dataTransfer.effectAllowed = 'move';
            event.dataTransfer.setData('text/plain', card._getPortfolioData?.().id || 'portfolio-card');
        }
    });

    grid.addEventListener('dragover', (event) => {
        if (!activePortfolioDragCard) return;
        event.preventDefault();

        const target = event.target.closest('.admin-card');
        if (!target || target === activePortfolioDragCard) return;

        grid.querySelectorAll('.admin-card').forEach((card) => {
            card.classList.remove('drag-over-before', 'drag-over-after');
        });

        const rect = target.getBoundingClientRect();
        const placeAfter = event.clientY > rect.top + rect.height / 2;
        target.classList.add(placeAfter ? 'drag-over-after' : 'drag-over-before');

        changed('portfolio');
        if (placeAfter) {
            grid.insertBefore(activePortfolioDragCard, target.nextSibling);
        } else {
            grid.insertBefore(activePortfolioDragCard, target);
        }
    });

    grid.addEventListener('dragleave', (event) => {
        const target = event.target.closest('.admin-card');
        if (!target) return;
        target.classList.remove('drag-over-before', 'drag-over-after');
    });

    grid.addEventListener('drop', (event) => {
        if (!activePortfolioDragCard) return;
        event.preventDefault();
    });

    grid.addEventListener('dragend', () => cleanupPortfolioDragging(grid));

    grid.addEventListener('pointerup', () => {
        if (activePortfolioDragCard && !activePortfolioDragCard.classList.contains('dragging')) {
            cleanupPortfolioDragging(grid);
        }
    });
}

async function loadDashboard() {
    setStatus('dashboard-status', '加载中...');
    try {
        const res = await api('/api/admin/dashboard');
        const data = await res.json();
        if (!res.ok || !data?.success) throw new Error(data?.message || 'FAILED');

        const overview = data.data.overview || {};
        document.getElementById('dash-total-posts').textContent = overview.totalPosts || 0;
        document.getElementById('dash-total-columns').textContent = overview.totalColumns || 0;
        document.getElementById('dash-total-visits').textContent = overview.totalVisits || 0;
        document.getElementById('dash-pending-comments').textContent = overview.pendingComments || 0;

        byId('stat-columns').textContent = overview.totalColumns;
        byId('stat-visits').textContent = overview.totalVisits;
        byId('stat-site-comments').textContent = overview.totalSiteComments;
        byId('stat-post-comments').textContent = overview.totalPostComments;
        renderMainChart(data.data.postsByMonth || []);
        renderTimeline(data.data.recentPosts || [], data.data.recentComments || []);

        setStatus('dashboard-status', '');
    } catch (e) {
        console.error(e);
        setStatus('dashboard-status', '加载失败');
    }
}

function renderMainChart(data) {
    const chart = byId('main-chart');
    const max = Math.max(1, ...data.map(d => d.count));
    chart.replaceChildren(...data.map(({month,count})=>{
        const bar = document.createElement('div');
        bar.title = month + ' · ' + count + ' 篇';
        const label = document.createElement('span');
        label.textContent = Number(month.slice(-2)) + '月';
        const column = document.createElement('b');
        column.style.height = (count/max*80) + '%';
        column.dataset.count = count;
        bar.append(column,label);
        return bar;
    }));
}

function renderTimeline(posts, comments) {
    const container = document.getElementById('activity-timeline');
    if (!container) return;
    container.innerHTML = '';

    const activities = [
        ...posts.map(p => ({ type: 'post', date: p.date, title: '发布文章', desc: p.title, id: p.id })),
        ...comments.map(c => ({ type: 'comment', date: c.createdAt, title: '新留言', desc: `${c.name}: ${c.content}`, id: c.id }))
    ];

    activities.sort((a, b) => new Date(b.date) - new Date(a.date));
    const recent = activities.slice(0, 8);

    if (recent.length === 0) {
        container.innerHTML = '<div class="empty-state">暂无动态</div>';
        return;
    }

    recent.forEach(item => {
        const el = document.createElement('div');
        el.className = 'timeline-item';
        el.innerHTML = `
            <div class="timeline-marker ${item.type}"></div>
            <div class="timeline-content">
                <span class="timeline-time">${formatDateTime(item.date)}</span>
                <span class="timeline-title">${item.title}</span>
                <div class="timeline-desc text-truncate"></div>
            </div>
        `;
        el.querySelector('.timeline-desc').textContent = item.desc;
        container.appendChild(el);
    });
}

document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.sidebar-link').forEach(btn => {
        btn.addEventListener('click', () => showPanel(btn.getAttribute('data-tab')));
    });

    const menuToggleBtn = document.getElementById('mobile-menu-toggle');
    if (menuToggleBtn) menuToggleBtn.addEventListener('click', toggleSidebar);

    const sidebarCloseBtn = document.getElementById('sidebar-close-btn');
    if (sidebarCloseBtn) sidebarCloseBtn.addEventListener('click', closeSidebar);

    const sidebarBackdrop = document.getElementById('sidebar-backdrop');
    if (sidebarBackdrop) sidebarBackdrop.addEventListener('click', closeSidebar);

    window.addEventListener('resize', syncSidebarState);
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') closeSidebar();
    });

    const refreshDashboard = document.getElementById('btn-refresh-dashboard');
    if (refreshDashboard) refreshDashboard.addEventListener('click', loadDashboard);

    document.querySelectorAll('[data-goto]').forEach(btn => {
        btn.addEventListener('click', () => {
            byId('comments-status').value = 'pending';
            showPanel(btn.dataset.goto);
        });
    });

    byId('login-form').onsubmit = login;

    const logoutBtn = document.getElementById('btn-logout');
    if (logoutBtn) logoutBtn.addEventListener('click', logout);

    const refreshPosts = document.getElementById('btn-refresh-posts');
    if (refreshPosts) refreshPosts.addEventListener('click', loadPosts);
    const postsSearchInput = document.getElementById('posts-search-input');
    const postsDateFromInput = document.getElementById('posts-date-from');
    const postsDateToInput = document.getElementById('posts-date-to');
    if (postsSearchInput) {
        postsSearchInput.addEventListener('input', () => {
            postsState.keyword = postsSearchInput.value || '';
            postsState.page = 1;
            renderPostsTable();
        });
    }
    const handlePostsDateChange = () => {
        postsState.dateFrom = postsDateFromInput?.value || '';
        postsState.dateTo = postsDateToInput?.value || '';
        normalizePostsDateRange();
        postsState.page = 1;
        renderPostsTable();
    };
    if (postsDateFromInput) postsDateFromInput.addEventListener('change', handlePostsDateChange);
    if (postsDateToInput) postsDateToInput.addEventListener('change', handlePostsDateChange);
    const clearPostsSearchBtn = document.getElementById('btn-clear-posts-search');
    if (clearPostsSearchBtn) {
        clearPostsSearchBtn.addEventListener('click', () => {
            if (postsSearchInput) postsSearchInput.value = '';
            if (postsDateFromInput) postsDateFromInput.value = '';
            if (postsDateToInput) postsDateToInput.value = '';
            postsState.keyword = '';
            postsState.dateFrom = '';
            postsState.dateTo = '';
            postsState.page = 1;
            renderPostsTable();
        });
    }
    const refreshComments = document.getElementById('btn-refresh-comments');
    if (refreshComments) refreshComments.addEventListener('click', loadComments);
    const commentsStatus = document.getElementById('comments-status');
    if (commentsStatus) commentsStatus.addEventListener('change', loadComments);

    const saveSettings = document.getElementById('btn-save-settings');
    if (saveSettings) saveSettings.addEventListener('click', saveSettingsHandler);

    bindEditors();

    boot();
});

let settingsData = null;

async function loadSettings() {
    byId('btn-save-settings').disabled = true;
    qs('.settings-grid').inert = true;
    setStatus('settings-status', '加载中...');
    try {
        const res = await api('/api/admin/settings');
        const data = await res.json();
        if (!res.ok || !data?.success) throw new Error(data?.message || 'FAILED');

        settingsData = data.data;
        const config = data.data.config || {};
        const stats = data.data.stats || {};
        const env = data.data.env || {};

        const owner = config.owner || {};
        const social = config.social || {};
        const footer = config.footer || {};
        const seo = config.seo || {};

        setFieldValue('cfg-owner-name', owner.name);
        setFieldValue('cfg-owner-title', owner.title);

        // Handle Avatar specifically
        const avatarInput = document.getElementById('cfg-owner-avatar');
        const avatarImg = document.getElementById('cfg-owner-avatar-img');
        if (avatarInput) avatarInput.value = owner.avatar || '';
        if (avatarImg) avatarImg.src = owner.avatar || '/img/head.jpg';

        setFieldValue('cfg-owner-bio', owner.bio);

        setFieldValue('cfg-social-github', social.github?.url);
        setFieldValue('cfg-social-bilibili', social.bilibili?.url);
        setFieldValue('cfg-social-qq', social.qq?.url);
        setFieldValue('cfg-social-email', social.email?.url);
        setFieldValue('cfg-social-douyin', social.douyin?.url);

        setFieldValue('cfg-footer-copyright', footer.copyright);
        setFieldValue('cfg-footer-marquee', footer.marquee);

        setFieldValue('cfg-seo-siteurl', seo.siteUrl);

        document.getElementById('stat-visits').textContent = stats.visits || 0;
        document.getElementById('stat-columns').textContent = data.data.columnsCount || 0;
        document.getElementById('stat-site-comments').textContent = stats.siteComments || 0;
        document.getElementById('stat-post-comments').textContent = stats.postComments || 0;

        updateEnvStatus('env-deepseek', env.DEEPSEEK_API_KEY);
        updateEnvStatus('env-r2', env.imageStorage);
        updateEnvStatus('env-admin-pw', env.ADMIN_PASSWORD);
        byId('btn-save-settings').disabled = false;
        qs('.settings-grid').inert = false;

        setStatus('settings-status', '');
    } catch (e) {
        console.error(e);
        setStatus('settings-status', '加载失败');
    }
}

function setFieldValue(id, value) {
    const el = document.getElementById(id);
    if (el) el.value = value || '';

}

function getFieldValue(id) {
    const el = document.getElementById(id);
    return el ? (el.value || '').trim() : '';
}

function updateEnvStatus(id, value) {
    const el = document.getElementById(id);
    if (!el) return;
    if (value && value.includes('*')) {
        el.textContent = '已配置';
        el.className = 'env-value configured';
    } else if (value) {
        el.textContent = value;
        el.className = 'env-value configured';
    } else {
        el.textContent = '未配置';
        el.className = 'env-value not-configured';
    }
}

async function saveSettingsHandler() {
    byId('btn-save-settings').disabled = true;
    qs('.settings-grid').inert = true;
    setStatus('settings-status', '保存中...');

    const config = {
        owner: {
            name: getFieldValue('cfg-owner-name'),
            title: getFieldValue('cfg-owner-title'),
            avatar: getFieldValue('cfg-owner-avatar'),
            bio: getFieldValue('cfg-owner-bio')
        },
        social: {
            github: { url: getFieldValue('cfg-social-github'), icon: 'fab fa-github', label: 'GitHub' },
            bilibili: { url: getFieldValue('cfg-social-bilibili'), icon: 'fab fa-bilibili', label: 'Bilibili' },
            qq: { url: getFieldValue('cfg-social-qq'), icon: 'fab fa-qq', label: 'QQ' },
            email: { url: getFieldValue('cfg-social-email'), icon: 'fas fa-envelope', label: 'Email' },
            douyin: { url: getFieldValue('cfg-social-douyin'), icon: 'fab fa-tiktok', label: 'Douyin' }
        },
        footer: {
            copyright: getFieldValue('cfg-footer-copyright'),
            marquee: getFieldValue('cfg-footer-marquee')
        },
        features: settingsData?.config?.features || {},
        seo: {
            siteUrl: getFieldValue('cfg-seo-siteurl'),
            postSubdomainBase: settingsData?.config?.seo?.postSubdomainBase || ''
        }
    };

    try {
        const res = await api('/api/admin/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ config })
        });
        const data = await res.json();
        if (!res.ok || !data?.success) throw new Error(data?.message || 'FAILED');

        settingsData.config = data.config;
        setFieldValue('cfg-seo-siteurl', data.config.seo.siteUrl);
        setFieldValue('cfg-social-email', data.config.social.email.url);
        setFieldValue('cfg-owner-name', data.config.owner.name);
        changed('settings', false);
    } catch (e) {
        setStatus('settings-status', '保存失败，' + e.message);
    } finally {
        byId('btn-save-settings').disabled = false;
        qs('.settings-grid').inert = false;
    }
}

let onImage;
async function chooseImage(callback) {
    onImage = callback;
    const modal = byId('image-picker-modal');
    const grid = byId('image-grid');
    modal.classList.add('open');
    byId('close-image-picker').focus();
    setStatus('upload-status','');
    grid.textContent = '读取图片中…';
    try {
        const res = await api('/api/images');
        const data = await res.json();
        if (!res.ok || !data.success) throw Error();
        grid.replaceChildren();
        for (const file of data.data) {
            const btn = buildBtn('', 'image-item',()=>finishImage(file.url));
            btn.className = 'image-item';
            btn.title = file.name;
            const img = document.createElement('img');
            img.src = file.url;
            img.alt = file.name;
            img.loading = 'lazy';
            btn.append(img);
            grid.append(btn);
        }
        if (!data.data.length) grid.textContent='暂无本地图片';
    } catch { grid.textContent='图片库读取失败'; }
}
function closeImagePicker() {
    byId('image-picker-modal').classList.remove('open');
    onImage = null;
}
function finishImage(url) {
    onImage?.(url);
    closeImagePicker();
}
function bindEditors() {
    const avatar = byId('avatar-uploader');
    avatar.onclick = () => chooseImage(url=>{
        byId('cfg-owner-avatar').value = url;
        byId('cfg-owner-avatar-img').src = url;
        changed('settings');
    });
    const modal = byId('image-picker-modal');
    byId('close-image-picker').onclick = closeImagePicker;
    modal.onclick = e=>{ if (e.target === modal) closeImagePicker(); };
    document.addEventListener('keydown',e=>{ if(e.key==='Escape') closeImagePicker(); });
    byId('image-upload-input').onchange = async e=>{
        const file = e.target.files[0];
        if (!file) return;
        const target = onImage;
        const form = new FormData();
        form.append('image',file);
        e.target.disabled = true;
        setStatus('upload-status','上传中…');
        try {
            const result = await (await api('/api/upload-image',{method:'POST',body:form})).json();
            if (!result.success) throw Error(result.message);
            if (target && target===onImage) finishImage(result.url);
        } catch(err) { setStatus('upload-status','上传失败，'+err.message); }
        finally { e.target.disabled = false; e.target.value=''; }
    };
    for (const [type, {button}] of Object.entries(collections)) {
        const grid = byId(type+'-grid');
        byId(button).onclick = ()=>{
            const card = buildCard(type);
            grid.prepend(card);
            card.querySelector('input').focus();
            changed(type);
        };
        byId('btn-save-'+type).onclick = ()=>saveCollection(type);
        grid.oninput = ()=>changed(type);
    }
    document.querySelector('.settings-grid').oninput = ()=>changed('settings');
    const limits = {'cfg-owner-name':50,'cfg-owner-title':100,'cfg-owner-bio':200,'cfg-footer-copyright':200,'cfg-seo-siteurl':200};
    document.querySelectorAll('.settings-grid .input').forEach(el=>el.maxLength=limits[el.id] || 500);
    document.querySelectorAll('.form-row').forEach(row=>{
        const input = row.querySelector('.input');
        if(input) row.querySelector('label').htmlFor = input.id;
    });
}
