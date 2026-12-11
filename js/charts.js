/**
 * 馬卡龍粉紫色系 Chart.js 視覺化報表模組
 */
import { formatCurrency, shiftMonth } from './store.js';

const chartRegistry = new Map();

function destroyExisting(canvas) {
  if (!canvas) return;
  const existing = chartRegistry.get(canvas.id);
  if (existing) {
    existing.destroy();
    chartRegistry.delete(canvas.id);
  }
}

function getThemeColors() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  return {
    isDark,
    text: isDark ? '#EAE0F5' : '#4B345E',
    muted: isDark ? '#A590BE' : '#8B749E',
    grid: isDark ? 'rgba(205, 173, 246, 0.12)' : 'rgba(182, 149, 232, 0.16)',
    tooltipBg: isDark ? 'rgba(31, 22, 48, 0.95)' : 'rgba(255, 255, 255, 0.96)',
    tooltipBorder: isDark ? 'rgba(220, 185, 255, 0.35)' : '#E8CFF3',
    incomeLine: isDark ? '#66D9A8' : '#43B586',
    incomeFill: isDark ? 'rgba(102, 217, 168, 0.16)' : 'rgba(93, 206, 159, 0.18)',
    expenseLine: isDark ? '#FF87B2' : '#EC73A0',
    expenseFill: isDark ? 'rgba(255, 135, 178, 0.18)' : 'rgba(244, 143, 185, 0.2)',
    barFill: isDark ? 'rgba(195, 166, 243, 0.72)' : 'rgba(182, 149, 232, 0.78)',
    barHover: isDark ? '#F79AC2' : '#F48FB9',
  };
}

function baseTooltip(theme) {
  return {
    backgroundColor: theme.tooltipBg,
    titleColor: theme.text,
    bodyColor: theme.text,
    borderColor: theme.tooltipBorder,
    borderWidth: 1,
    padding: 10,
    cornerRadius: 12,
    displayColors: true,
  };
}

export function renderExpenseDoughnut(canvas, monthSummary, store) {
  if (!canvas || !window.Chart) return;
  destroyExisting(canvas);

  const entries = Object.entries(monthSummary.expenseByCat)
    .filter(([, val]) => val > 0)
    .sort((a, b) => b[1] - a[1]);

  if (!entries.length) {
    return false;
  }

  const theme = getThemeColors();
  const labels = entries.map(([catId]) => {
    const c = store.getCategory(catId);
    return `${c.icon} ${c.name}`;
  });
  const data = entries.map(([, val]) => val);
  const colors = entries.map(([catId]) => store.getCategory(catId).color);

  const chart = new window.Chart(canvas, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [
        {
          data,
          backgroundColor: colors,
          borderColor: theme.isDark ? '#241A38' : '#FFFFFF',
          borderWidth: 3,
          hoverOffset: 8,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '64%',
      plugins: {
        legend: {
          position: 'right',
          labels: {
            color: theme.text,
            usePointStyle: true,
            pointStyle: 'circle',
            padding: 12,
            font: { size: 12, weight: '600' },
          },
        },
        tooltip: {
          ...baseTooltip(theme),
          callbacks: {
            label(ctx) {
              const total = ctx.dataset.data.reduce((s, v) => s + v, 0);
              const pct = total > 0 ? ((ctx.parsed / total) * 100).toFixed(1) : '0.0';
              return ` ${ctx.label}: ${formatCurrency(ctx.parsed)} (${pct}%)`;
            },
          },
        },
      },
    },
  });

  chartRegistry.set(canvas.id, chart);
  return true;
}

