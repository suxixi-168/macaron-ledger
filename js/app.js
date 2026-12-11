import {
  MACARON_PALETTE,
  THEME_KEY,
  currentMonthStr,
  formatCurrency,
  formatMonthLabel,
  parseTagsInput,
  shiftMonth,
  store,
  todayStr,
} from './store.js';
import { hydrateIcons, iconSvg } from './icons.js';
import {
  renderAccountBarChart,
  renderDailyBarChart,
  renderExpenseDoughnut,
  renderMonthlyTrendChart,
} from './charts.js';
import {
  downloadBlankTemplate,
  exportWorkbook,
  parseExcelFile,
} from './excel.js';

const VIEW_META = {
  dashboard: { title: '總覽儀表板', subtitle: '掌握本月馬卡龍收支節奏與預算平衡' },
  transactions: { title: '收支明細', subtitle: '搜尋、篩選與管理每一筆生活消費與收入' },
  analytics: { title: '數據報表', subtitle: '深度檢視每日花費、分類佔比與標籤統計' },
  accounts: { title: '帳戶與預算', subtitle: '追蹤多帳戶即時餘額與每月預算紅綠燈' },
  recurring: { title: '定期與模板', subtitle: '一鍵記帳常用消費，自動提醒每月固定帳單' },
};

const appState = {
  view: 'dashboard',
  selectedMonth: currentMonthStr(),
  filters: {
    search: '',
    type: 'all',
    categoryId: 'all',
    accountId: 'all',
    tag: 'all',
    scope: 'month', // 'month' | 'all'
  },
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ============================================================================
// Theme & Toast & Modal Helpers
// ============================================================================

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  const initial = saved === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', initial);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem(THEME_KEY, next);
  renderCurrentView();
}

function showToast(message, actionLabel = '', onAction = null) {
  const container = $('#toastContainer');
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `<span>${esc(message)}</span>`;

  if (actionLabel && onAction) {
    const btn = document.createElement('button');
    btn.className = 'btn btn-soft btn-xs';
    btn.type = 'button';
    btn.textContent = actionLabel;
    btn.addEventListener('click', () => {
      onAction();
      toast.remove();
    });
    toast.appendChild(btn);
  }

  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    toast.style.transition = '0.2s ease';
    setTimeout(() => toast.remove(), 220);
  }, 4200);
}

function openModal(html, wide = false) {
  const backdrop = $('#modalBackdrop');
  const card = $('#modalCard');
  card.className = wide ? 'modal-card wide' : 'modal-card';
  card.innerHTML = html;
  backdrop.classList.remove('hidden');
  hydrateIcons(card);
}

function closeModal() {
  $('#modalBackdrop').classList.add('hidden');
  $('#modalCard').innerHTML = '';
}

// ============================================================================
// Topbar, Navigation & Banners
// ============================================================================

function updateSyncStatusUI() {
  const { lastExportAt, dirtySinceExport } = store.state;
  const dot = $('#syncStatusDot');
  const text = $('#excelSyncInfo');
  if (!dot || !text) return;

  if (!lastExportAt) {
    dot.classList.remove('synced');
    text.textContent = '尚未匯出 Excel 備份，建議定期下載 .xlsx 保存';
  } else if (dirtySinceExport) {
    dot.classList.remove('synced');
    text.textContent = `有新異動尚未匯出（上次：${lastExportAt.slice(0, 10)}）`;
  } else {
    dot.classList.add('synced');
    text.textContent = `已同步匯出 Excel（${lastExportAt.slice(0, 10)}）`;
  }
}

function updateRecurringBadge() {
  const due = store.getDueRecurring();
  const badge = $('#recurringDueBadge');
  const dot = $('#mobileRecurringDot');
  if (due.length > 0) {
    badge.textContent = String(due.length);
    badge.classList.remove('hidden');
    dot.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
    dot.classList.add('hidden');
  }
}

function renderBanners() {
  const container = $('#bannerContainer');
  const banners = [];
  const dueList = store.getDueRecurring();

  if (dueList.length > 0) {
    const names = dueList.map((r) => `${r.name} (${formatCurrency(r.amount)})`).join('、');
    banners.push(`
      <div class="alert-banner warning">
        <div class="alert-banner-left">
          <span>🔔</span>
          <div>
            <strong>有 ${dueList.length} 筆定期帳單已到期：</strong>
            <span>${esc(names)}</span>
          </div>
        </div>
        <div class="alert-banner-actions">
          <button class="btn btn-primary btn-xs" id="btnApplyAllDue" type="button">全部一鍵入帳</button>
          <button class="btn btn-ghost btn-xs" id="btnGoRecurring" type="button">查看定期設定</button>
        </div>
      </div>
    `);
  }

  if (store.state.isDemo) {
    banners.push(`
      <div class="alert-banner">
        <div class="alert-banner-left">
          <span>🧁</span>
          <div>
            <strong>目前為馬卡龍示範帳本</strong>
            <span>— 你可以盡情試用圖表、預算與匯出 Excel，準備好隨時一鍵清空開始自己的帳本！</span>
          </div>
        </div>
        <div class="alert-banner-actions">
          <button class="btn btn-soft btn-xs" id="btnClearDemoBanner" type="button">清空示範資料</button>
        </div>
      </div>
    `);
  }

  container.innerHTML = banners.join('');

  $('#btnApplyAllDue')?.addEventListener('click', () => {
    const list = store.getDueRecurring();
    list.forEach((r) => store.executeRecurring(r.id));
    showToast(`已完成 ${list.length} 筆定期帳單入帳 ✨`);
  });

  $('#btnGoRecurring')?.addEventListener('click', () => switchView('recurring'));

  $('#btnClearDemoBanner')?.addEventListener('click', () => {
    if (confirm('確定要清空示範資料，建立全新的空白帳本嗎？（預設分類與帳戶架構會保留）')) {
      store.resetToEmpty();
      showToast('已重置為空白帳本，開始記下第一筆吧 🌸');
    }
  });
}

function switchView(view) {
  appState.view = view;
  const meta = VIEW_META[view] || VIEW_META.dashboard;
  $('#pageTitle').textContent = meta.title;
  $('#pageSubtitle').textContent = meta.subtitle;

  $$('.nav-item').forEach((el) => el.classList.toggle('active', el.dataset.view === view));
  $$('.mobile-nav-item').forEach((el) => el.classList.toggle('active', el.dataset.view === view));

  renderCurrentView();
}

// ============================================================================
// View 1: Dashboard (總覽儀表板)
// ============================================================================

