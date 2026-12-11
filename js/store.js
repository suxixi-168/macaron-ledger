/**
 * 雲朵帳本 · 資料狀態與財務計算核心
 */

export const STORAGE_KEY = 'macaron_ledger_v1';
export const THEME_KEY = 'macaron_ledger_theme';

export const MACARON_PALETTE = [
  '#F49AC1', // 馬卡龍粉紅
  '#B695E8', // 薰衣草紫
  '#8FC9F9', // 蘇打藍
  '#88DDBB', // 薄荷綠
  '#F7C58E', // 蜜桃杏
  '#EFA8E4', // 莓果紫粉
  '#A5B4FC', // 紫羅蘭藍
  '#F59E9E', // 珊瑚粉
  '#C4E59B', // 抹茶奶綠
  '#D4A5FF', // 芋泥紫
];

export const DEFAULT_CATEGORIES = [
  { id: 'cat_food', name: '餐飲美食', type: 'expense', icon: '🍓', color: '#F49AC1' },
  { id: 'cat_drink', name: '咖啡手搖', type: 'expense', icon: '🧋', color: '#EFA8E4' },
  { id: 'cat_transport', name: '交通通勤', type: 'expense', icon: '🚇', color: '#8FC9F9' },
  { id: 'cat_shopping', name: '服飾購物', type: 'expense', icon: '🛍️', color: '#B695E8' },
  { id: 'cat_home', name: '居家房租', type: 'expense', icon: '🏠', color: '#F7C58E' },
  { id: 'cat_fun', name: '休閒娛樂', type: 'expense', icon: '🎀', color: '#D4A5FF' },
  { id: 'cat_health', name: '醫療保健', type: 'expense', icon: '💊', color: '#F59E9E' },
  { id: 'cat_study', name: '學習成長', type: 'expense', icon: '📚', color: '#A5B4FC' },
  { id: 'cat_other_exp', name: '其他支出', type: 'expense', icon: '✨', color: '#C4E59B' },

  { id: 'cat_salary', name: '薪資收入', type: 'income', icon: '💼', color: '#88DDBB' },
  { id: 'cat_bonus', name: '獎金紅包', type: 'income', icon: '🧧', color: '#F49AC1' },
  { id: 'cat_invest', name: '投資理財', type: 'income', icon: '📈', color: '#A5B4FC' },
  { id: 'cat_side', name: '副業接案', type: 'income', icon: '🧁', color: '#F7C58E' },
  { id: 'cat_other_inc', name: '其他收入', type: 'income', icon: '🌈', color: '#B695E8' },
];

export const DEFAULT_ACCOUNTS = [
  { id: 'acc_cash', name: '現金錢包', type: '現金', icon: '👛', initialBalance: 4500, note: '日常隨身零用金' },
  { id: 'acc_bank', name: '薪轉銀行', type: '銀行帳戶', icon: '🏦', initialBalance: 68000, note: '主要儲蓄與扣款帳戶' },
  { id: 'acc_linepay', name: '行動支付', type: '電子錢包', icon: '📱', initialBalance: 3200, note: 'LINE Pay / 悠遊付' },
  { id: 'acc_card', name: '粉紫信用卡', type: '信用卡', icon: '💳', initialBalance: 0, note: '每月 15 日自動扣繳' },
];

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function todayStr() {
  const d = new Date();
  return toISODate(d);
}

export function currentMonthStr() {
  return todayStr().slice(0, 7);
}

