// admin-panel/app.js
'use strict';

const API = ''; // same-origin; server.js serves both API and this panel

const state = { token: localStorage.getItem('arquam_token') || null, user: null };

const ROLE_LABEL = { admin: 'مدیر', architect: 'معمار', customer: 'مشتری' };
const STATUS_LABEL = {
  new: 'جدید', in_review: 'در بررسی', assigned: 'تخصیص‌یافته',
  in_progress: 'در حال اجرا', done: 'انجام‌شده', cancelled: 'لغوشده',
};

// ---------- API helper ----------
async function api(path, options = {}) {
  const res = await fetch(API + path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `خطای ${res.status}`);
  return data;
}

// ---------- Auth ----------
const loginScreen = document.getElementById('loginScreen');
const app = document.getElementById('app');
const loginForm = document.getElementById('loginForm');
const loginError = document.getElementById('loginError');

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.textContent = '';
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  try {
    const { token, user } = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
    state.token = token; state.user = user;
    localStorage.setItem('arquam_token', token);
    enterApp();
  } catch (err) {
    loginError.textContent = err.message;
  }
});

document.getElementById('registerBtn').addEventListener('click', async () => {
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const phone = document.getElementById('regPhone').value.trim();
  const password = document.getElementById('regPassword').value;
  loginError.textContent = '';
  try {
    const { token, user } = await api('/api/auth/register', { method: 'POST', body: JSON.stringify({ name, email, phone, password }) });
    state.token = token; state.user = user;
    localStorage.setItem('arquam_token', token);
    enterApp();
  } catch (err) {
    loginError.textContent = err.message;
  }
});

document.getElementById('logoutBtn').addEventListener('click', () => {
  state.token = null; state.user = null;
  localStorage.removeItem('arquam_token');
  app.classList.add('hidden');
  loginScreen.classList.remove('hidden');
});

async function tryResumeSession() {
  if (!state.token) return;
  try {
    const { user } = await api('/api/auth/me');
    state.user = user;
    enterApp();
  } catch {
    state.token = null;
    localStorage.removeItem('arquam_token');
  }
}

// ---------- App shell / navigation ----------
const TABS_BY_ROLE = {
  admin: [
    { id: 'users', label: 'کاربران', render: renderUsers },
    { id: 'projects', label: 'همه پروژه‌ها', render: renderProjects },
  ],
  architect: [
    { id: 'projects', label: 'پروژه‌های من', render: renderProjects },
  ],
  customer: [
    { id: 'projects', label: 'درخواست‌های من', render: renderProjects },
    { id: 'new-request', label: '+ درخواست جدید', render: renderNewRequest },
  ],
};

function enterApp() {
  loginScreen.classList.add('hidden');
  app.classList.remove('hidden');
  document.getElementById('currentUserLabel').textContent = `${state.user.name} · ${ROLE_LABEL[state.user.role]}`;

  const tabs = TABS_BY_ROLE[state.user.role] || [];
  const navTabs = document.getElementById('navTabs');
  navTabs.innerHTML = '';
  tabs.forEach((tab, i) => {
    const btn = document.createElement('button');
    btn.textContent = tab.label;
    btn.addEventListener('click', () => setActiveTab(tab.id));
    btn.dataset.tabId = tab.id;
    if (i === 0) btn.classList.add('is-active');
    navTabs.appendChild(btn);
  });

  if (tabs.length) setActiveTab(tabs[0].id);
}

function setActiveTab(tabId) {
  const tabs = TABS_BY_ROLE[state.user.role] || [];
  const tab = tabs.find((t) => t.id === tabId);
  if (!tab) return;
  document.querySelectorAll('#navTabs button').forEach((b) => b.classList.toggle('is-active', b.dataset.tabId === tabId));
  tab.render();
}

const appMain = document.getElementById('appMain');
function mount(templateId) {
  const tpl = document.getElementById(templateId);
  appMain.innerHTML = '';
  appMain.appendChild(tpl.content.cloneNode(true));
}