function renderDashboard(container) {
  const month = appState.selectedMonth;
  const summary = store.getMonthSummary(month);
  const prevSummary = store.getMonthSummary(shiftMonth(month, -1));
  const balances = store.getAccountBalances();
  const totalAssets = Object.values(balances).reduce((s, v) => s + v, 0);

  const expDiff = summary.expense - prevSummary.expense;
  const expCompareText = prevSummary.expense > 0
    ? `較上月 ${expDiff >= 0 ? '增加' : '減少'} ${formatCurrency(Math.abs(expDiff))}`
    : `${formatMonthLabel(month)} 支出統計`;

  const totalBudget = store.state.budgets.monthlyTotal || 0;
  const budgetPct = totalBudget > 0 ? Math.min(100, Math.round((summary.expense / totalBudget) * 100)) : 0;
  const budgetStatusClass = summary.expense > totalBudget && totalBudget > 0 ? 'over' : budgetPct >= 80 ? 'warn' : '';

  // 分類預算清單
  const budgetItemsHtml = Object.entries(store.state.budgets.byCategory)
    .filter(([, limit]) => Number(limit) > 0)
    .map(([catId, limit]) => {
      const cat = store.getCategory(catId);
      const spent = summary.expenseByCat[catId] || 0;
      const pct = Math.min(100, Math.round((spent / limit) * 100));
      const status = spent > limit ? { cls: 'over', text: `超支 ${formatCurrency(spent - limit)}` }
        : pct >= 80 ? { cls: 'warn', text: `已用 ${pct}%` }
        : { cls: 'ok', text: `剩餘 ${formatCurrency(limit - spent)}` };
      return `
        <div class="budget-item">
          <div class="budget-top">
            <span><strong>${esc(cat.icon)} ${esc(cat.name)}</strong></span>
            <span class="budget-nums tabular-nums">
              ${formatCurrency(spent)} / ${formatCurrency(limit)}
              <span class="status-badge ${status.cls}">${status.text}</span>
            </span>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${status.cls === 'ok' ? '' : status.cls}" style="width: ${pct}%"></div>
          </div>
        </div>
      `;
    })
    .join('');

  const templatesHtml = store.state.templates.length
    ? store.state.templates.map((tpl) => {
        const cat = store.getCategory(tpl.categoryId);
        return `
          <button class="template-chip" data-quick-tpl="${esc(tpl.id)}" type="button" title="點擊立即記一筆到今天">
            <span class="template-chip-emoji">${esc(cat.icon)}</span>
            <span class="template-chip-info">
              <span class="template-chip-name">${esc(tpl.name)}</span>
              <span class="template-chip-amt tabular-nums">${formatCurrency(tpl.amount)}</span>
            </span>
          </button>
        `;
      }).join('')
    : `<span style="font-size:0.85rem;color:var(--text-muted)">尚未建立模板，可在「定期與模板」新增常用消費一鍵記帳！</span>`;

  const recentTxs = summary.transactions.slice(0, 6);
  const recentHtml = recentTxs.length
    ? recentTxs.map((tx) => renderTxRowCompact(tx)).join('')
    : `<div class="empty-state"><div class="empty-state-icon">🌸</div><div>${formatMonthLabel(month)} 尚無記帳紀錄，點左上角「記一筆收支」開始吧！</div></div>`;

  container.innerHTML = `
    <section class="grid-kpi">
      <article class="kpi-card income">
        <div class="kpi-label"><span class="kpi-pill" style="background:var(--income)"></span>本月總收入</div>
        <div class="kpi-value tabular-nums amt-income">${formatCurrency(summary.income)}</div>
        <div class="kpi-meta">${formatMonthLabel(month)} 入帳總計</div>
      </article>
      <article class="kpi-card expense">
        <div class="kpi-label"><span class="kpi-pill" style="background:var(--expense)"></span>本月總支出</div>
        <div class="kpi-value tabular-nums amt-expense">${formatCurrency(summary.expense)}</div>
        <div class="kpi-meta">${esc(expCompareText)}</div>
      </article>
      <article class="kpi-card balance">
        <div class="kpi-label"><span class="kpi-pill" style="background:var(--purple-500)"></span>本月結餘</div>
        <div class="kpi-value tabular-nums">${formatCurrency(summary.balance, true)}</div>
        <div class="kpi-meta">儲蓄率 ${summary.savingsRate}%</div>
      </article>
      <article class="kpi-card assets">
        <div class="kpi-label"><span class="kpi-pill" style="background:var(--transfer)"></span>總資產淨值</div>
        <div class="kpi-value tabular-nums">${formatCurrency(totalAssets)}</div>
        <div class="kpi-meta">合計 ${store.state.accounts.length} 個帳戶餘額</div>
      </article>
    </section>

    <section class="card" style="margin-bottom:18px">
      <div class="card-header">
        <div>
          <h2 class="card-title">⚡ 常用快速記帳模板</h2>
          <p class="card-subtitle">點擊標籤立即以今日日期入帳，省時又療癒</p>
        </div>
        <button class="btn btn-ghost btn-xs" id="btnManageTemplatesDash" type="button">管理模板</button>
      </div>
      <div class="template-chips">${templatesHtml}</div>
    </section>

    <section class="grid-main-side">
      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">📈 近 6 個月收支趨勢</h2>
            <p class="card-subtitle">掌握收入與支出的馬卡龍波動曲線</p>
          </div>
        </div>
        <div class="chart-wrap">
          <canvas id="dashTrendChart"></canvas>
        </div>
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">🍩 本月支出分類佔比</h2>
            <p class="card-subtitle">${formatMonthLabel(month)} 消費分佈</p>
          </div>
        </div>
        <div class="chart-wrap" id="dashDoughnutWrap">
          <canvas id="dashDoughnutChart"></canvas>
        </div>
      </article>
    </section>

    <section class="grid-2">
      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">🎯 本月預算守護進度</h2>
            <p class="card-subtitle">總預算與分類上限即時警示</p>
          </div>
          <button class="btn btn-ghost btn-xs" id="btnGoBudgetsDash" type="button">調整預算</button>
        </div>
        ${totalBudget > 0 ? `
          <div class="budget-item" style="margin-bottom:14px">
            <div class="budget-top">
              <strong>🌸 本月總預算</strong>
              <span class="budget-nums tabular-nums">
                ${formatCurrency(summary.expense)} / ${formatCurrency(totalBudget)}
                <span class="status-badge ${budgetStatusClass || 'ok'}">
                  ${summary.expense > totalBudget ? `超支 ${formatCurrency(summary.expense - totalBudget)}` : `已用 ${budgetPct}%`}
                </span>
              </span>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${budgetStatusClass}" style="width:${budgetPct}%"></div>
            </div>
          </div>
        ` : ''}
        ${budgetItemsHtml || '<p class="card-subtitle">尚未設定分類預算，可點擊右上「調整預算」設定。</p>'}
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">🧾 本月最近交易明細</h2>
            <p class="card-subtitle">點擊筆圖示可快速修改內容</p>
          </div>
          <button class="btn btn-ghost btn-xs" id="btnViewAllTxDash" type="button">查看全部明細</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px">${recentHtml}</div>
      </article>
    </section>
  `;

  renderMonthlyTrendChart($('#dashTrendChart'), month, store);
  const hasDoughnut = renderExpenseDoughnut($('#dashDoughnutChart'), summary, store);
  if (!hasDoughnut) {
    $('#dashDoughnutWrap').innerHTML = `<div class="empty-state"><div class="empty-state-icon">🧁</div><div>本月尚無支出資料，記一筆後會呈現圓餅圖！</div></div>`;
  }

  $$('[data-quick-tpl]', container).forEach((btn) => {
    btn.addEventListener('click', () => {
      const tx = store.applyTemplate(btn.dataset.quickTpl);
      if (tx) showToast(`已快速記帳：${tx.title} (${formatCurrency(tx.amount)}) ✨`);
    });
  });

  $('#btnManageTemplatesDash')?.addEventListener('click', () => switchView('recurring'));
  $('#btnGoBudgetsDash')?.addEventListener('click', () => switchView('accounts'));
  $('#btnViewAllTxDash')?.addEventListener('click', () => switchView('transactions'));

  bindTxRowActions(container);
}

function renderTxRowCompact(tx) {
  const cat = tx.type === 'transfer' ? { icon: '🔁', name: '轉帳' } : store.getCategory(tx.categoryId);
  const acc = store.getAccount(tx.accountId);
  const signAmt = tx.type === 'income' ? `+${formatCurrency(tx.amount)}`
    : tx.type === 'expense' ? `-${formatCurrency(tx.amount)}`
    : formatCurrency(tx.amount);
  const amtCls = `amt-${tx.type}`;

  return `
    <div class="budget-item" style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:0">
      <div style="display:flex;align-items:center;gap:10px;min-width:0">
        <span style="font-size:1.25rem">${esc(cat.icon)}</span>
        <div style="min-width:0">
          <div style="font-weight:700;font-size:0.9rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(tx.title)}</div>
          <div style="font-size:0.75rem;color:var(--text-muted)">${esc(tx.date)} · ${esc(cat.name)} · ${esc(acc.name)}</div>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-shrink:0">
        <span class="tabular-nums ${amtCls}">${signAmt}</span>
        <button class="icon-btn" data-edit-tx="${esc(tx.id)}" type="button" title="編輯">${iconSvg('edit', 15)}</button>
      </div>
    </div>
  `;
}

// ============================================================================
// View 2: Transactions (收支明細)
// ============================================================================