export function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftMonth(monthStr, delta) {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function formatCurrency(amount, showSign = false) {
  const n = Math.round(Number(amount) || 0);
  const abs = Math.abs(n).toLocaleString('zh-TW');
  if (showSign) {
    if (n > 0) return `+NT$ ${abs}`;
    if (n < 0) return `-NT$ ${abs}`;
  }
  return n < 0 ? `-NT$ ${abs}` : `NT$ ${abs}`;
}

export function formatMonthLabel(monthStr) {
  if (!monthStr || !monthStr.includes('-')) return monthStr;
  const [y, m] = monthStr.split('-');
  return `${y} 年 ${Number(m)} 月`;
}

export function buildDemoData() {
  const now = new Date();
  const ym = (offsetMonths, day) => {
    const d = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1);
    const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, maxDay));
    return toISODate(d);
  };

  const today = todayStr();
  const transactions = [
    // 本月收入與支出
    { id: 'tx_demo_1', date: ym(0, 5), type: 'income', categoryId: 'cat_salary', title: '本月薪資入帳', amount: 52000, accountId: 'acc_bank', toAccountId: '', tags: ['固定收入'], note: '月薪轉帳' },
    { id: 'tx_demo_2', date: ym(0, 1), type: 'expense', categoryId: 'cat_home', title: '小套房月租', amount: 14500, accountId: 'acc_bank', toAccountId: '', tags: ['房租', '固定支出'], note: '含管理費' },
    { id: 'tx_demo_3', date: ym(0, 2), type: 'expense', categoryId: 'cat_drink', title: '薰衣草鮮奶茶', amount: 75, accountId: 'acc_linepay', toAccountId: '', tags: ['下午茶'], note: '微糖少冰' },
    { id: 'tx_demo_4', date: ym(0, 3), type: 'expense', categoryId: 'cat_transport', title: 'TPASS 月票加值', amount: 1200, accountId: 'acc_linepay', toAccountId: '', tags: ['通勤'], note: '雙北生活圈' },
    { id: 'tx_demo_5', date: ym(0, 4), type: 'expense', categoryId: 'cat_food', title: '粉紅義大利麵聚餐', amount: 680, accountId: 'acc_card', toAccountId: '', tags: ['聚餐', '朋友'], note: '中山站小店' },
    { id: 'tx_demo_6', date: ym(0, 6), type: 'expense', categoryId: 'cat_shopping', title: '馬卡龍色系筆記本與貼紙', amount: 540, accountId: 'acc_card', toAccountId: '', tags: ['文具', '手帳'], note: '誠品購入' },
    { id: 'tx_demo_7', date: ym(0, 7), type: 'transfer', categoryId: '', title: '補貼現金錢包', amount: 2000, accountId: 'acc_bank', toAccountId: 'acc_cash', tags: ['提領'], note: 'ATM 領現' },
    { id: 'tx_demo_8', date: ym(0, 8), type: 'expense', categoryId: 'cat_food', title: '超市生鮮採買', amount: 920, accountId: 'acc_cash', toAccountId: '', tags: ['自煮'], note: '草莓與優格' },
    { id: 'tx_demo_9', date: ym(0, 9), type: 'expense', categoryId: 'cat_fun', title: '週末電影與爆米花', amount: 490, accountId: 'acc_card', toAccountId: '', tags: ['週末'], note: '' },
    { id: 'tx_demo_10', date: ym(0, 10), type: 'income', categoryId: 'cat_side', title: '插畫委託尾款', amount: 4800, accountId: 'acc_bank', toAccountId: '', tags: ['接案'], note: '品牌頭像設計' },
    { id: 'tx_demo_11', date: ym(0, 10), type: 'expense', categoryId: 'cat_food', title: '日式早午餐拼盤', amount: 340, accountId: 'acc_linepay', toAccountId: '', tags: ['早午餐'], note: '' },

    // 上個月
    { id: 'tx_demo_p1', date: ym(-1, 5), type: 'income', categoryId: 'cat_salary', title: '上月薪資', amount: 52000, accountId: 'acc_bank', toAccountId: '', tags: ['固定收入'], note: '' },
    { id: 'tx_demo_p2', date: ym(-1, 1), type: 'expense', categoryId: 'cat_home', title: '小套房月租', amount: 14500, accountId: 'acc_bank', toAccountId: '', tags: ['房租'], note: '' },
    { id: 'tx_demo_p3', date: ym(-1, 9), type: 'expense', categoryId: 'cat_food', title: '朋友生日餐聚', amount: 1850, accountId: 'acc_card', toAccountId: '', tags: ['聚餐'], note: '' },
    { id: 'tx_demo_p4', date: ym(-1, 14), type: 'expense', categoryId: 'cat_shopping', title: '春季針織外套', amount: 2290, accountId: 'acc_card', toAccountId: '', tags: ['服飾'], note: '' },
    { id: 'tx_demo_p5', date: ym(-1, 20), type: 'expense', categoryId: 'cat_study', title: '線上設計課程', amount: 1680, accountId: 'acc_bank', toAccountId: '', tags: ['進修'], note: '' },
    { id: 'tx_demo_p6', date: ym(-1, 24), type: 'expense', categoryId: 'cat_food', title: '日常餐費總計', amount: 6200, accountId: 'acc_cash', toAccountId: '', tags: ['日常'], note: '' },

    // 前 2-4 個月趨勢資料
    { id: 'tx_demo_m2_i', date: ym(-2, 5), type: 'income', categoryId: 'cat_salary', title: '月薪入帳', amount: 50000, accountId: 'acc_bank', toAccountId: '', tags: [], note: '' },
    { id: 'tx_demo_m2_e', date: ym(-2, 12), type: 'expense', categoryId: 'cat_home', title: '房租與生活費', amount: 27400, accountId: 'acc_bank', toAccountId: '', tags: [], note: '' },
    { id: 'tx_demo_m3_i', date: ym(-3, 5), type: 'income', categoryId: 'cat_salary', title: '月薪 + 績效獎金', amount: 58500, accountId: 'acc_bank', toAccountId: '', tags: ['獎金'], note: '' },
    { id: 'tx_demo_m3_e', date: ym(-3, 18), type: 'expense', categoryId: 'cat_shopping', title: '房租與年節採購', amount: 31200, accountId: 'acc_card', toAccountId: '', tags: [], note: '' },
    { id: 'tx_demo_m4_i', date: ym(-4, 5), type: 'income', categoryId: 'cat_salary', title: '月薪入帳', amount: 50000, accountId: 'acc_bank', toAccountId: '', tags: [], note: '' },
    { id: 'tx_demo_m4_e', date: ym(-4, 15), type: 'expense', categoryId: 'cat_food', title: '房租與日常支出', amount: 24800, accountId: 'acc_bank', toAccountId: '', tags: [], note: '' },
  ];

  const budgets = {
    monthlyTotal: 30000,
    byCategory: {
      cat_food: 7500,
      cat_drink: 1500,
      cat_shopping: 3500,
      cat_transport: 2000,
      cat_fun: 2500,
    },
  };

  const templates = [
    { id: 'tpl_coffee', name: '早晨拿鐵', type: 'expense', categoryId: 'cat_drink', amount: 85, accountId: 'acc_linepay', tags: ['咖啡'], note: '超商 / 咖啡廳' },
    { id: 'tpl_lunch', name: '平日午餐', type: 'expense', categoryId: 'cat_food', amount: 140, accountId: 'acc_cash', tags: ['午餐'], note: '' },
    { id: 'tpl_boba', name: '療癒手搖飲', type: 'expense', categoryId: 'cat_drink', amount: 65, accountId: 'acc_linepay', tags: ['手搖'], note: '微糖少冰' },
    { id: 'tpl_taxi', name: '晚歸計程車', type: 'expense', categoryId: 'cat_transport', amount: 220, accountId: 'acc_card', tags: ['交通'], note: '' },
  ];

  const recurring = [
    {
      id: 'rec_netflix',
      name: '串流影音訂閱',
      type: 'expense',
      categoryId: 'cat_fun',
      amount: 390,
      accountId: 'acc_card',
      frequency: 'monthly',
      dayOfMonth: now.getDate(),
      nextDate: today, // 設為今天到期，方便一進畫面體驗到期提醒
      active: true,
      note: '每月自動扣款訂閱提醒',
    },
    {
      id: 'rec_rent',
      name: '小套房月租',
      type: 'expense',
      categoryId: 'cat_home',
      amount: 14500,
      accountId: 'acc_bank',
      frequency: 'monthly',
      dayOfMonth: 1,
      nextDate: ym(1, 1),
      active: true,
      note: '每月 1 日轉帳房東',
    },
    {
      id: 'rec_salary',
      name: '每月薪資入帳',
      type: 'income',
      categoryId: 'cat_salary',
      amount: 52000,
      accountId: 'acc_bank',
      frequency: 'monthly',
      dayOfMonth: 5,
      nextDate: ym(1, 5),
      active: true,
      note: '固定薪轉日',
    },
  ];

  return {
    version: 1,
    isDemo: true,
    lastExportAt: null,
    dirtySinceExport: false,
    categories: structuredClone(DEFAULT_CATEGORIES),
    accounts: structuredClone(DEFAULT_ACCOUNTS),
    budgets,
    templates,
    recurring,
    transactions,
  };
}

