/**
 * 多工作表 Excel (.xlsx) 匯出與匯入模組 (ExcelJS)
 * 工作表結構：
 * 1. 收支明細 (含馬卡龍粉紫表頭、自動篩選、凍結首列、合計公式)
 * 2. 月度總覽統計 (含 SUMIFS 動態公式與分類統計)
 * 3. 帳戶與預算 (含帳戶餘額公式與預算達成狀態)
 * 4. 定期與模板 (常用模板 + 定期規則)
 * 5. _系統設定 (完整還原設定用中繼表)
 */
import { currentMonthStr, parseTagsInput, todayStr, uid } from './store.js';

const TYPE_TO_ZH = {
  expense: '支出',
  income: '收入',
  transfer: '轉帳',
};

const ZH_TO_TYPE = {
  支出: 'expense',
  expense: 'expense',
  收入: 'income',
  income: 'income',
  轉帳: 'transfer',
  transfer: 'transfer',
};

const FREQ_TO_ZH = {
  monthly: '每月',
  weekly: '每週',
  yearly: '每年',
};

const ZH_TO_FREQ = {
  每月: 'monthly',
  monthly: 'monthly',
  每週: 'weekly',
  weekly: 'weekly',
  每年: 'yearly',
  yearly: 'yearly',
};

const STYLES = {
  titleFill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE7D8FA' } },
  headerFillPink: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF7D5E8' } },
  headerFillLilac: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE6DAFA' } },
  zebraFill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF8FC' } },
  totalFill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4E8FB' } },
  headerFont: { name: 'Microsoft JhengHei', size: 11, bold: true, color: { argb: 'FF4A2B5B' } },
  titleFont: { name: 'Microsoft JhengHei', size: 14, bold: true, color: { argb: 'FF5D3573' } },
  bodyFont: { name: 'Microsoft JhengHei', size: 10.5, color: { argb: 'FF3B274B' } },
  border: {
    top: { style: 'thin', color: { argb: 'FFE8D4F2' } },
    left: { style: 'thin', color: { argb: 'FFE8D4F2' } },
    bottom: { style: 'thin', color: { argb: 'FFE8D4F2' } },
    right: { style: 'thin', color: { argb: 'FFE8D4F2' } },
  },
};

function styleHeaderRow(row, fill = STYLES.headerFillPink) {
  row.height = 26;
  row.eachCell((cell) => {
    cell.fill = fill;
    cell.font = STYLES.headerFont;
    cell.border = STYLES.border;
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });
}

function styleDataRow(row, zebra = false) {
  row.height = 22;
  row.eachCell({ includeEmpty: true }, (cell) => {
    if (zebra) cell.fill = STYLES.zebraFill;
    cell.font = STYLES.bodyFont;
    cell.border = STYLES.border;
    cell.alignment = { vertical: 'middle' };
  });
}