function getFilteredTransactions() {
  const f = appState.filters;
  const kw = f.search.trim().toLowerCase();

  return store.state.transactions
    .filter((tx) => {
      if (f.scope === 'month' && !tx.date.startsWith(appState.selectedMonth)) return false;
      if (f.type !== 'all' && tx.type !== f.type) return false;
      if (f.categoryId !== 'all' && tx.categoryId !== f.categoryId) return false;
      if (f.accountId !== 'all' && tx.accountId !== f.accountId && tx.toAccountId !== f.accountId) return false;
      if (f.tag !== 'all' && !(tx.tags || []).includes(f.tag)) return false;
      if (kw) {
        const cat = store.getCategory(tx.categoryId);
        const acc = store.getAccount(tx.accountId);
        const hay = `${tx.title} ${tx.note} ${(tx.tags || []).join(' ')} ${cat.name} ${acc.name}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

function renderTransactions(container) {
  const f = appState.filters;
  const txs = getFilteredTransactions();
  const tags = store.getAllTags();

  let sumIn = 0;
  let sumOut = 0;
  txs.forEach((t) => {
    if (t.type === 'income') sumIn += t.amount;
    if (t.type === 'expense') sumOut += t.amount;
  });

  const rowsHtml = txs.map((tx) => {
    const cat = tx.type === 'transfer' ? { icon: '🔁', name: '帳戶轉帳' } : store.getCategory(tx.categoryId);
    const acc = store.getAccount(tx.accountId);
    const accLabel = tx.type === 'transfer' && tx.toAccountId
      ? `${acc.icon} ${acc.name} → ${store.getAccount(tx.toAccountId).name}`
      : `${acc.icon} ${acc.name}`;
    const tagsHtml = (tx.tags || []).map((tag) => `<span class="tag-pill">#${esc(tag)}</span>`).join('');
    const signAmt = tx.type === 'income' ? `+${formatCurrency(tx.amount)}`
      : tx.type === 'expense' ? `-${formatCurrency(tx.amount)}`
      : formatCurrency(tx.amount);

    return `
      <tr>
        <td class="tabular-nums" style="white-space:nowrap">${esc(tx.date)}</td>
        <td><span class="cat-pill">${esc(cat.icon)} ${esc(cat.name)}</span></td>
        <td>
          <div style="font-weight:700">${esc(tx.title)}</div>
          ${tx.note ? `<div style="font-size:0.77rem;color:var(--text-muted)">${esc(tx.note)}</div>` : ''}
        </td>
        <td>${esc(accLabel)}</td>
        <td>${tagsHtml || '<span style="color:var(--text-muted)">—</span>'}</td>
        <td class="tabular-nums amt-${tx.type}" style="text-align:right;white-space:nowrap">${signAmt}</td>
        <td style="text-align:right;white-space:nowrap">
          <div class="tx-actions">
            <button class="icon-btn" data-edit-tx="${esc(tx.id)}" type="button" title="編輯">${iconSvg('edit', 15)}</button>
            <button class="icon-btn" data-dup-tx="${esc(tx.id)}" type="button" title="複製到今天">${iconSvg('copy', 15)}</button>
            <button class="icon-btn" data-del-tx="${esc(tx.id)}" type="button" title="刪除" style="color:var(--danger)">${iconSvg('trash', 15)}</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  const mobileCardsHtml = txs.map((tx) => {
    const cat = tx.type === 'transfer' ? { icon: '🔁', name: '轉帳' } : store.getCategory(tx.categoryId);
    const acc = store.getAccount(tx.accountId);
    const signAmt = tx.type === 'income' ? `+${formatCurrency(tx.amount)}`
      : tx.type === 'expense' ? `-${formatCurrency(tx.amount)}`
      : formatCurrency(tx.amount);
    return `
      <div class="tx-mobile-card">
        <div style="min-width:0">
          <div style="font-weight:700">${esc(cat.icon)} ${esc(tx.title)}</div>
          <div style="font-size:0.77rem;color:var(--text-muted);margin-top:3px">${esc(tx.date)} · ${esc(cat.name)} · ${esc(acc.name)}</div>
          ${tx.note ? `<div style="font-size:0.78rem;color:var(--text-secondary);margin-top:4px">${esc(tx.note)}</div>` : ''}
          <div style="margin-top:5px">${(tx.tags || []).map((t) => `<span class="tag-pill">#${esc(t)}</span>`).join('')}</div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;justify-content:space-between;flex-shrink:0">
          <span class="tabular-nums amt-${tx.type}">${signAmt}</span>
          <div class="tx-actions">
            <button class="icon-btn" data-edit-tx="${esc(tx.id)}" type="button">${iconSvg('edit', 15)}</button>
            <button class="icon-btn" data-del-tx="${esc(tx.id)}" type="button" style="color:var(--danger)">${iconSvg('trash', 15)}</button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">📋 收支明細帳本</h2>
          <p class="card-subtitle">支援關鍵字、分類、帳戶、標籤與期間篩選，並可同步匯出到 Excel</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <select class="select" id="fltScope" style="width:auto;padding:7px 12px;font-size:0.84rem">
            <option value="month" ${f.scope === 'month' ? 'selected' : ''}>僅顯示 ${formatMonthLabel(appState.selectedMonth)}</option>
            <option value="all" ${f.scope === 'all' ? 'selected' : ''}>顯示全部期間</option>
          </select>
          <button class="btn btn-primary btn-sm" id="btnAddTxView" type="button">+ 新增明細</button>
        </div>
      </div>

      <div class="filter-bar">
        <input class="input" id="fltSearch" type="search" placeholder="搜尋項目名稱、備註、標籤..." value="${esc(f.search)}" />
        <select class="select" id="fltType">
          <option value="all" ${f.type === 'all' ? 'selected' : ''}>全部類型</option>
          <option value="expense" ${f.type === 'expense' ? 'selected' : ''}>支出</option>
          <option value="income" ${f.type === 'income' ? 'selected' : ''}>收入</option>
          <option value="transfer" ${f.type === 'transfer' ? 'selected' : ''}>轉帳</option>
        </select>
        <select class="select" id="fltCategory">
          <option value="all">全部分類</option>
          ${store.state.categories.map((c) => `<option value="${esc(c.id)}" ${f.categoryId === c.id ? 'selected' : ''}>${esc(c.icon)} ${esc(c.name)}</option>`).join('')}
        </select>
        <select class="select" id="fltAccount">
          <option value="all">全部帳戶</option>
          ${store.state.accounts.map((a) => `<option value="${esc(a.id)}" ${f.accountId === a.id ? 'selected' : ''}>${esc(a.icon)} ${esc(a.name)}</option>`).join('')}
        </select>
        <select class="select" id="fltTag">
          <option value="all">全部標籤</option>
          ${tags.map((t) => `<option value="${esc(t)}" ${f.tag === t ? 'selected' : ''}>#${esc(t)}</option>`).join('')}
        </select>
        <button class="btn btn-ghost btn-sm" id="btnResetFilters" type="button">清除篩選</button>
      </div>

      <div class="summary-strip">
        <span>篩選筆數：<strong>${txs.length} 筆</strong></span>
        <span>篩選收入：<strong class="amt-income tabular-nums">${formatCurrency(sumIn)}</strong></span>
        <span>篩選支出：<strong class="amt-expense tabular-nums">${formatCurrency(sumOut)}</strong></span>
        <span>篩選淨額：<strong class="tabular-nums">${formatCurrency(sumIn - sumOut, true)}</strong></span>
      </div>

      ${txs.length ? `
        <div class="table-wrap">
          <table class="tx-table">
            <thead>
              <tr>
                <th>日期</th>
                <th>分類</th>
                <th>項目與備註</th>
                <th>帳戶</th>
                <th>標籤</th>
                <th style="text-align:right">金額 (TWD)</th>
                <th style="text-align:right">操作</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
        <div class="tx-mobile-list">${mobileCardsHtml}</div>
      ` : `
        <div class="empty-state">
          <div class="empty-state-icon">🔍</div>
          <div>找不到符合條件的收支明細，試試調整篩選條件或新增一筆吧！</div>
        </div>
      `}
    </section>
  `;

  $('#btnAddTxView').addEventListener('click', () => openTransactionModal());
  $('#fltScope').addEventListener('change', (e) => { appState.filters.scope = e.target.value; renderCurrentView(); });
  $('#fltSearch').addEventListener('input', (e) => {
    appState.filters.search = e.target.value;
    const pos = e.target.selectionStart;
    renderCurrentView();
    const nextInput = $('#fltSearch');
    if (nextInput) {
      nextInput.focus();
      nextInput.setSelectionRange(pos, pos);
    }
  });
  $('#fltType').addEventListener('change', (e) => { appState.filters.type = e.target.value; renderCurrentView(); });
  $('#fltCategory').addEventListener('change', (e) => { appState.filters.categoryId = e.target.value; renderCurrentView(); });
  $('#fltAccount').addEventListener('change', (e) => { appState.filters.accountId = e.target.value; renderCurrentView(); });
  $('#fltTag').addEventListener('change', (e) => { appState.filters.tag = e.target.value; renderCurrentView(); });
  $('#btnResetFilters').addEventListener('click', () => {
    appState.filters = { search: '', type: 'all', categoryId: 'all', accountId: 'all', tag: 'all', scope: 'month' };
    renderCurrentView();
  });

  bindTxRowActions(container);
}

function bindTxRowActions(root) {
  $$('[data-edit-tx]', root).forEach((btn) => {
    btn.addEventListener('click', () => {
      const tx = store.state.transactions.find((t) => t.id === btn.dataset.editTx);
      if (tx) openTransactionModal(tx);
    });
  });

  $$('[data-dup-tx]', root).forEach((btn) => {
    btn.addEventListener('click', () => {
      const tx = store.state.transactions.find((t) => t.id === btn.dataset.dupTx);
      if (!tx) return;
      store.addTransaction({ ...tx, id: undefined, date: todayStr() });
      showToast(`已複製「${tx.title}」到今天 ✨`);
    });
  });

  $$('[data-del-tx]', root).forEach((btn) => {
    btn.addEventListener('click', () => {
      const removed = store.deleteTransaction(btn.dataset.delTx);
      if (removed) {
        showToast(`已刪除「${removed.title}」`, '復原', () => {
          store.addTransaction(removed);
        });
      }
    });
  });
}

// ============================================================================
// View 3: Analytics (數據報表)
// ============================================================================

function renderAnalytics(container) {
  const month = appState.selectedMonth;
  const summary = store.getMonthSummary(month);

  const catBreakdown = Object.entries(summary.expenseByCat)
    .sort((a, b) => b[1] - a[1])
    .map(([catId, val]) => {
      const cat = store.getCategory(catId);
      const pct = summary.expense > 0 ? ((val / summary.expense) * 100).toFixed(1) : '0.0';
      return `
        <div class="budget-item">
          <div class="budget-top">
            <span>${esc(cat.icon)} <strong>${esc(cat.name)}</strong></span>
            <span class="tabular-nums"><strong>${formatCurrency(val)}</strong> <span style="color:var(--text-muted)">(${pct}%)</span></span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${pct}%;background:${esc(cat.color)}"></div>
          </div>
        </div>
      `;
    })
    .join('');

  const tagTotals = {};
  summary.transactions.forEach((t) => {
    if (t.type !== 'expense') return;
    (t.tags || []).forEach((tag) => {
      tagTotals[tag] = (tagTotals[tag] || 0) + t.amount;
    });
  });
  const tagRankingHtml = Object.entries(tagTotals)
    .sort((a, b) => b[1] - a[1])
    .map(([tag, amt]) => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border-radius:12px;background:var(--surface-soft);border:1px solid var(--border)">
        <span class="tag-pill" style="margin:0">#${esc(tag)}</span>
        <strong class="tabular-nums amt-expense">${formatCurrency(amt)}</strong>
      </div>
    `)
    .join('');

  container.innerHTML = `
    <section class="grid-2">
      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">📅 ${formatMonthLabel(month)} 每日支出分佈</h2>
            <p class="card-subtitle">觀察哪幾天的花費較高，找出消費高峰</p>
          </div>
        </div>
        <div class="chart-wrap tall"><canvas id="anaDailyChart"></canvas></div>
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">🍩 分類佔比與趨勢對照</h2>
            <p class="card-subtitle">${formatMonthLabel(month)} 支出結構</p>
          </div>
        </div>
        <div class="chart-wrap tall" id="anaDoughnutWrap"><canvas id="anaDoughnutChart"></canvas></div>
      </article>
    </section>

    <section class="grid-2">
      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">🏆 分類支出排行榜</h2>
            <p class="card-subtitle">共 ${Object.keys(summary.expenseByCat).length} 個支出分類，總支出 ${formatCurrency(summary.expense)}</p>
          </div>
        </div>
        ${catBreakdown || '<div class="empty-state">本月尚無支出分類統計</div>'}
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">💳 各帳戶餘額與標籤分析</h2>
            <p class="card-subtitle">跨帳戶資產配置與常用標籤花費</p>
          </div>
        </div>
        <div class="chart-wrap" style="height:200px;margin-bottom:16px"><canvas id="anaAccountChart"></canvas></div>
        <h3 style="margin:0 0 10px;font-size:0.92rem">🏷️ 本月標籤支出統計</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px">
          ${tagRankingHtml || '<span style="font-size:0.84rem;color:var(--text-muted)">本月明細尚未加上 #標籤</span>'}
        </div>
      </article>
    </section>
  `;

  renderDailyBarChart($('#anaDailyChart'), month, store);
  renderAccountBarChart($('#anaAccountChart'), store);
  const hasDoughnut = renderExpenseDoughnut($('#anaDoughnutChart'), summary, store);
  if (!hasDoughnut) {
    $('#anaDoughnutWrap').innerHTML = `<div class="empty-state"><div class="empty-state-icon">📊</div><div>本月尚無支出資料</div></div>`;
  }
}

// ============================================================================
// View 4: Accounts & Budgets (帳戶與預算)
// ============================================================================

function renderAccounts(container) {
  const balances = store.getAccountBalances();
  const month = appState.selectedMonth;
  const summary = store.getMonthSummary(month);
  const expCats = store.state.categories.filter((c) => c.type === 'expense');

  const accountsHtml = store.state.accounts.map((acc) => {
    const bal = balances[acc.id] || 0;
    return `
      <div class="account-card">
        <div class="account-card-top">
          <div class="account-icon-title">
            <span class="account-emoji">${esc(acc.icon)}</span>
            <div>
              <div>${esc(acc.name)}</div>
              <div style="font-size:0.74rem;color:var(--text-muted)">${esc(acc.type)}</div>
            </div>
          </div>
          <div class="tx-actions">
            <button class="icon-btn" data-edit-acc="${esc(acc.id)}" type="button" title="編輯">${iconSvg('edit', 15)}</button>
            ${store.state.accounts.length > 1 ? `<button class="icon-btn" data-del-acc="${esc(acc.id)}" type="button" title="刪除" style="color:var(--danger)">${iconSvg('trash', 15)}</button>` : ''}
          </div>
        </div>
        <div class="account-balance tabular-nums ${bal < 0 ? 'amt-expense' : ''}">${formatCurrency(bal)}</div>
        <div class="account-meta">初始餘額：${formatCurrency(acc.initialBalance)}${acc.note ? ` · ${esc(acc.note)}` : ''}</div>
      </div>
    `;
  }).join('');

  const catBudgetRows = expCats.map((cat) => {
    const limit = Number(store.state.budgets.byCategory[cat.id]) || 0;
    const spent = summary.expenseByCat[cat.id] || 0;
    const pct = limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : 0;
    return `
      <div class="budget-item">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:8px">
          <div style="display:flex;align-items:center;gap:8px">
            <span>${esc(cat.icon)}</span>
            <strong>${esc(cat.name)}</strong>
            <span style="font-size:0.8rem;color:var(--text-muted)">本月已花 ${formatCurrency(spent)}</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px">
            <span style="font-size:0.8rem;color:var(--text-secondary)">上限 NT$</span>
            <input class="input tabular-nums cat-budget-input" data-cat-budget="${esc(cat.id)}" type="number" min="0" step="100" value="${limit || ''}" placeholder="未設定" style="width:120px;padding:6px 10px" />
          </div>
        </div>
        ${limit > 0 ? `
          <div class="progress-track">
            <div class="progress-fill ${spent > limit ? 'over' : pct >= 80 ? 'warn' : ''}" style="width:${pct}%"></div>
          </div>
        ` : ''}
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <section class="card" style="margin-bottom:18px">
      <div class="card-header">
        <div>
          <h2 class="card-title">👛 多帳戶即時餘額</h2>
          <p class="card-subtitle">新增現金、銀行卡、行動支付或信用卡，收支與轉帳自動連動計算餘額</p>
        </div>
        <button class="btn btn-primary btn-sm" id="btnAddAccount" type="button">+ 新增帳戶</button>
      </div>
      <div class="accounts-grid">${accountsHtml}</div>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">🎯 每月預算設定 (${formatMonthLabel(month)})</h2>
          <p class="card-subtitle">達到 80% 會亮起暖色提醒，超過上限顯示超支警示</p>
        </div>
        <button class="btn btn-primary btn-sm" id="btnSaveBudgets" type="button">儲存預算設定</button>
      </div>

      <div class="budget-item" style="margin-bottom:16px;background:linear-gradient(135deg,var(--pink-soft),var(--purple-soft))">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <div>
            <strong>🌸 每月總預算上限</strong>
            <div style="font-size:0.8rem;color:var(--text-secondary)">本月累計總支出：${formatCurrency(summary.expense)}</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px">
            <span>NT$</span>
            <input class="input tabular-nums" id="inputMonthlyTotalBudget" type="number" min="0" step="500" value="${store.state.budgets.monthlyTotal || 0}" style="width:150px" />
          </div>
        </div>
      </div>

      <div>${catBudgetRows}</div>
    </section>
  `;

  $('#btnAddAccount').addEventListener('click', () => openAccountModal());

  $$('[data-edit-acc]', container).forEach((btn) => {
    btn.addEventListener('click', () => {
      const acc = store.state.accounts.find((a) => a.id === btn.dataset.editAcc);
      if (acc) openAccountModal(acc);
    });
  });

  $$('[data-del-acc]', container).forEach((btn) => {
    btn.addEventListener('click', () => {
      const acc = store.getAccount(btn.dataset.delAcc);
      if (confirm(`確定刪除帳戶「${acc.name}」嗎？（歷史明細不會被刪除）`)) {
        store.deleteAccount(acc.id);
        showToast(`已刪除帳戶「${acc.name}」`);
      }
    });
  });

  $('#btnSaveBudgets').addEventListener('click', () => {
    const monthlyTotal = Number($('#inputMonthlyTotalBudget').value) || 0;
    const byCategory = {};
    $$('.cat-budget-input', container).forEach((input) => {
      const val = Number(input.value) || 0;
      if (val > 0) byCategory[input.dataset.catBudget] = Math.round(val);
    });
    store.updateBudgets(monthlyTotal, byCategory);
    showToast('每月預算設定已更新 🎯');
  });
}

// ============================================================================
// View 5: Recurring & Templates (定期與模板)
// ============================================================================

function renderRecurring(container) {
  const today = todayStr();

  const tplHtml = store.state.templates.length
    ? store.state.templates.map((tpl) => {
        const cat = store.getCategory(tpl.categoryId);
        const acc = store.getAccount(tpl.accountId);
        return `
          <div class="recurring-row">
            <div style="display:flex;align-items:center;gap:12px">
              <span class="account-emoji">${esc(cat.icon)}</span>
              <div>
                <div style="font-weight:700">${esc(tpl.name)}</div>
                <div style="font-size:0.78rem;color:var(--text-muted)">
                  ${esc(cat.name)} · ${esc(acc.name)} ${(tpl.tags || []).map((t) => `#${esc(t)}`).join(' ')}
                </div>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
              <strong class="tabular-nums amt-${tpl.type}">${formatCurrency(tpl.amount)}</strong>
              <button class="btn btn-soft btn-xs" data-apply-tpl="${esc(tpl.id)}" type="button">立即記一筆</button>
              <button class="icon-btn" data-edit-tpl="${esc(tpl.id)}" type="button">${iconSvg('edit', 15)}</button>
              <button class="icon-btn" data-del-tpl="${esc(tpl.id)}" type="button" style="color:var(--danger)">${iconSvg('trash', 15)}</button>
            </div>
          </div>
        `;
      }).join('')
    : '<div class="empty-state"><div class="empty-state-icon">⚡</div><div>尚未建立常用模板，新增後即可在儀表板一鍵記帳！</div></div>';

  const freqLabel = { monthly: '每月', weekly: '每週', yearly: '每年' };
  const recHtml = store.state.recurring.length
    ? store.state.recurring.map((rule) => {
        const cat = store.getCategory(rule.categoryId);
        const acc = store.getAccount(rule.accountId);
        const isDue = rule.active && rule.nextDate <= today;
        return `
          <div class="recurring-row ${isDue ? 'due' : ''}">
            <div style="display:flex;align-items:center;gap:12px">
              <span class="account-emoji">${esc(cat.icon)}</span>
              <div>
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                  <strong>${esc(rule.name)}</strong>
                  ${isDue ? '<span class="status-badge over">已到期</span>' : rule.active ? '<span class="status-badge ok">啟用中</span>' : '<span class="status-badge paused">已暫停</span>'}
                </div>
                <div style="font-size:0.78rem;color:var(--text-muted);margin-top:3px">
                  ${freqLabel[rule.frequency] || '每月'} · ${esc(cat.name)} · ${esc(acc.name)} · 下次入帳日：${esc(rule.nextDate)}
                </div>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <strong class="tabular-nums amt-${rule.type}">${rule.type === 'income' ? '+' : '-'}${formatCurrency(rule.amount)}</strong>
              <button class="btn btn-primary btn-xs" data-exec-rec="${esc(rule.id)}" type="button">立即入帳</button>
              <button class="btn btn-ghost btn-xs" data-toggle-rec="${esc(rule.id)}" type="button">${rule.active ? '暫停' : '啟用'}</button>
              <button class="icon-btn" data-edit-rec="${esc(rule.id)}" type="button">${iconSvg('edit', 15)}</button>
              <button class="icon-btn" data-del-rec="${esc(rule.id)}" type="button" style="color:var(--danger)">${iconSvg('trash', 15)}</button>
            </div>
          </div>
        `;
      }).join('')
    : '<div class="empty-state"><div class="empty-state-icon">🔁</div><div>尚未設定定期規則，可加入房租、薪資或訂閱服務提醒！</div></div>';

  container.innerHTML = `
    <section class="grid-2">
      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">⚡ 常用快速記帳模板</h2>
            <p class="card-subtitle">咖啡、午餐、通勤等高頻消費一鍵帶入</p>
          </div>
          <button class="btn btn-primary btn-sm" id="btnAddTemplate" type="button">+ 新增模板</button>
        </div>
        <div class="recurring-list">${tplHtml}</div>
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">🔁 定期週期收支規則</h2>
            <p class="card-subtitle">房租、薪資、訂閱制到期主動提醒，點一下自動入帳並推算下期</p>
          </div>
          <button class="btn btn-primary btn-sm" id="btnAddRecurring" type="button">+ 新增定期</button>
        </div>
        <div class="recurring-list">${recHtml}</div>
      </article>
    </section>
  `;

  $('#btnAddTemplate').addEventListener('click', () => openTemplateModal());
  $('#btnAddRecurring').addEventListener('click', () => openRecurringModal());

  $$('[data-apply-tpl]', container).forEach((btn) => {
    btn.addEventListener('click', () => {
      const tx = store.applyTemplate(btn.dataset.applyTpl);
      if (tx) showToast(`已使用模板記帳：${tx.title} (${formatCurrency(tx.amount)}) ✨`);
    });
  });

  $$('[data-edit-tpl]', container).forEach((btn) => {
    btn.addEventListener('click', () => {
      const tpl = store.state.templates.find((t) => t.id === btn.dataset.editTpl);
      if (tpl) openTemplateModal(tpl);
    });
  });

  $$('[data-del-tpl]', container).forEach((btn) => {
    btn.addEventListener('click', () => {
      store.deleteTemplate(btn.dataset.delTpl);
      showToast('已刪除模板');
    });
  });

  $$('[data-exec-rec]', container).forEach((btn) => {
    btn.addEventListener('click', () => {
      const tx = store.executeRecurring(btn.dataset.execRec);
      if (tx) showToast(`已完成定期入帳：${tx.title} (${formatCurrency(tx.amount)}) 🔁`);
    });
  });

  $$('[data-toggle-rec]', container).forEach((btn) => {
    btn.addEventListener('click', () => store.toggleRecurring(btn.dataset.toggleRec));
  });

  $$('[data-edit-rec]', container).forEach((btn) => {
    btn.addEventListener('click', () => {
      const rule = store.state.recurring.find((r) => r.id === btn.dataset.editRec);
      if (rule) openRecurringModal(rule);
    });
  });

  $$('[data-del-rec]', container).forEach((btn) => {
    btn.addEventListener('click', () => {
      store.deleteRecurring(btn.dataset.delRec);
      showToast('已刪除定期規則');
    });
  });
}

// ============================================================================
// Modals (新增/編輯交易、帳戶、模板、定期、設定與 Excel 匯入預覽)
// ============================================================================

function openTransactionModal(existing = null) {
  const isEdit = Boolean(existing);
  let activeType = existing?.type || 'expense';
  let selectedCatId = existing?.categoryId || store.state.categories.find((c) => c.type === activeType)?.id || '';

  const renderCategoryGrid = (type) => {
    const cats = store.state.categories.filter((c) => c.type === type);
    if (!cats.some((c) => c.id === selectedCatId)) {
      selectedCatId = cats[0]?.id || '';
    }
    return cats.map((c) => `
      <button type="button" class="cat-option ${c.id === selectedCatId ? 'selected' : ''}" data-pick-cat="${esc(c.id)}">
        <span style="font-size:1.3rem">${esc(c.icon)}</span>
        <span>${esc(c.name)}</span>
      </button>
    `).join('');
  };

  openModal(`
    <div class="modal-header">
      <h2 class="modal-title">${isEdit ? '✏️ 編輯收支明細' : '✨ 記一筆新收支'}</h2>
      <button class="icon-btn" id="btnCloseModal" type="button">${iconSvg('close')}</button>
    </div>

    <div class="type-segmented">
      <button type="button" class="type-seg-btn ${activeType === 'expense' ? 'active' : ''}" data-type="expense">💸 支出</button>
      <button type="button" class="type-seg-btn ${activeType === 'income' ? 'active' : ''}" data-type="income">💰 收入</button>
      <button type="button" class="type-seg-btn ${activeType === 'transfer' ? 'active' : ''}" data-type="transfer">🔁 轉帳</button>
    </div>

    <form id="txForm">
      <div class="form-grid">
        <div class="form-group">
          <label class="form-label" for="txAmount">金額 (TWD)</label>
          <input class="input tabular-nums" id="txAmount" type="number" min="1" step="1" required value="${existing ? existing.amount : ''}" placeholder="例如 180" autofocus />
        </div>
        <div class="form-group">
          <label class="form-label" for="txDate">日期</label>
          <input class="input" id="txDate" type="date" required value="${existing?.date || todayStr()}" />
        </div>

        <div class="form-group full">
          <label class="form-label" for="txTitle">項目名稱</label>
          <input class="input" id="txTitle" type="text" required value="${esc(existing?.title || '')}" placeholder="例如：草莓可頌、薪資入帳、提款..." />
        </div>

        <div class="form-group full ${activeType === 'transfer' ? 'hidden' : ''}" id="txCatGroup">
          <label class="form-label">選擇分類</label>
          <div class="cat-selector-grid" id="txCatGrid">${renderCategoryGrid(activeType === 'transfer' ? 'expense' : activeType)}</div>
        </div>

        <div class="form-group">
          <label class="form-label" for="txAccount" id="txAccountLabel">${activeType === 'transfer' ? '轉出帳戶' : '帳戶'}</label>
          <select class="select" id="txAccount">
            ${store.state.accounts.map((a) => `<option value="${esc(a.id)}" ${existing?.accountId === a.id ? 'selected' : ''}>${esc(a.icon)} ${esc(a.name)}</option>`).join('')}
          </select>
        </div>

        <div class="form-group ${activeType === 'transfer' ? '' : 'hidden'}" id="txToAccountGroup">
          <label class="form-label" for="txToAccount">轉入帳戶</label>
          <select class="select" id="txToAccount">
            ${store.state.accounts.map((a, idx) => `<option value="${esc(a.id)}" ${(existing?.toAccountId ? existing.toAccountId === a.id : idx === 1) ? 'selected' : ''}>${esc(a.icon)} ${esc(a.name)}</option>`).join('')}
          </select>
        </div>

        <div class="form-group ${activeType === 'transfer' ? 'full' : ''}">
          <label class="form-label" for="txTags">標籤 (逗號或空白分隔)</label>
          <input class="input" id="txTags" type="text" value="${esc((existing?.tags || []).join(', '))}" placeholder="例如：聚餐, 週末" />
        </div>

        <div class="form-group full">
          <label class="form-label" for="txNote">備註</label>
          <textarea class="textarea" id="txNote" placeholder="補充發票號碼、地點或小筆記...">${esc(existing?.note || '')}</textarea>
        </div>

        ${!isEdit ? `
          <div class="form-group full" id="txSaveTplWrap">
            <label style="display:flex;align-items:center;gap:8px;font-size:0.84rem;cursor:pointer">
              <input type="checkbox" id="txAlsoSaveTpl" />
              <span>同時儲存為常用快速模板</span>
            </label>
          </div>
        ` : ''}
      </div>

      <div class="modal-footer">
        <button class="btn btn-ghost" id="btnCancelModal" type="button">取消</button>
        <button class="btn btn-primary" type="submit">${isEdit ? '儲存變更' : '確認記帳'}</button>
      </div>
    </form>
  `);

  const bindCatGridClicks = () => {
    $$('[data-pick-cat]', $('#txCatGrid')).forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedCatId = btn.dataset.pickCat;
        $$('[data-pick-cat]', $('#txCatGrid')).forEach((b) => b.classList.toggle('selected', b === btn));
      });
    });
  };
  bindCatGridClicks();

  $$('.type-seg-btn', $('#modalCard')).forEach((btn) => {
    btn.addEventListener('click', () => {
      activeType = btn.dataset.type;
      $$('.type-seg-btn', $('#modalCard')).forEach((b) => b.classList.toggle('active', b === btn));
      const isTransfer = activeType === 'transfer';
      $('#txCatGroup').classList.toggle('hidden', isTransfer);
      $('#txToAccountGroup').classList.toggle('hidden', !isTransfer);
      $('#txAccountLabel').textContent = isTransfer ? '轉出帳戶' : '帳戶';
      $('#txSaveTplWrap')?.classList.toggle('hidden', isTransfer);
      if (!isTransfer) {
        $('#txCatGrid').innerHTML = renderCategoryGrid(activeType);
        bindCatGridClicks();
      }
    });
  });

  $('#btnCloseModal').addEventListener('click', closeModal);
  $('#btnCancelModal').addEventListener('click', closeModal);

  $('#txForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const accountId = $('#txAccount').value;
    const toAccountId = $('#txToAccount').value;
    if (activeType === 'transfer' && accountId === toAccountId) {
      showToast('轉出與轉入帳戶不能相同喔！');
      return;
    }

    const payload = {
      type: activeType,
      amount: Number($('#txAmount').value),
      date: $('#txDate').value,
      title: $('#txTitle').value,
      categoryId: selectedCatId,
      accountId,
      toAccountId: activeType === 'transfer' ? toAccountId : '',
      tags: parseTagsInput($('#txTags').value),
      note: $('#txNote').value,
    };

    if (isEdit) {
      store.updateTransaction(existing.id, payload);
      showToast('已更新明細 ✨');
    } else {
      store.addTransaction(payload);
      if ($('#txAlsoSaveTpl')?.checked && activeType !== 'transfer') {
        store.upsertTemplate({
          name: payload.title,
          type: payload.type,
          categoryId: payload.categoryId,
          amount: payload.amount,
          accountId: payload.accountId,
          tags: payload.tags,
          note: payload.note,
        });
      }
      appState.selectedMonth = payload.date.slice(0, 7);
      $('#globalMonthPicker').value = appState.selectedMonth;
      showToast(`已記帳：${payload.title} (${formatCurrency(payload.amount)}) 🌸`);
    }
    closeModal();
  });
}

function openAccountModal(existing = null) {
  const isEdit = Boolean(existing);
  openModal(`
    <div class="modal-header">
      <h2 class="modal-title">${isEdit ? '✏️ 編輯帳戶' : '👛 新增帳戶'}</h2>
      <button class="icon-btn" id="btnCloseModal" type="button">${iconSvg('close')}</button>
    </div>
    <form id="accForm">
      <div class="form-grid">
        <div class="form-group">
          <label class="form-label">帳戶名稱</label>
          <input class="input" id="accName" required value="${esc(existing?.name || '')}" placeholder="例如：玉山銀行、悠遊卡" />
        </div>
        <div class="form-group">
          <label class="form-label">帳戶類型</label>
          <select class="select" id="accType">
            ${['現金', '銀行帳戶', '電子錢包', '信用卡', '投資帳戶', '其他'].map((t) => `<option value="${t}" ${existing?.type === t ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Emoji 圖示</label>
          <input class="input" id="accIcon" value="${esc(existing?.icon || '💳')}" maxlength="4" />
        </div>
        <div class="form-group">
          <label class="form-label">初始餘額 (TWD)</label>
          <input class="input tabular-nums" id="accInit" type="number" step="1" value="${existing ? existing.initialBalance : 0}" />
        </div>
        <div class="form-group full">
          <label class="form-label">備註</label>
          <input class="input" id="accNote" value="${esc(existing?.note || '')}" placeholder="例如：每月 15 日扣款" />
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost" id="btnCancelModal" type="button">取消</button>
        <button class="btn btn-primary" type="submit">儲存帳戶</button>
      </div>
    </form>
  `);
  $('#btnCloseModal').addEventListener('click', closeModal);
  $('#btnCancelModal').addEventListener('click', closeModal);
  $('#accForm').addEventListener('submit', (e) => {
    e.preventDefault();
    store.upsertAccount({
      id: existing?.id,
      name: $('#accName').value,
      type: $('#accType').value,
      icon: $('#accIcon').value || '💳',
      initialBalance: Number($('#accInit').value) || 0,
      note: $('#accNote').value,
    });
    closeModal();
    showToast(isEdit ? '帳戶已更新 ✨' : '已新增帳戶 👛');
  });
}

function openTemplateModal(existing = null) {
  const isEdit = Boolean(existing);
  const type = existing?.type || 'expense';
  openModal(`
    <div class="modal-header">
      <h2 class="modal-title">${isEdit ? '✏️ 編輯常用模板' : '⚡ 新增快速模板'}</h2>
      <button class="icon-btn" id="btnCloseModal" type="button">${iconSvg('close')}</button>
    </div>
    <form id="tplForm">
      <div class="form-grid">
        <div class="form-group">
          <label class="form-label">模板名稱</label>
          <input class="input" id="tplName" required value="${esc(existing?.name || '')}" placeholder="例如：早晨拿鐵" />
        </div>
        <div class="form-group">
          <label class="form-label">類型</label>
          <select class="select" id="tplType">
            <option value="expense" ${type === 'expense' ? 'selected' : ''}>支出</option>
            <option value="income" ${type === 'income' ? 'selected' : ''}>收入</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">分類</label>
          <select class="select" id="tplCat"></select>
        </div>
        <div class="form-group">
          <label class="form-label">預設金額 (TWD)</label>
          <input class="input tabular-nums" id="tplAmt" type="number" min="1" required value="${existing?.amount || ''}" />
        </div>
        <div class="form-group">
          <label class="form-label">預設帳戶</label>
          <select class="select" id="tplAcc">
            ${store.state.accounts.map((a) => `<option value="${esc(a.id)}" ${existing?.accountId === a.id ? 'selected' : ''}>${esc(a.icon)} ${esc(a.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">標籤</label>
          <input class="input" id="tplTags" value="${esc((existing?.tags || []).join(', '))}" placeholder="咖啡, 上班" />
        </div>
        <div class="form-group full">
          <label class="form-label">備註</label>
          <input class="input" id="tplNote" value="${esc(existing?.note || '')}" />
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost" id="btnCancelModal" type="button">取消</button>
        <button class="btn btn-primary" type="submit">儲存模板</button>
      </div>
    </form>
  `);

  const syncCats = () => {
    const t = $('#tplType').value;
    const cats = store.state.categories.filter((c) => c.type === t);
    $('#tplCat').innerHTML = cats.map((c) => `<option value="${esc(c.id)}" ${existing?.categoryId === c.id ? 'selected' : ''}>${esc(c.icon)} ${esc(c.name)}</option>`).join('');
  };
  syncCats();
  $('#tplType').addEventListener('change', syncCats);
  $('#btnCloseModal').addEventListener('click', closeModal);
  $('#btnCancelModal').addEventListener('click', closeModal);
  $('#tplForm').addEventListener('submit', (e) => {
    e.preventDefault();
    store.upsertTemplate({
      id: existing?.id,
      name: $('#tplName').value,
      type: $('#tplType').value,
      categoryId: $('#tplCat').value,
      amount: Number($('#tplAmt').value),
      accountId: $('#tplAcc').value,
      tags: parseTagsInput($('#tplTags').value),
      note: $('#tplNote').value,
    });
    closeModal();
    showToast('已儲存常用模板 ⚡');
  });
}

function openRecurringModal(existing = null) {
  const isEdit = Boolean(existing);
  const type = existing?.type || 'expense';
  openModal(`
    <div class="modal-header">
      <h2 class="modal-title">${isEdit ? '✏️ 編輯定期規則' : '🔁 新增定期收支'}</h2>
      <button class="icon-btn" id="btnCloseModal" type="button">${iconSvg('close')}</button>
    </div>
    <form id="recForm">
      <div class="form-grid">
        <div class="form-group">
          <label class="form-label">項目名稱</label>
          <input class="input" id="recName" required value="${esc(existing?.name || '')}" placeholder="例如：房租、Spotify" />
        </div>
        <div class="form-group">
          <label class="form-label">類型</label>
          <select class="select" id="recType">
            <option value="expense" ${type === 'expense' ? 'selected' : ''}>支出</option>
            <option value="income" ${type === 'income' ? 'selected' : ''}>收入</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">分類</label>
          <select class="select" id="recCat"></select>
        </div>
        <div class="form-group">
          <label class="form-label">金額 (TWD)</label>
          <input class="input tabular-nums" id="recAmt" type="number" min="1" required value="${existing?.amount || ''}" />
        </div>
        <div class="form-group">
          <label class="form-label">帳戶</label>
          <select class="select" id="recAcc">
            ${store.state.accounts.map((a) => `<option value="${esc(a.id)}" ${existing?.accountId === a.id ? 'selected' : ''}>${esc(a.icon)} ${esc(a.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">週期頻率</label>
          <select class="select" id="recFreq">
            <option value="monthly" ${existing?.frequency === 'monthly' ? 'selected' : ''}>每月</option>
            <option value="weekly" ${existing?.frequency === 'weekly' ? 'selected' : ''}>每週</option>
            <option value="yearly" ${existing?.frequency === 'yearly' ? 'selected' : ''}>每年</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">每月扣款日 (1-31)</label>
          <input class="input" id="recDay" type="number" min="1" max="31" value="${existing?.dayOfMonth || new Date().getDate()}" />
        </div>
        <div class="form-group">
          <label class="form-label">下次到期日</label>
          <input class="input" id="recNext" type="date" required value="${existing?.nextDate || todayStr()}" />
        </div>
        <div class="form-group full">
          <label class="form-label">備註</label>
          <input class="input" id="recNote" value="${esc(existing?.note || '')}" />
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost" id="btnCancelModal" type="button">取消</button>
        <button class="btn btn-primary" type="submit">儲存規則</button>
      </div>
    </form>
  `);

  const syncCats = () => {
    const t = $('#recType').value;
    const cats = store.state.categories.filter((c) => c.type === t);
    $('#recCat').innerHTML = cats.map((c) => `<option value="${esc(c.id)}" ${existing?.categoryId === c.id ? 'selected' : ''}>${esc(c.icon)} ${esc(c.name)}</option>`).join('');
  };
  syncCats();
  $('#recType').addEventListener('change', syncCats);
  $('#btnCloseModal').addEventListener('click', closeModal);
  $('#btnCancelModal').addEventListener('click', closeModal);
  $('#recForm').addEventListener('submit', (e) => {
    e.preventDefault();
    store.upsertRecurring({
      id: existing?.id,
      name: $('#recName').value,
      type: $('#recType').value,
      categoryId: $('#recCat').value,
      amount: Number($('#recAmt').value),
      accountId: $('#recAcc').value,
      frequency: $('#recFreq').value,
      dayOfMonth: Number($('#recDay').value) || 1,
      nextDate: $('#recNext').value,
      active: existing?.active !== false,
      note: $('#recNote').value,
    });
    closeModal();
    showToast('已儲存定期收支規則 🔁');
  });
}

function openSettingsModal() {
  const renderCatList = () => store.state.categories.map((c) => `
    <span class="cat-pill" style="padding:6px 10px">
      <span>${esc(c.icon)} ${esc(c.name)}</span>
      <span style="font-size:0.7rem;color:var(--text-muted)">(${c.type === 'income' ? '收' : '支'})</span>
      ${store.state.categories.length > 2 ? `<button type="button" data-del-cat="${esc(c.id)}" style="border:none;background:none;cursor:pointer;color:var(--danger);padding:0 2px">×</button>` : ''}
    </span>
  `).join('');

  openModal(`
    <div class="modal-header">
      <h2 class="modal-title">⚙️ 分類管理與帳本資料</h2>
      <button class="icon-btn" id="btnCloseModal" type="button">${iconSvg('close')}</button>
    </div>

    <div style="margin-bottom:18px">
      <h3 style="margin:0 0 10px;font-size:0.95rem">🌸 自訂收支分類</h3>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px" id="settingsCatList">
        ${renderCatList()}
      </div>
      <form id="addCatForm" style="display:grid;grid-template-columns:64px 1fr 90px 100px auto;gap:8px;align-items:center">
        <input class="input" id="newCatIcon" value="🧁" maxlength="4" title="Emoji 圖示" />
        <input class="input" id="newCatName" placeholder="新分類名稱" required />
        <select class="select" id="newCatType">
          <option value="expense">支出</option>
          <option value="income">收入</option>
        </select>
        <select class="select" id="newCatColor">
          ${MACARON_PALETTE.map((hex, i) => `<option value="${hex}">馬卡龍色 ${i + 1}</option>`).join('')}
        </select>
        <button class="btn btn-soft btn-sm" type="submit">新增</button>
      </form>
    </div>

    <div style="padding-top:16px;border-top:1px solid var(--border);display:flex;flex-direction:column;gap:10px">
      <h3 style="margin:0;font-size:0.95rem">📦 Excel 範本與資料維護</h3>
      <div style="display:flex;flex-wrap:wrap;gap:10px">
        <button class="btn btn-soft btn-sm" id="btnDlBlankTpl" type="button">下載 Excel 匯入空白範本</button>
        <button class="btn btn-ghost btn-sm" id="btnLoadDemoData" type="button">重新載入馬卡龍示範資料</button>
        <button class="btn btn-danger btn-sm" id="btnResetEmptyData" type="button">清空全部資料</button>
      </div>
    </div>

    <div class="modal-footer">
      <button class="btn btn-primary" id="btnDoneSettings" type="button">完成</button>
    </div>
  `, true);

  $('#btnCloseModal').addEventListener('click', closeModal);
  $('#btnDoneSettings').addEventListener('click', closeModal);

  const bindDelCat = () => {
    $$('[data-del-cat]', $('#settingsCatList')).forEach((btn) => {
      btn.addEventListener('click', () => {
        store.deleteCategory(btn.dataset.delCat);
        $('#settingsCatList').innerHTML = renderCatList();
        bindDelCat();
      });
    });
  };
  bindDelCat();

  $('#addCatForm').addEventListener('submit', (e) => {
    e.preventDefault();
    store.addCategory({
      icon: $('#newCatIcon').value || '🌸',
      name: $('#newCatName').value,
      type: $('#newCatType').value,
      color: $('#newCatColor').value,
    });
    $('#newCatName').value = '';
    $('#settingsCatList').innerHTML = renderCatList();
    bindDelCat();
    showToast('已新增自訂分類 🧁');
  });

  $('#btnDlBlankTpl').addEventListener('click', async () => {
    try {
      await downloadBlankTemplate();
      showToast('已下載空白 Excel 匯入範本 📄');
    } catch (err) {
      showToast(`下載失敗：${err.message}`);
    }
  });

  $('#btnLoadDemoData').addEventListener('click', () => {
    if (confirm('確定要用示範資料取代目前帳本嗎？')) {
      store.loadDemo();
      closeModal();
      showToast('已載入馬卡龍示範帳本 🧁');
    }
  });

  $('#btnResetEmptyData').addEventListener('click', () => {
    if (confirm('確定清空所有收支紀錄與模板嗎？建議先匯出 Excel 備份！')) {
      store.resetToEmpty();
      closeModal();
      showToast('已清空所有資料');
    }
  });
}

function openImportPreviewModal(parsed, filename) {
  openModal(`
    <div class="modal-header">
      <h2 class="modal-title">📥 匯入 Excel 預覽確認</h2>
      <button class="icon-btn" id="btnCloseModal" type="button">${iconSvg('close')}</button>
    </div>
    <p style="margin:0 0 14px;color:var(--text-secondary)">檔案名稱：<strong>${esc(filename)}</strong></p>
    <div class="summary-strip" style="flex-direction:column;gap:8px">
      <div>🧾 解析到收支明細：<strong>${parsed.transactions.length} 筆</strong></div>
      <div>👛 包含帳戶數：<strong>${parsed.accounts.length} 個</strong></div>
      <div>🌸 包含分類數：<strong>${parsed.categories.length} 個</strong></div>
      <div>🔁 包含定期規則 / 模板：<strong>${parsed.recurring.length} 筆規則 · ${parsed.templates.length} 個模板</strong></div>
    </div>
    <p style="font-size:0.84rem;color:var(--text-muted);line-height:1.5">
      • <strong>合併匯入</strong>：保留現有帳本資料，只補入新的明細（依編號自動去重）。<br/>
      • <strong>覆蓋還原</strong>：完全以此 Excel 檔取代目前瀏覽器內的帳本資料。
    </p>
    <div class="modal-footer">
      <button class="btn btn-ghost" id="btnCancelModal" type="button">取消</button>
      <button class="btn btn-soft" id="btnMergeImport" type="button">合併匯入明細</button>
      <button class="btn btn-primary" id="btnReplaceImport" type="button">覆蓋還原整本</button>
    </div>
  `);

  $('#btnCloseModal').addEventListener('click', closeModal);
  $('#btnCancelModal').addEventListener('click', closeModal);

  $('#btnMergeImport').addEventListener('click', () => {
    const added = store.mergeImport(parsed);
    closeModal();
    showToast(`合併完成！共新增 ${added} 筆明細 📥`);
  });

  $('#btnReplaceImport').addEventListener('click', () => {
    store.replaceAll(parsed);
    closeModal();
    showToast(`已成功還原 ${parsed.transactions.length} 筆明細 ✨`);
  });
}

// ============================================================================
// Excel Actions & App Initialization
// ============================================================================

async function handleExportExcel() {
  try {
    const filename = await exportWorkbook(store, appState.selectedMonth);
    store.markExported();
    showToast(`已匯出多工作表 Excel：${filename} 📊`);
  } catch (err) {
    console.error(err);
    showToast(`匯出失敗：${err.message}`);
  }
}

function triggerImportExcel() {
  const input = $('#excelFileInput');
  input.value = '';
  input.click();
}

function renderCurrentView() {
  updateSyncStatusUI();
  updateRecurringBadge();
  renderBanners();

  const container = $('#viewContainer');
  switch (appState.view) {
    case 'transactions':
      renderTransactions(container);
      break;
    case 'analytics':
      renderAnalytics(container);
      break;
    case 'accounts':
      renderAccounts(container);
      break;
    case 'recurring':
      renderRecurring(container);
      break;
    case 'dashboard':
    default:
      renderDashboard(container);
      break;
  }
}

function init() {
  initTheme();
  hydrateIcons();

  $('#globalMonthPicker').value = appState.selectedMonth;

  $('#globalMonthPicker').addEventListener('change', (e) => {
    if (e.target.value) {
      appState.selectedMonth = e.target.value;
      renderCurrentView();
    }
  });

  $('#btnPrevMonth').addEventListener('click', () => {
    appState.selectedMonth = shiftMonth(appState.selectedMonth, -1);
    $('#globalMonthPicker').value = appState.selectedMonth;
    renderCurrentView();
  });

  $('#btnNextMonth').addEventListener('click', () => {
    appState.selectedMonth = shiftMonth(appState.selectedMonth, 1);
    $('#globalMonthPicker').value = appState.selectedMonth;
    renderCurrentView();
  });

  $('#btnThemeToggle').addEventListener('click', toggleTheme);

  $('#btnQuickAddSidebar').addEventListener('click', () => openTransactionModal());
  $('#btnQuickAddMobile').addEventListener('click', () => openTransactionModal());

  $('#btnExportExcelSidebar').addEventListener('click', handleExportExcel);
  $('#btnExportExcelTop').addEventListener('click', handleExportExcel);

  $('#btnImportExcelSidebar').addEventListener('click', triggerImportExcel);
  $('#btnImportExcelTop').addEventListener('click', triggerImportExcel);

  $('#btnOpenSettings').addEventListener('click', openSettingsModal);
  $('#btnOpenSettingsMobile').addEventListener('click', openSettingsModal);

  $$('.nav-item, .mobile-nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.view) switchView(btn.dataset.view);
    });
  });

  $('#excelFileInput').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseExcelFile(file, store);
      openImportPreviewModal(parsed, file.name);
    } catch (err) {
      console.error(err);
      showToast(`讀取 Excel 失敗：${err.message}`);
    }
  });

  $('#modalBackdrop').addEventListener('click', (e) => {
    if (e.target === $('#modalBackdrop')) closeModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#modalBackdrop').classList.contains('hidden')) {
      closeModal();
    } else if (
      (e.key === 'n' || e.key === 'N') &&
      $('#modalBackdrop').classList.contains('hidden') &&
      !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
    ) {
      e.preventDefault();
      openTransactionModal();
    }
  });

  store.subscribe(() => renderCurrentView());
  switchView('dashboard');
}

document.addEventListener('DOMContentLoaded', init);