export function buildEmptyState() {
  return {
    version: 1,
    isDemo: false,
    lastExportAt: null,
    dirtySinceExport: false,
    categories: structuredClone(DEFAULT_CATEGORIES),
    accounts: structuredClone(DEFAULT_ACCOUNTS.map((a) => ({ ...a, initialBalance: 0 }))),
    budgets: { monthlyTotal: 25000, byCategory: {} },
    templates: [],
    recurring: [],
    transactions: [],
  };
}

class LedgerStore {
  constructor() {
    this.state = this.load();
    this.listeners = new Set();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return this.normalizeState(parsed);
      }
    } catch (err) {
      console.warn('讀取本地資料失敗，將使用示範帳本:', err);
    }
    const demo = buildDemoData();
    this.persist(demo);
    return demo;
  }

  normalizeState(data) {
    const fallback = buildEmptyState();
    return {
      version: 1,
      isDemo: Boolean(data.isDemo),
      lastExportAt: data.lastExportAt || null,
      dirtySinceExport: Boolean(data.dirtySinceExport),
      categories: Array.isArray(data.categories) && data.categories.length ? data.categories : fallback.categories,
      accounts: Array.isArray(data.accounts) && data.accounts.length ? data.accounts : fallback.accounts,
      budgets: {
        monthlyTotal: Number(data.budgets?.monthlyTotal) || 0,
        byCategory: data.budgets?.byCategory || {},
      },
      templates: Array.isArray(data.templates) ? data.templates : [],
      recurring: Array.isArray(data.recurring) ? data.recurring : [],
      transactions: Array.isArray(data.transactions) ? data.transactions : [],
    };
  }

  persist(nextState = this.state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch (err) {
      console.error('儲存資料失敗:', err);
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  commit(markDirty = true) {
    if (markDirty) {
      this.state.dirtySinceExport = true;
    }
    this.persist();
    this.listeners.forEach((fn) => fn(this.state));
  }

  // ---- Transactions ----
  addTransaction(tx) {
    const entry = {
      id: tx.id || uid('tx'),
      date: tx.date || todayStr(),
      type: tx.type || 'expense',
      categoryId: tx.type === 'transfer' ? '' : tx.categoryId,
      title: (tx.title || '').trim() || '未命名項目',
      amount: Math.max(0, Math.round(Number(tx.amount) || 0)),
      accountId: tx.accountId,
      toAccountId: tx.type === 'transfer' ? tx.toAccountId : '',
      tags: Array.isArray(tx.tags) ? tx.tags : parseTagsInput(tx.tags),
      note: (tx.note || '').trim(),
    };
    this.state.transactions.unshift(entry);
    this.commit(true);
    return entry;
  }

  updateTransaction(id, patch) {
    const idx = this.state.transactions.findIndex((t) => t.id === id);
    if (idx === -1) return null;
    const prev = this.state.transactions[idx];
    const nextType = patch.type || prev.type;
    this.state.transactions[idx] = {
      ...prev,
      ...patch,
      type: nextType,
      categoryId: nextType === 'transfer' ? '' : (patch.categoryId ?? prev.categoryId),
      toAccountId: nextType === 'transfer' ? (patch.toAccountId ?? prev.toAccountId) : '',
      amount: Math.max(0, Math.round(Number(patch.amount ?? prev.amount) || 0)),
      tags: Array.isArray(patch.tags) ? patch.tags : parseTagsInput(patch.tags ?? prev.tags),
    };
    this.commit(true);
    return this.state.transactions[idx];
  }

  deleteTransaction(id) {
    const idx = this.state.transactions.findIndex((t) => t.id === id);
    if (idx === -1) return null;
    const [removed] = this.state.transactions.splice(idx, 1);
    this.commit(true);
    return removed;
  }

  // ---- Accounts ----
  upsertAccount(acc) {
    if (acc.id) {
      const idx = this.state.accounts.findIndex((a) => a.id === acc.id);
      if (idx !== -1) {
        this.state.accounts[idx] = {
          ...this.state.accounts[idx],
          ...acc,
          initialBalance: Math.round(Number(acc.initialBalance) || 0),
        };
        this.commit(true);
        return;
      }
    }
    this.state.accounts.push({
      id: uid('acc'),
      name: acc.name.trim(),
      type: acc.type || '銀行帳戶',
      icon: acc.icon || '💳',
      initialBalance: Math.round(Number(acc.initialBalance) || 0),
      note: (acc.note || '').trim(),
    });
    this.commit(true);
  }

  deleteAccount(id) {
    if (this.state.accounts.length <= 1) return false;
    this.state.accounts = this.state.accounts.filter((a) => a.id !== id);
    this.commit(true);
    return true;
  }

  // ---- Budgets & Categories ----
  updateBudgets(monthlyTotal, byCategory) {
    this.state.budgets = {
      monthlyTotal: Math.max(0, Math.round(Number(monthlyTotal) || 0)),
      byCategory: { ...byCategory },
    };
    this.commit(true);
  }

  addCategory(cat) {
    this.state.categories.push({
      id: uid('cat'),
      name: cat.name.trim(),
      type: cat.type === 'income' ? 'income' : 'expense',
      icon: cat.icon || '✨',
      color: cat.color || MACARON_PALETTE[this.state.categories.length % MACARON_PALETTE.length],
    });
    this.commit(true);
  }

  deleteCategory(id) {
    this.state.categories = this.state.categories.filter((c) => c.id !== id);
    if (this.state.budgets.byCategory[id]) {
      delete this.state.budgets.byCategory[id];
    }
    this.commit(true);
  }

  // ---- Templates & Recurring ----
  upsertTemplate(tpl) {
    if (tpl.id) {
      const idx = this.state.templates.findIndex((t) => t.id === tpl.id);
      if (idx !== -1) {
        this.state.templates[idx] = { ...this.state.templates[idx], ...tpl };
        this.commit(true);
        return;
      }
    }
    this.state.templates.push({
      id: uid('tpl'),
      name: tpl.name.trim(),
      type: tpl.type || 'expense',
      categoryId: tpl.categoryId,
      amount: Math.max(0, Math.round(Number(tpl.amount) || 0)),
      accountId: tpl.accountId,
      tags: Array.isArray(tpl.tags) ? tpl.tags : parseTagsInput(tpl.tags),
      note: (tpl.note || '').trim(),
    });
    this.commit(true);
  }

  deleteTemplate(id) {
    this.state.templates = this.state.templates.filter((t) => t.id !== id);
    this.commit(true);
  }

  applyTemplate(id, customDate = todayStr()) {
    const tpl = this.state.templates.find((t) => t.id === id);
    if (!tpl) return null;
    return this.addTransaction({
      date: customDate,
      type: tpl.type,
      categoryId: tpl.categoryId,
      title: tpl.name,
      amount: tpl.amount,
      accountId: tpl.accountId,
      tags: [...(tpl.tags || [])],
      note: tpl.note || '來自常用模板',
    });
  }

  upsertRecurring(rule) {
    if (rule.id) {
      const idx = this.state.recurring.findIndex((r) => r.id === rule.id);
      if (idx !== -1) {
        this.state.recurring[idx] = { ...this.state.recurring[idx], ...rule };
        this.commit(true);
        return;
      }
    }
    this.state.recurring.push({
      id: uid('rec'),
      name: rule.name.trim(),
      type: rule.type || 'expense',
      categoryId: rule.categoryId,
      amount: Math.max(0, Math.round(Number(rule.amount) || 0)),
      accountId: rule.accountId,
      frequency: rule.frequency || 'monthly',
      dayOfMonth: Math.min(31, Math.max(1, Number(rule.dayOfMonth) || 1)),
      nextDate: rule.nextDate || todayStr(),
      active: rule.active !== false,
      note: (rule.note || '').trim(),
    });
    this.commit(true);
  }

  toggleRecurring(id) {
    const rule = this.state.recurring.find((r) => r.id === id);
    if (!rule) return;
    rule.active = !rule.active;
    this.commit(true);
  }

  deleteRecurring(id) {
    this.state.recurring = this.state.recurring.filter((r) => r.id !== id);
    this.commit(true);
  }

  executeRecurring(id) {
    const rule = this.state.recurring.find((r) => r.id === id);
    if (!rule) return null;
    const tx = this.addTransaction({
      date: rule.nextDate <= todayStr() ? rule.nextDate : todayStr(),
      type: rule.type,
      categoryId: rule.categoryId,
      title: rule.name,
      amount: rule.amount,
      accountId: rule.accountId,
      tags: ['定期帳單'],
      note: rule.note || '定期自動提醒入帳',
    });
    rule.nextDate = advanceRecurringDate(rule.nextDate, rule.frequency, rule.dayOfMonth);
    this.commit(true);
    return tx;
  }

  // ---- Bulk & Excel Sync ----
  markExported() {
    this.state.lastExportAt = new Date().toISOString();
    this.state.dirtySinceExport = false;
    this.persist();
    this.listeners.forEach((fn) => fn(this.state));
  }

  replaceAll(nextData) {
    this.state = this.normalizeState(nextData);
    this.state.isDemo = false;
    this.state.dirtySinceExport = false;
    this.persist();
    this.listeners.forEach((fn) => fn(this.state));
  }

  mergeImport(imported) {
    const existingIds = new Set(this.state.transactions.map((t) => t.id));
    let addedCount = 0;

    // 合併缺少的分類與帳戶
    const catNames = new Set(this.state.categories.map((c) => `${c.type}:${c.name}`));
    (imported.categories || []).forEach((c) => {
      if (!catNames.has(`${c.type}:${c.name}`)) {
        this.state.categories.push(c);
        catNames.add(`${c.type}:${c.name}`);
      }
    });

    const accNames = new Set(this.state.accounts.map((a) => a.name));
    (imported.accounts || []).forEach((a) => {
      if (!accNames.has(a.name)) {
        this.state.accounts.push(a);
        accNames.add(a.name);
      }
    });

    (imported.transactions || []).forEach((tx) => {
      if (!existingIds.has(tx.id)) {
        this.state.transactions.push(tx);
        existingIds.add(tx.id);
        addedCount += 1;
      }
    });

    this.state.transactions.sort((a, b) => b.date.localeCompare(a.date));
    this.state.isDemo = false;
    this.commit(true);
    return addedCount;
  }

  resetToEmpty() {
    this.state = buildEmptyState();
    this.persist();
    this.listeners.forEach((fn) => fn(this.state));
  }

  loadDemo() {
    this.state = buildDemoData();
    this.persist();
    this.listeners.forEach((fn) => fn(this.state));
  }

  // ---- Derived Selectors ----
  getCategory(id) {
    return this.state.categories.find((c) => c.id === id) || {
      id: 'unknown',
      name: '未分類',
      type: 'expense',
      icon: '🌸',
      color: '#D4A5FF',
    };
  }

  getAccount(id) {
    return this.state.accounts.find((a) => a.id === id) || {
      id: 'unknown',
      name: '未指定帳戶',
      type: '其他',
      icon: '💠',
      initialBalance: 0,
    };
  }

  getAccountBalances() {
    const map = {};
    this.state.accounts.forEach((acc) => {
      map[acc.id] = Number(acc.initialBalance) || 0;
    });
    this.state.transactions.forEach((tx) => {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'income') {
        if (map[tx.accountId] !== undefined) map[tx.accountId] += amt;
      } else if (tx.type === 'expense') {
        if (map[tx.accountId] !== undefined) map[tx.accountId] -= amt;
      } else if (tx.type === 'transfer') {
        if (map[tx.accountId] !== undefined) map[tx.accountId] -= amt;
        if (map[tx.toAccountId] !== undefined) map[tx.toAccountId] += amt;
      }
    });
    return map;
  }

  getMonthSummary(monthStr) {
    const txs = this.state.transactions
      .filter((t) => t.date.startsWith(monthStr))
      .sort((a, b) => b.date.localeCompare(a.date));

    let income = 0;
    let expense = 0;
    const expenseByCat = {};

    txs.forEach((t) => {
      if (t.type === 'income') income += t.amount;
      if (t.type === 'expense') {
        expense += t.amount;
        expenseByCat[t.categoryId] = (expenseByCat[t.categoryId] || 0) + t.amount;
      }
    });

    return {
      month: monthStr,
      transactions: txs,
      income,
      expense,
      balance: income - expense,
      savingsRate: income > 0 ? Math.round(((income - expense) / income) * 100) : 0,
      expenseByCat,
    };
  }

  getDueRecurring(referenceDate = todayStr()) {
    return this.state.recurring.filter((r) => r.active && r.nextDate <= referenceDate);
  }

  getAllTags() {
    const set = new Set();
    this.state.transactions.forEach((t) => (t.tags || []).forEach((tag) => set.add(tag)));
    return Array.from(set).sort();
  }
}

export function parseTagsInput(strOrArr) {
  if (Array.isArray(strOrArr)) return strOrArr.map((s) => String(s).trim()).filter(Boolean);
  if (!strOrArr) return [];
  return String(strOrArr)
    .split(/[,，\s#]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function advanceRecurringDate(dateStr, frequency, dayOfMonth = 1) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (frequency === 'weekly') {
    dt.setDate(dt.getDate() + 7);
    return toISODate(dt);
  }
  if (frequency === 'yearly') {
    dt.setFullYear(dt.getFullYear() + 1);
    return toISODate(dt);
  }
  // monthly
  const target = new Date(dt.getFullYear(), dt.getMonth() + 1, 1);
  const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(dayOfMonth || d, maxDay));
  return toISODate(target);
}

export const store = new LedgerStore();