export function renderMonthlyTrendChart(canvas, selectedMonth, store) {
  if (!canvas || !window.Chart) return;
  destroyExisting(canvas);

  const theme = getThemeColors();
  const months = [];
  for (let i = -5; i <= 0; i += 1) {
    months.push(shiftMonth(selectedMonth, i));
  }

  const labels = months.map((m) => `${Number(m.slice(5, 7))}月`);
  const incomes = [];
  const expenses = [];

  months.forEach((m) => {
    const s = store.getMonthSummary(m);
    incomes.push(s.income);
    expenses.push(s.expense);
  });

  const chart = new window.Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: '收入',
          data: incomes,
          borderColor: theme.incomeLine,
          backgroundColor: theme.incomeFill,
          fill: true,
          tension: 0.38,
          borderWidth: 3,
          pointRadius: 4,
          pointHoverRadius: 6,
          pointBackgroundColor: theme.incomeLine,
        },
        {
          label: '支出',
          data: expenses,
          borderColor: theme.expenseLine,
          backgroundColor: theme.expenseFill,
          fill: true,
          tension: 0.38,
          borderWidth: 3,
          pointRadius: 4,
          pointHoverRadius: 6,
          pointBackgroundColor: theme.expenseLine,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          labels: {
            color: theme.text,
            usePointStyle: true,
            pointStyle: 'circle',
            font: { size: 12, weight: '600' },
          },
        },
        tooltip: {
          ...baseTooltip(theme),
          callbacks: {
            label(ctx) {
              return ` ${ctx.dataset.label}: ${formatCurrency(ctx.parsed.y)}`;
            },
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: theme.muted, font: { size: 12, weight: '600' } },
        },
        y: {
          beginAtZero: true,
          grid: { color: theme.grid },
          ticks: {
            color: theme.muted,
            callback: (v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v),
          },
        },
      },
    },
  });

  chartRegistry.set(canvas.id, chart);
}

export function renderDailyBarChart(canvas, selectedMonth, store) {
  if (!canvas || !window.Chart) return;
  destroyExisting(canvas);

  const theme = getThemeColors();
  const [y, m] = selectedMonth.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const daily = new Array(daysInMonth).fill(0);

  store.state.transactions.forEach((tx) => {
    if (tx.type === 'expense' && tx.date.startsWith(selectedMonth)) {
      const day = Number(tx.date.slice(8, 10));
      if (day >= 1 && day <= daysInMonth) {
        daily[day - 1] += tx.amount;
      }
    }
  });

  const labels = Array.from({ length: daysInMonth }, (_, i) => `${i + 1}日`);

  const chart = new window.Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: '當日支出',
          data: daily,
          backgroundColor: theme.barFill,
          hoverBackgroundColor: theme.barHover,
          borderRadius: 6,
          borderSkipped: false,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          ...baseTooltip(theme),
          callbacks: {
            label: (ctx) => ` 支出: ${formatCurrency(ctx.parsed.y)}`,
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: theme.muted, maxRotation: 0, autoSkip: true, maxTicksLimit: 10 },
        },
        y: {
          beginAtZero: true,
          grid: { color: theme.grid },
          ticks: {
            color: theme.muted,
            callback: (v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v),
          },
        },
      },
    },
  });

  chartRegistry.set(canvas.id, chart);
}

export function renderAccountBarChart(canvas, store) {
  if (!canvas || !window.Chart) return;
  destroyExisting(canvas);

  const theme = getThemeColors();
  const balances = store.getAccountBalances();
  const labels = store.state.accounts.map((a) => `${a.icon} ${a.name}`);
  const data = store.state.accounts.map((a) => balances[a.id] || 0);
  const colors = data.map((v, idx) =>
    v < 0 ? '#F59E9E' : ['#F49AC1', '#B695E8', '#8FC9F9', '#88DDBB', '#F7C58E'][idx % 5]
  );

  const chart = new window.Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: '帳戶餘額',
          data,
          backgroundColor: colors,
          borderRadius: 10,
        },
      ],
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          ...baseTooltip(theme),
          callbacks: {
            label: (ctx) => ` 餘額: ${formatCurrency(ctx.parsed.x)}`,
          },
        },
      },
      scales: {
        x: {
          grid: { color: theme.grid },
          ticks: {
            color: theme.muted,
            callback: (v) => (Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : v),
          },
        },
        y: {
          grid: { display: false },
          ticks: { color: theme.text, font: { weight: '600' } },
        },
      },
    },
  });

  chartRegistry.set(canvas.id, chart);
}