// ---------- Users view (admin only) ----------
async function renderUsers() {
  mount('tpl-users');
  const tbody = document.getElementById('usersTableBody');
  const roleFilter = document.getElementById('roleFilter');

  async function load() {
    tbody.innerHTML = '<tr><td colspan="6">در حال بارگذاری...</td></tr>';
    try {
      const qs = roleFilter.value ? `?role=${roleFilter.value}` : '';
      const { users } = await api(`/api/users${qs}`);
      if (!users.length) { tbody.innerHTML = '<tr><td colspan="6">کاربری یافت نشد.</td></tr>'; return; }
      tbody.innerHTML = users.map((u) => `
        <tr data-id="${u.id}">
          <td>${escapeHtml(u.name)}</td>
          <td>${escapeHtml(u.email)}</td>
          <td>${escapeHtml(u.phone || '—')}</td>
          <td><span class="badge badge--${u.role}">${ROLE_LABEL[u.role]}</span></td>
          <td>${formatDate(u.created_at)}</td>
          <td>
            <button class="btn btn--outline btn--sm" data-action="edit">ویرایش</button>
            <button class="btn btn--ghost btn--sm btn--danger" data-action="delete">حذف</button>
          </td>
        </tr>
      `).join('');
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="6">خطا: ${escapeHtml(err.message)}</td></tr>`;
    }
  }

  roleFilter.addEventListener('change', load);

  tbody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const id = btn.closest('tr').dataset.id;
    if (btn.dataset.action === 'delete') {
      if (!confirm('حذف این کاربر قطعی است. ادامه می‌دهید؟')) return;
      try { await api(`/api/users/${id}`, { method: 'DELETE' }); load(); }
      catch (err) { alert(err.message); }
    } else if (btn.dataset.action === 'edit') {
      const { user } = await api(`/api/users/${id}`);
      openUserDialog(user);
    }
  });

  document.getElementById('newUserBtn').addEventListener('click', () => openUserDialog(null));

  load();
}

// ---------- User create/edit dialog ----------
const userDialog = document.getElementById('userDialog');
const userDialogForm = document.getElementById('userDialogForm');

function openUserDialog(user) {
  document.getElementById('userDialogTitle').textContent = user ? 'ویرایش کاربر' : 'کاربر جدید';
  document.getElementById('userDialogId').value = user ? user.id : '';
  document.getElementById('udName').value = user ? user.name : '';
  document.getElementById('udEmail').value = user ? user.email : '';
  document.getElementById('udEmail').disabled = !!user; // email fixed after creation
  document.getElementById('udPhone').value = user ? (user.phone || '') : '';
  document.getElementById('udRole').value = user ? user.role : 'customer';
  document.getElementById('udPassword').value = '';
  document.getElementById('udPassword').placeholder = user ? '' : 'حداقل ۸ کاراکتر';
  document.getElementById('userDialogNote').textContent = '';
  userDialog.showModal();
}

document.getElementById('userDialogCancel').addEventListener('click', () => userDialog.close());

userDialogForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const note = document.getElementById('userDialogNote');
  const id = document.getElementById('userDialogId').value;
  const payload = {
    name: document.getElementById('udName').value.trim(),
    email: document.getElementById('udEmail').value.trim(),
    phone: document.getElementById('udPhone').value.trim(),
    role: document.getElementById('udRole').value,
  };
  const password = document.getElementById('udPassword').value;
  if (password) payload.password = password;

  try {
    if (id) {
      delete payload.email; // not editable
      await api(`/api/users/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
    } else {
      if (!password) throw new Error('برای کاربر جدید رمز عبور الزامی است');
      await api('/api/users', { method: 'POST', body: JSON.stringify(payload) });
    }
    userDialog.close();
    renderUsers();
  } catch (err) {
    note.textContent = err.message;
    note.classList.add('is-error');
  }
});