function triggerDownload(buffer, filename) {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function exportWorkbook(store, selectedMonth = currentMonthStr()) {
  if (!window.ExcelJS) {
    throw new Error('ExcelJS 函式庫尚未載入');
  }

  const wb = new window.ExcelJS.Workbook();
  wb.creator = '雲朵帳本 Macaron Ledger';
  wb.created = new Date();

  const state = store.state;
  const sortedTx = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date));
  const txEndRow = Math.max(2, sortedTx.length + 1);

  // =========================================================================
  // 1. 收支明細
  // =========================================================================
  const wsTx = wb.addWorksheet('收支明細', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  wsTx.columns = [
    { header: '編號', key: 'id', width: 20 },
    { header: '日期', key: 'date', width: 14 },
    { header: '月份', key: 'month', width: 11 },
    { header: '類型', key: 'type', width: 10 },
    { header: '分類', key: 'category', width: 15 },
    { header: '項目名稱', key: 'title', width: 24 },
    { header: '金額', key: 'amount', width: 14 },
    { header: '帳戶', key: 'account', width: 16 },
    { header: '轉入帳戶', key: 'toAccount', width: 16 },
    { header: '標籤', key: 'tags', width: 18 },
    { header: '備註', key: 'note', width: 28 },
  ];
  styleHeaderRow(wsTx.getRow(1), STYLES.headerFillPink);

  sortedTx.forEach((tx, idx) => {
    const cat = tx.type === 'transfer' ? { name: '帳戶轉帳' } : store.getCategory(tx.categoryId);
    const acc = store.getAccount(tx.accountId);
    const toAcc = tx.toAccountId ? store.getAccount(tx.toAccountId) : { name: '' };

    const row = wsTx.addRow({
      id: tx.id,
      date: tx.date,
      month: tx.date.slice(0, 7),
      type: TYPE_TO_ZH[tx.type] || '支出',
      category: cat.name,
      title: tx.title,
      amount: tx.amount,
      account: acc.name,
      toAccount: toAcc.name,
      tags: (tx.tags || []).join(', '),
      note: tx.note || '',
    });

    styleDataRow(row, idx % 2 === 1);
    row.getCell('date').alignment = { vertical: 'middle', horizontal: 'center' };
    row.getCell('month').alignment = { vertical: 'middle', horizontal: 'center' };
    row.getCell('type').alignment = { vertical: 'middle', horizontal: 'center' };
    const amtCell = row.getCell('amount');
    amtCell.numFmt = '#,##0';
    amtCell.alignment = { vertical: 'middle', horizontal: 'right' };
  });

  if (sortedTx.length > 0) {
    wsTx.autoFilter = {
      from: 'A1',
      to: `K${txEndRow}`,
    };
    const sumRow = wsTx.addRow([
      '合計',
      '',
      '',
      '',
      '收入總計 / 支出總計',
      { formula: `SUMIFS(G2:G${txEndRow},D2:D${txEndRow},"收入")` },
      { formula: `SUBTOTAL(9,G2:G${txEndRow})` },
      { formula: `SUMIFS(G2:G${txEndRow},D2:D${txEndRow},"支出")` },
      '',
      '',
      'F=總收入 / G=篩選總額 / H=總支出',
    ]);
    sumRow.height = 24;
    sumRow.eachCell((cell) => {
      cell.fill = STYLES.totalFill;
      cell.font = STYLES.headerFont;
      cell.border = STYLES.border;
    });
    ['F', 'G', 'H'].forEach((col) => {
      sumRow.getCell(col).numFmt = '#,##0';
    });
  }

  // =========================================================================
  // 2. 月度總覽統計 (使用 SUMIFS 連結收支明細)
  // =========================================================================
  const wsSum = wb.addWorksheet('月度總覽統計');
  wsSum.columns = [
    { width: 18 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 14 },
  ];

  const titleRow = wsSum.addRow(['🌸 雲朵帳本 · 月度收支總覽統計（公式自動連動「收支明細」）']);
  wsSum.mergeCells('A1:E1');
  titleRow.height = 30;
  titleRow.getCell(1).fill = STYLES.titleFill;
  titleRow.getCell(1).font = STYLES.titleFont;
  titleRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  wsSum.addRow([]);
  const monthHeader = wsSum.addRow(['月份', '總收入 (TWD)', '總支出 (TWD)', '月結餘 (TWD)', '儲蓄率']);
  styleHeaderRow(monthHeader, STYLES.headerFillLilac);

  const monthSet = new Set([selectedMonth, currentMonthStr()]);
  sortedTx.forEach((t) => {
    if (t.date && t.date.length >= 7) monthSet.add(t.date.slice(0, 7));
  });
  const months = Array.from(monthSet).sort().reverse();

  const txMonthRef = `收支明細!$C$2:$C$${txEndRow}`;
  const txTypeRef = `收支明細!$D$2:$D$${txEndRow}`;
  const txCatRef = `收支明細!$E$2:$E$${txEndRow}`;
  const txAmtRef = `收支明細!$G$2:$G$${txEndRow}`;

  months.forEach((m, idx) => {
    const r = wsSum.addRow([
      m,
      { formula: `SUMIFS(${txAmtRef},${txMonthRef},A${idx + 4},${txTypeRef},"收入")` },
      { formula: `SUMIFS(${txAmtRef},${txMonthRef},A${idx + 4},${txTypeRef},"支出")` },
      { formula: `B${idx + 4}-C${idx + 4}` },
      { formula: `IF(B${idx + 4}>0,(B${idx + 4}-C${idx + 4})/B${idx + 4},0)` },
    ]);
    styleDataRow(r, idx % 2 === 1);
    r.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };
    [2, 3, 4].forEach((c) => {
      r.getCell(c).numFmt = '#,##0';
      r.getCell(c).alignment = { vertical: 'middle', horizontal: 'right' };
    });
    r.getCell(5).numFmt = '0.0%';
    r.getCell(5).alignment = { vertical: 'middle', horizontal: 'right' };
  });

  wsSum.addRow([]);
  const catSecRow = wsSum.addRow([`🧁 ${selectedMonth} 各支出分類統計`, '分類預算上限', '實際支出', '剩餘額度', '佔總支出比']);
  styleHeaderRow(catSecRow, STYLES.headerFillPink);

  const expCats = state.categories.filter((c) => c.type === 'expense');
  const catStartRow = wsSum.rowCount + 1;
  const monthTotalExpRow = 4 + months.indexOf(selectedMonth);

  expCats.forEach((cat, idx) => {
    const rowIdx = catStartRow + idx;
    const budgetAmt = Number(state.budgets.byCategory[cat.id]) || 0;
    const r = wsSum.addRow([
      cat.name,
      budgetAmt,
      {
        formula: `SUMIFS(${txAmtRef},${txMonthRef},"${selectedMonth}",${txTypeRef},"支出",${txCatRef},A${rowIdx})`,
      },
      { formula: `IF(B${rowIdx}>0,B${rowIdx}-C${rowIdx},0)` },
      { formula: `IF(C$${monthTotalExpRow}>0,C${rowIdx}/C$${monthTotalExpRow},0)` },
    ]);
    styleDataRow(r, idx % 2 === 1);
    [2, 3, 4].forEach((c) => {
      r.getCell(c).numFmt = '#,##0';
      r.getCell(c).alignment = { vertical: 'middle', horizontal: 'right' };
    });
    r.getCell(5).numFmt = '0.0%';
    r.getCell(5).alignment = { vertical: 'middle', horizontal: 'right' };
  });

  // =========================================================================
  // 3. 帳戶與預算
  // =========================================================================
  const wsAcc = wb.addWorksheet('帳戶與預算');
  wsAcc.columns = [
    { width: 18 },
    { width: 18 },
    { width: 15 },
    { width: 12 },
    { width: 16 },
    { width: 18 },
    { width: 26 },
  ];

  const accTitle = wsAcc.addRow(['💳 帳戶資產總覽（即時公式計算餘額）']);
  wsAcc.mergeCells('A1:G1');
  accTitle.height = 28;
  accTitle.getCell(1).fill = STYLES.titleFill;
  accTitle.getCell(1).font = STYLES.titleFont;

  const accHeader = wsAcc.addRow(['帳戶編號', '帳戶名稱', '帳戶類型', '圖示', '初始餘額', '當前計算餘額', '備註']);
  styleHeaderRow(accHeader, STYLES.headerFillLilac);

  const txAccRef = `收支明細!$H$2:$H$${txEndRow}`;
  const txToAccRef = `收支明細!$I$2:$I$${txEndRow}`;

  state.accounts.forEach((acc, idx) => {
    const rIdx = idx + 3;
    const r = wsAcc.addRow([
      acc.id,
      acc.name,
      acc.type,
      acc.icon,
      acc.initialBalance,
      {
        formula: `E${rIdx}+SUMIFS(${txAmtRef},${txAccRef},B${rIdx},${txTypeRef},"收入")-SUMIFS(${txAmtRef},${txAccRef},B${rIdx},${txTypeRef},"支出")-SUMIFS(${txAmtRef},${txAccRef},B${rIdx},${txTypeRef},"轉帳")+SUMIFS(${txAmtRef},${txToAccRef},B${rIdx},${txTypeRef},"轉帳")`,
      },
      acc.note || '',
    ]);
    styleDataRow(r, idx % 2 === 1);
    r.getCell(4).alignment = { vertical: 'middle', horizontal: 'center' };
    [5, 6].forEach((c) => {
      r.getCell(c).numFmt = '#,##0';
      r.getCell(c).alignment = { vertical: 'middle', horizontal: 'right' };
    });
  });

  wsAcc.addRow([]);
  const budTitle = wsAcc.addRow([`🎯 ${selectedMonth} 每月預算設定與執行狀況`]);
  wsAcc.mergeCells(`A${wsAcc.rowCount}:E${wsAcc.rowCount}`);
  budTitle.height = 28;
  budTitle.getCell(1).fill = STYLES.titleFill;
  budTitle.getCell(1).font = STYLES.titleFont;

  const budHeader = wsAcc.addRow(['預算項目', '每月預算上限', '本月實際支出', '剩餘額度', '狀態']);
  styleHeaderRow(budHeader, STYLES.headerFillPink);

  const totalBudRowIdx = wsAcc.rowCount + 1;
  const totalBudRow = wsAcc.addRow([
    '本月總預算',
    state.budgets.monthlyTotal || 0,
    { formula: `SUMIFS(${txAmtRef},${txMonthRef},"${selectedMonth}",${txTypeRef},"支出")` },
    { formula: `B${totalBudRowIdx}-C${totalBudRowIdx}` },
    { formula: `IF(B${totalBudRowIdx}=0,"未設定",IF(C${totalBudRowIdx}>B${totalBudRowIdx},"已超支","預算內"))` },
  ]);
  styleDataRow(totalBudRow, false);
  [2, 3, 4].forEach((c) => (totalBudRow.getCell(c).numFmt = '#,##0'));

  Object.entries(state.budgets.byCategory).forEach(([catId, limit], idx) => {
    if (!limit) return;
    const cat = store.getCategory(catId);
    const rIdx = wsAcc.rowCount + 1;
    const r = wsAcc.addRow([
      cat.name,
      limit,
      {
        formula: `SUMIFS(${txAmtRef},${txMonthRef},"${selectedMonth}",${txTypeRef},"支出",${txCatRef},A${rIdx})`,
      },
      { formula: `B${rIdx}-C${rIdx}` },
      { formula: `IF(C${rIdx}>B${rIdx},"已超支","正常")` },
    ]);
    styleDataRow(r, idx % 2 === 1);
    [2, 3, 4].forEach((c) => (r.getCell(c).numFmt = '#,##0'));
  });

  // =========================================================================
  // 4. 定期與模板
  // =========================================================================
  const wsRec = wb.addWorksheet('定期與模板');
  wsRec.columns = [
    { width: 18 },
    { width: 20 },
    { width: 10 },
    { width: 14 },
    { width: 13 },
    { width: 15 },
    { width: 12 },
    { width: 10 },
    { width: 14 },
    { width: 12 },
    { width: 24 },
  ];

  const tplTitle = wsRec.addRow(['✨ 常用快速記帳模板']);
  wsRec.mergeCells('A1:H1');
  tplTitle.height = 26;
  tplTitle.getCell(1).fill = STYLES.titleFill;
  tplTitle.getCell(1).font = STYLES.titleFont;

  const tplHeader = wsRec.addRow(['模板編號', '模板名稱', '類型', '分類', '預設金額', '帳戶', '標籤', '備註']);
  styleHeaderRow(tplHeader, STYLES.headerFillPink);

  state.templates.forEach((tpl, idx) => {
    const r = wsRec.addRow([
      tpl.id,
      tpl.name,
      TYPE_TO_ZH[tpl.type] || '支出',
      store.getCategory(tpl.categoryId).name,
      tpl.amount,
      store.getAccount(tpl.accountId).name,
      (tpl.tags || []).join(', '),
      tpl.note || '',
    ]);
    styleDataRow(r, idx % 2 === 1);
    r.getCell(5).numFmt = '#,##0';
  });

  wsRec.addRow([]);
  const recTitle = wsRec.addRow(['🔁 定期週期收支規則']);
  wsRec.mergeCells(`A${wsRec.rowCount}:K${wsRec.rowCount}`);
  recTitle.height = 26;
  recTitle.getCell(1).fill = STYLES.titleFill;
  recTitle.getCell(1).font = STYLES.titleFont;

  const recHeader = wsRec.addRow([
    '規則編號', '項目名稱', '類型', '分類', '金額', '帳戶', '頻率', '扣款日', '下次到期日', '狀態', '備註',
  ]);
  styleHeaderRow(recHeader, STYLES.headerFillLilac);

  state.recurring.forEach((rule, idx) => {
    const r = wsRec.addRow([
      rule.id,
      rule.name,
      TYPE_TO_ZH[rule.type] || '支出',
      store.getCategory(rule.categoryId).name,
      rule.amount,
      store.getAccount(rule.accountId).name,
      FREQ_TO_ZH[rule.frequency] || '每月',
      rule.dayOfMonth,
      rule.nextDate,
      rule.active ? '啟用' : '暫停',
      rule.note || '',
    ]);
    styleDataRow(r, idx % 2 === 1);
    r.getCell(5).numFmt = '#,##0';
  });

  // =========================================================================
  // 5. _系統設定 (確保完整無損匯入還原)
  // =========================================================================
  const wsMeta = wb.addWorksheet('_系統設定', { state: 'hidden' });
  wsMeta.addRow(['key', 'json']);
  wsMeta.addRow(['categories', JSON.stringify(state.categories)]);
  wsMeta.addRow(['accounts', JSON.stringify(state.accounts)]);
  wsMeta.addRow(['budgets', JSON.stringify(state.budgets)]);
  wsMeta.addRow(['templates', JSON.stringify(state.templates)]);
  wsMeta.addRow(['recurring', JSON.stringify(state.recurring)]);

  const buffer = await wb.xlsx.writeBuffer();
  const filename = `雲朵帳本_${selectedMonth}_${todayStr()}.xlsx`;
  triggerDownload(buffer, filename);
  return filename;
}

export async function downloadBlankTemplate() {
  if (!window.ExcelJS) throw new Error('ExcelJS 尚未載入');
  const wb = new window.ExcelJS.Workbook();
  const ws = wb.addWorksheet('收支明細', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = [
    { header: '日期', width: 14 },
    { header: '類型', width: 10 },
    { header: '分類', width: 16 },
    { header: '項目名稱', width: 24 },
    { header: '金額', width: 14 },
    { header: '帳戶', width: 16 },
    { header: '轉入帳戶', width: 16 },
    { header: '標籤', width: 18 },
    { header: '備註', width: 26 },
  ];
  styleHeaderRow(ws.getRow(1), STYLES.headerFillPink);
  const sample = ws.addRow([todayStr(), '支出', '餐飲美食', '範例：草莓奶油鬆餅', 240, '現金錢包', '', '甜點, 下午茶', '可直接修改或新增列後匯入']);
  styleDataRow(sample, false);
  sample.getCell(5).numFmt = '#,##0';
  const buf = await wb.xlsx.writeBuffer();
  triggerDownload(buf, `雲朵帳本_匯入空白範本.xlsx`);
}

function cellText(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object') {
    if (val.result !== undefined) return String(val.result);
    if (val.text !== undefined) return String(val.text);
    if (Array.isArray(val.richText)) return val.richText.map((r) => r.text).join('');
  }
  return String(val).trim();
}