// ---------- Projects view (role-aware) ----------
async function renderProjects() {
  mount('tpl-projects');
  document.getElementById('projectsTitle').textContent =
    state.user.role === 'admin' ? 'همه پروژه‌ها' : state.user.role === 'architect' ? 'پروژه‌های تخصیص‌یافته به من' : 'درخواست‌های من';

  const tbody = document.getElementById('projectsTableBody');
  let architects = [];
  if (state.user.role === 'admin') {
    const { users } = await api('/api/users?role=architect');
    architects = users;
  }

  async function load() {
    tbody.innerHTML = '<tr><td colspan="7">در حال بارگذاری...</td></tr>';
    try {
      const { projects } = await api('/api/projects');
      if (!projects.length) { tbody.innerHTML = '<tr><td colspan="7">پروژه‌ای یافت نشد.</td></tr>'; return; }

      tbody.innerHTML = projects.map((p) => `
        <tr data-id="${p.id}">
          <td>${p.customer ? escapeHtml(p.customer.name) : '—'}</td>
          <td>${escapeHtml(p.project_type || '—')}</td>
          <td>${p.area ? `${p.area} متر مربع` : '—'}</td>
          <td class="architect-cell">
            ${state.user.role === 'admin' ? architectSelect(p, architects) : (p.architect ? escapeHtml(p.architect.name) : '—')}
          </td>
          <td class="status-cell">
            ${(state.user.role === 'admin' || state.user.role === 'architect') ? statusSelect(p) : `<span class="badge badge--${p.status}">${STATUS_LABEL[p.status]}</span>`}
          </td>
          <td>${formatDate(p.created_at)}</td>
          <td>${state.user.role === 'admin' ? `<button class="btn btn--ghost btn--sm btn--danger" data-action="delete">حذف</button>` : ''}</td>
        </tr>
      `).join('');
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="7">خطا: ${escapeHtml(err.message)}</td></tr>`;
    }
  }

  function architectSelect(p, architects) {
    const options = ['<option value="">تخصیص‌نداده</option>']
      .concat(architects.map((a) => `<option value="${a.id}" ${p.architect_id === a.id ? 'selected' : ''}>${escapeHtml(a.name)}</option>`));
    return `<select class="status-select architect-select" data-id="${p.id}">${options.join('')}</select>`;
  }

  function statusSelect(p) {
    const options = Object.entries(STATUS_LABEL)
      .map(([val, label]) => `<option value="${val}" ${p.status === val ? 'selected' : ''}>${label}</option>`);
    return `<select class="status-select" data-id="${p.id}">${options.join('')}</select>`;
  }

  tbody.addEventListener('change', async (e) => {
    const sel = e.target.closest('select');
    if (!sel) return;
    const id = sel.dataset.id;
    const payload = sel.classList.contains('architect-select')
      ? { architect_id: sel.value ? Number(sel.value) : null, status: sel.value ? 'assigned' : 'in_review' }
      : { status: sel.value };
    try { await api(`/api/projects/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }); load(); }
    catch (err) { alert(err.message); load(); }
  });

  tbody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action="delete"]');
    if (!btn) return;
    if (!confirm('حذف این پروژه قطعی است. ادامه می‌دهید؟')) return;
    const id = btn.closest('tr').dataset.id;
    try { await api(`/api/projects/${id}`, { method: 'DELETE' }); load(); }
    catch (err) { alert(err.message); }
  });

  load();
}

// ---------- New request view (customer only) ----------
function renderNewRequest() {
  mount('tpl-new-request');
  const form = document.getElementById('newRequestForm');
  const note = document.getElementById('newRequestNote');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    note.textContent = '';
    const payload = {
      project_type: document.getElementById('reqType').value,
      area: Number(document.getElementById('reqArea').value) || null,
      budget: document.getElementById('reqBudget').value.trim(),
      message: document.getElementById('reqMessage').value.trim(),
    };
    try {
      await api('/api/projects', { method: 'POST', body: JSON.stringify(payload) });
      note.classList.remove('is-error');
      note.textContent = 'درخواست شما با موفقیت ثبت شد.';
      form.reset();
    } catch (err) {
      note.classList.add('is-error');
      note.textContent = err.message;
    }
  });
}

// ---------- Helpers ----------
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function formatDate(iso) {
  if (!iso) return '—';
  return iso.slice(0, 10);
}

tryResumeSession();