function cellDateStr(val) {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const s = cellText(val).replace(/\//g, '-');
  if (/^\d{4}-\d{1,2}-\d{1,2}/.test(s)) {
    const [y, m, d] = s.slice(0, 10).split('-');
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  return todayStr();
}

function cellNumber(val) {
  if (typeof val === 'object' && val !== null && val.result !== undefined) {
    return Number(val.result) || 0;
  }
  const n = Number(String(val ?? 0).replace(/[,NT$\s]/gi, ''));
  return Number.isFinite(n) ? Math.round(n) : 0;
}

export async function parseExcelFile(file, currentStore) {
  if (!window.ExcelJS) throw new Error('ExcelJS 尚未載入');
  const buf = await file.arrayBuffer();
  const wb = new window.ExcelJS.Workbook();
  await wb.xlsx.load(buf);

  const meta = {};
  const wsMeta = wb.getWorksheet('_系統設定');
  if (wsMeta) {
    wsMeta.eachRow((row, idx) => {
      if (idx === 1) return;
      const k = cellText(row.getCell(1).value);
      const v = cellText(row.getCell(2).value);
      if (k && v) {
        try {
          meta[k] = JSON.parse(v);
        } catch {
          // ignore malformed meta
        }
      }
    });
  }

  const categories = Array.isArray(meta.categories) && meta.categories.length
    ? meta.categories
    : structuredClone(currentStore.state.categories);

  const accounts = Array.isArray(meta.accounts) && meta.accounts.length
    ? meta.accounts
    : structuredClone(currentStore.state.accounts);

  const ensureCategory = (name, type) => {
    const clean = name || (type === 'income' ? '其他收入' : '其他支出');
    let found = categories.find((c) => c.name === clean && c.type === type) || categories.find((c) => c.name === clean);
    if (!found) {
      found = {
        id: uid('cat'),
        name: clean,
        type: type === 'income' ? 'income' : 'expense',
        icon: type === 'income' ? '🌈' : '🌸',
        color: '#EFA8E4',
      };
      categories.push(found);
    }
    return found.id;
  };

  const ensureAccount = (name) => {
    if (!name) return accounts[0]?.id || '';
    let found = accounts.find((a) => a.name === name);
    if (!found) {
      found = {
        id: uid('acc'),
        name,
        type: '其他',
        icon: '👛',
        initialBalance: 0,
        note: '從 Excel 匯入建立',
      };
      accounts.push(found);
    }
    return found.id;
  };

  // 解析「收支明細」或第一個工作表
  const wsTx = wb.getWorksheet('收支明細') || wb.worksheets[0];
  const transactions = [];

  if (wsTx) {
    const headerRow = wsTx.getRow(1);
    const colMap = {};
    headerRow.eachCell((cell, colNumber) => {
      const h = cellText(cell.value).toLowerCase();
      if (h.includes('編號') || h === 'id') colMap.id = colNumber;
      else if (h.includes('日期') || h === 'date') colMap.date = colNumber;
      else if (h.includes('類型') || h === 'type') colMap.type = colNumber;
      else if (h.includes('分類') || h === 'category') colMap.category = colNumber;
      else if (h.includes('項目') || h.includes('名稱') || h === 'title') colMap.title = colNumber;
      else if (h.includes('金額') || h === 'amount') colMap.amount = colNumber;
      else if (h === '轉入帳戶' || h === 'toaccount') colMap.toAccount = colNumber;
      else if (h.includes('帳戶') || h === 'account') colMap.account = colNumber;
      else if (h.includes('標籤') || h === 'tags') colMap.tags = colNumber;
      else if (h.includes('備註') || h === 'note') colMap.note = colNumber;
    });

    wsTx.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const firstCell = cellText(row.getCell(1).value);
      if (firstCell === '合計' || firstCell === '總計') return;

      const rawAmount = colMap.amount ? row.getCell(colMap.amount).value : 0;
      const amount = Math.abs(cellNumber(rawAmount));
      const title = colMap.title ? cellText(row.getCell(colMap.title).value) : '';
      const rawDate = colMap.date ? row.getCell(colMap.date).value : '';

      if (!amount && !title && !rawDate) return;

      const typeStr = colMap.type ? cellText(row.getCell(colMap.type).value) : '支出';
      const type = ZH_TO_TYPE[typeStr.toLowerCase()] || ZH_TO_TYPE[typeStr] || 'expense';
      const catName = colMap.category ? cellText(row.getCell(colMap.category).value) : '';
      const accName = colMap.account ? cellText(row.getCell(colMap.account).value) : '';
      const toAccName = colMap.toAccount ? cellText(row.getCell(colMap.toAccount).value) : '';

      transactions.push({
        id: (colMap.id && cellText(row.getCell(colMap.id).value)) || uid('tx'),
        date: cellDateStr(rawDate),
        type,
        categoryId: type === 'transfer' ? '' : ensureCategory(catName, type),
        title: title || catName || '匯入明細',
        amount,
        accountId: ensureAccount(accName),
        toAccountId: type === 'transfer' && toAccName ? ensureAccount(toAccName) : '',
        tags: colMap.tags ? parseTagsInput(cellText(row.getCell(colMap.tags).value)) : [],
        note: colMap.note ? cellText(row.getCell(colMap.note).value) : '',
      });
    });
  }

  // 若無 _系統設定，嘗試解析「定期與模板」工作表中的規則與模板（友善相容手動編輯）
  let templates = Array.isArray(meta.templates) ? meta.templates : currentStore.state.templates;
  let recurring = Array.isArray(meta.recurring) ? meta.recurring : currentStore.state.recurring;
  const budgets = meta.budgets || currentStore.state.budgets;

  if (!meta.recurring && wb.getWorksheet('定期與模板')) {
    const wsRec = wb.getWorksheet('定期與模板');
    const parsedRec = [];
    let inRecTable = false;
    wsRec.eachRow((row) => {
      const c1 = cellText(row.getCell(1).value);
      if (c1 === '規則編號') {
        inRecTable = true;
        return;
      }
      if (!inRecTable || !c1) return;
      const type = ZH_TO_TYPE[cellText(row.getCell(3).value)] || 'expense';
      parsedRec.push({
        id: c1,
        name: cellText(row.getCell(2).value),
        type,
        categoryId: ensureCategory(cellText(row.getCell(4).value), type),
        amount: cellNumber(row.getCell(5).value),
        accountId: ensureAccount(cellText(row.getCell(6).value)),
        frequency: ZH_TO_FREQ[cellText(row.getCell(7).value)] || 'monthly',
        dayOfMonth: cellNumber(row.getCell(8).value) || 1,
        nextDate: cellDateStr(row.getCell(9).value),
        active: cellText(row.getCell(10).value) !== '暫停',
        note: cellText(row.getCell(11).value),
      });
    });
    if (parsedRec.length) recurring = parsedRec;
  }

  return {
    categories,
    accounts,
    budgets,
    templates,
    recurring,
    transactions,
  };
}
