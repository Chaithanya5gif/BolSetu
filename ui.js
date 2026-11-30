// ui.js - Modern light green theme, onboarding, voice feedback, 6 screens, canvas chart

export class UI {
  constructor(ledger, store, inputHandler) {
    this.ledger = ledger;
    this.store = store;
    this.inputHandler = inputHandler;
    this.activeScreen = 'home';
    this.lastCardTimeout = null;
  }

  init() {
    this._checkOnboarding();
    this._setupScreenNav();
    this._setupOfflineBanner();
    this.render();
  }

  // Animates a ₹ value counting up/down to its new amount instead of
  // snapping instantly — makes each new transaction feel registered rather
  // than just appearing.
  _animateRupee(el, newValue) {
    if (!el) return;
    const prevValue = parseInt((el.textContent || '').replace(/[^\d-]/g, ''), 10) || 0;
    if (prevValue === newValue) { el.textContent = `₹${newValue}`; return; }
    if (typeof window === 'undefined' || !window.requestAnimationFrame) {
      el.textContent = `₹${newValue}`;
      return;
    }
    const start = performance.now();
    const duration = 450;
    const from = prevValue;
    const to = newValue;
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(from + (to - from) * eased);
      el.textContent = `₹${current}`;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  _checkOnboarding() {
    const saved = localStorage.getItem('bolsetu_shop_profile');
    const modal = document.getElementById('onboardingModal');
    if (!saved && modal) {
      modal.style.display = 'flex';
    } else if (saved) {
      try {
        const profile = JSON.parse(saved);
        this.updateProfileDisplay(profile);
      } catch (e) {}
    }
  }

  updateProfileDisplay(profile) {
    const nameEl = document.getElementById('shopTitleText');
    const ownerEl = document.getElementById('shopOwnerSubtitle');
    if (nameEl && profile.shopName) nameEl.textContent = profile.shopName;
    if (ownerEl && profile.ownerName) ownerEl.textContent = `Namaste, ${profile.ownerName}! 🙏`;
  }

  _setupScreenNav() {
    document.querySelectorAll('[data-screen]').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-screen');
        this.switchScreen(target);
      });
    });
  }

  _setupOfflineBanner() {
    const banner = document.getElementById('offlineBanner');
    if (!banner) return;

    const check = () => {
      if (!navigator.onLine) {
        banner.style.display = 'block';
        banner.textContent = '⚡ Offline Mode Active • Local voice engine working';
      } else {
        banner.style.display = 'none';
      }
    };

    window.addEventListener('online', check);
    window.addEventListener('offline', check);
    check();
  }

  switchScreen(screenName) {
    this.activeScreen = screenName;

    // Update bottom nav active state
    document.querySelectorAll('.nav-btn').forEach(b => {
      if (b.getAttribute('data-screen') === screenName) {
        b.classList.add('active');
      } else {
        b.classList.remove('active');
      }
    });

    // Update screen views
    document.querySelectorAll('.screen-view').forEach(s => {
      if (s.id === `screen-${screenName}`) {
        s.classList.add('active');
      } else {
        s.classList.remove('active');
      }
    });

    this.renderActiveScreen();
  }

  render() {
    this.renderActiveScreen();
  }

  renderActiveScreen() {
    switch (this.activeScreen) {
      case 'home':
        this.renderHome();
        break;
      case 'today':
        this.renderToday();
        break;
      case 'udhaar':
        this.renderUdhaar();
        break;
      case 'stock':
        this.renderStock();
        break;
      case 'reports':
        this.renderReports();
        break;
      case 'checklater':
        this.renderCheckLater();
        break;
    }
  }

  renderHome() {
    // Quick Stat Badges
    const today = this.ledger.getTodayProfit();
    const customers = this.ledger.getAllCustomers();
    // Only sum what customers owe the shop — see renderUdhaar.
    let totalCredit = 0;
    for (const c of customers) {
      if (c.balance > 0) totalCredit += c.balance;
    }

    const homeSalesEl = document.getElementById('homeMetricSales');
    const homeCreditEl = document.getElementById('homeMetricCredit');
    const homeProfitEl = document.getElementById('homeMetricProfit');

    this._animateRupee(homeSalesEl, today.revenue);
    this._animateRupee(homeCreditEl, totalCredit);
    this._animateRupee(homeProfitEl, today.profit);

    // Recent Entries
    const recentEl = document.getElementById('homeRecentList');
    if (!recentEl) return;

    const list = this.ledger.getRecentTransactions(5);
    if (list.length === 0) {
      recentEl.innerHTML = `
        <div class="empty-state-card">
          <div style="font-size:2rem; margin-bottom:4px;">🎙️</div>
          <div style="font-weight:600; color:#065f46;">No transactions yet</div>
          <div style="font-size:0.8rem; color:#64748b;">Tap the microphone or say "2 doodh 1 kilo cheeni"</div>
        </div>
      `;
      return;
    }

    recentEl.innerHTML = list.map((tx, i) => this._renderTxRow(tx, i)).join('');
  }

  renderToday() {
    const today = this.ledger.getTodayProfit();
    const revEl = document.getElementById('todayTotalSales');
    const profEl = document.getElementById('todayTotalProfit');
    const txCountEl = document.getElementById('todayTxCount');
    const listEl = document.getElementById('todayTxList');

    this._animateRupee(revEl, today.revenue);
    this._animateRupee(profEl, today.profit);

    const todayTxs = this.ledger.transactions.filter(t => {
      const d = new Date(t.timestamp);
      const now = new Date();
      return d.toDateString() === now.toDateString();
    }).reverse();

    if (txCountEl) txCountEl.textContent = `${todayTxs.length} entries`;

    if (listEl) {
      if (todayTxs.length === 0) {
        listEl.innerHTML = '<div class="empty-state-card">No transactions recorded today yet.</div>';
      } else {
        listEl.innerHTML = todayTxs.map((tx, i) => this._renderTxRow(tx, i)).join('');
      }
    }
  }

  renderUdhaar() {
    const listEl = document.getElementById('udhaarList');
    const totalCreditEl = document.getElementById('totalUdhaarAmount');
    if (!listEl) return;

    const customers = this.ledger.getAllCustomers();
    // Only sum what customers owe the shop — netting in advance balances
    // (overpayments) would understate real outstanding receivables.
    let totalDebt = 0;
    for (const c of customers) {
      if (c.balance > 0) totalDebt += c.balance;
    }

    this._animateRupee(totalCreditEl, totalDebt);

    if (customers.length === 0) {
      listEl.innerHTML = '<div class="empty-state-card">No active khata debt! Everyone is settled up.</div>';
      return;
    }

    listEl.innerHTML = customers.map((c, i) => {
      let statusLabel, colorClass;
      if (c.balance > 0) {
        statusLabel = 'Pending Udhaar';
        colorClass = 'text-amber';
      } else if (c.balance < 0) {
        statusLabel = 'Advance Paid (shop owes)';
        colorClass = 'text-blue';
      } else {
        statusLabel = 'Account Settled';
        colorClass = 'text-green';
      }

      return `
      <div class="card-item customer-card" style="animation-delay:${i * 40}ms;">
        <div class="avatar-circle">${c.name.charAt(0).toUpperCase()}</div>
        <div style="flex:1; margin-left:12px;">
          <div class="card-title">${c.name}</div>
          <div class="card-sub">${statusLabel}</div>
        </div>
        <div style="text-align:right;">
          <div class="balance-tag ${colorClass}">
            ₹${Math.abs(c.balance)}
          </div>
          ${c.balance > 0 ? `
            <button class="whatsapp-btn" onclick="sendWhatsAppReminder('${c.name}', ${c.balance})">
              💬 Remind
            </button>
          ` : ''}
        </div>
      </div>
    `;
    }).join('');
  }

  renderStock() {
    const listEl = document.getElementById('stockTableBody');
    if (!listEl) return;

    const stocks = this.ledger.getAllStock().filter(s => s.key !== 'groceries');
    listEl.innerHTML = stocks.map((s, i) => {
      const pct = Math.max(0, Math.min(100, Math.round((s.stock / 50) * 100)));
      const isLow = s.stock <= 5;
      return `
        <div class="card-item stock-card" style="animation-delay:${i * 40}ms;">
          <div style="flex:1;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span class="card-title">${s.name}</span>
              <span class="stock-qty-badge ${isLow ? 'low-stock' : ''}">${s.stock} ${s.unit}</span>
            </div>
            <div class="card-sub" style="margin: 4px 0;">
              Sell: ₹${s.sellPrice}/${s.unit} • Cost: ₹${s.costPrice} • Sold: ${s.unitsSold}
            </div>
            <div class="progress-bar-bg">
              <div class="progress-bar-fill ${isLow ? 'fill-red' : 'fill-green'}" style="width: ${pct}%;"></div>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  renderReports() {
    const canvas = document.getElementById('sevenDayCanvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();

    canvas.width = rect.width * dpr;
    canvas.height = 240 * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = 240;

    const days = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const label = d.toLocaleDateString([], { weekday: 'short', day: 'numeric' });
      days.push({
        dateStr: d.toDateString(),
        label,
        revenue: 0,
        profit: 0
      });
    }

    for (const tx of this.ledger.transactions) {
      const txDateStr = new Date(tx.timestamp).toDateString();
      const match = days.find(d => d.dateStr === txDateStr);
      if (match) {
        if (tx.type === 'sale' || tx.type === 'credit' || tx.type === 'reversal') {
          match.revenue += (tx.amount || 0);
          match.profit += (tx.profit || 0);
        }
      }
    }

    ctx.clearRect(0, 0, width, height);

    const maxVal = Math.max(...days.map(d => d.revenue), 200);
    const padX = 40;
    const padY = 30;
    const chartW = width - padX * 2;
    const chartH = height - padY * 2;
    const barW = Math.min(34, chartW / 7 - 10);

    // Subtle horizontal gridlines
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.font = '10px -apple-system, sans-serif';
    ctx.fillStyle = '#94a3b8';

    for (let g = 0; g <= 4; g++) {
      const y = padY + (chartH / 4) * g;
      const val = Math.round(maxVal - (maxVal / 4) * g);
      ctx.beginPath();
      ctx.moveTo(padX, y);
      ctx.lineTo(width - padX, y);
      ctx.stroke();
      ctx.fillText(`₹${val}`, 5, y + 3);
    }

    // Emerald gradient bars
    days.forEach((d, i) => {
      const step = chartW / 7;
      const x = padX + i * step + (step - barW) / 2;
      const barH = (Math.max(0, d.revenue) / maxVal) * chartH;
      const y = padY + chartH - barH;

      const grad = ctx.createLinearGradient(0, y, 0, y + barH);
      grad.addColorStop(0, '#22c55e'); // Green 500
      grad.addColorStop(1, '#16a34a'); // Green 600

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x, y, barW, barH, [6, 6, 0, 0]);
      ctx.fill();

      if (d.revenue > 0) {
        ctx.fillStyle = '#065f46';
        ctx.font = 'bold 10px -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`₹${d.revenue}`, x + barW / 2, y - 6);
      }

      ctx.fillStyle = '#64748b';
      ctx.font = '11px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(d.label, x + barW / 2, height - 10);
    });

    const loss = this.ledger.findMoneyLoss();
    const lossEl = document.getElementById('reportLowestMargin');
    if (lossEl) {
      lossEl.textContent = loss.lowestMarginProduct || 'None';
    }
  }

  renderCheckLater() {
    const listEl = document.getElementById('checkLaterList');
    const badge = document.getElementById('checkLaterBadge');
    if (!listEl) return;

    const list = this.ledger.checkLater;
    if (badge) {
      badge.textContent = list.length;
      badge.style.display = list.length > 0 ? 'inline-block' : 'none';
    }

    if (list.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state-card">
          <div style="font-size:2rem; margin-bottom:4px;">✨</div>
          <div style="font-weight:600; color:#065f46;">All entries clear!</div>
          <div style="font-size:0.8rem; color:#64748b;">No conflicting stock or unclear entries.</div>
        </div>
      `;
      return;
    }

    listEl.innerHTML = list.map((item, i) => `
      <div class="card-item flagged-card" style="animation-delay:${i * 40}ms;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div class="card-title text-amber">⚠️ ${item.transaction.type.toUpperCase()}: ₹${item.transaction.amount}</div>
          <div class="card-sub">${new Date(item.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
        </div>
        <div class="card-sub" style="margin-top: 4px;">
          Customer: <strong>${item.transaction.customer || 'N/A'}</strong>
        </div>
        <div class="flag-reasons">
          ${item.reasons.map(r => `<span class="flag-tag">${r}</span>`).join('')}
        </div>
      </div>
    `).join('');
  }

  showFeedbackCard(cardTitle, tx) {
    const card = document.getElementById('feedbackCard');
    const titleEl = document.getElementById('feedbackCardTitle');
    const undoBtn = document.getElementById('feedbackCardUndo');

    if (!card || !titleEl) return;

    clearTimeout(this.lastCardTimeout);
    titleEl.textContent = cardTitle;
    card.style.display = 'flex';

    // Only reversible transactions (sale/credit/payment/reversal) get an Undo
    // button — a question answer has no `tx` and nothing to undo, so showing
    // an active Undo there would reverse an unrelated earlier transaction.
    if (undoBtn) {
      if (tx) {
        undoBtn.style.display = '';
        undoBtn.onclick = () => {
          window.triggerUndo();
        };
      } else {
        undoBtn.style.display = 'none';
        undoBtn.onclick = null;
      }
    }

    this.lastCardTimeout = setTimeout(() => {
      card.style.display = 'none';
    }, 6000);
  }

  _renderTxRow(tx, i = 0) {
    const isCredit = tx.type === 'credit';
    const isPayment = tx.type === 'payment';
    const isReversal = tx.type === 'reversal';

    let typeTag = 'SALE';
    let typeClass = 'tag-sale';
    if (isCredit) { typeTag = 'UDHAAR'; typeClass = 'tag-credit'; }
    if (isPayment) { typeTag = 'PAYMENT'; typeClass = 'tag-payment'; }
    if (isReversal) { typeTag = 'REVERSED'; typeClass = 'tag-reversal'; }

    const itemsStr = tx.items?.length
      ? tx.items.map(i => `${i.qty} ${i.product}`).join(', ')
      : '';
    const custStr = tx.customer ? ` • ${tx.customer}` : '';

    return `
      <div class="card-item tx-item ${typeClass}" style="animation-delay:${i * 40}ms;">
        <div>
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="type-pill ${typeClass}">${typeTag}</span>
            <span class="card-title">₹${Math.abs(tx.amount || 0)}</span>
          </div>
          <div class="card-sub" style="margin-top:2px;">
            ${itemsStr}${custStr}
          </div>
        </div>
        <div class="card-sub" style="font-size:0.75rem; text-align:right;">
          ${new Date(tx.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>
    `;
  }
}

// Global WhatsApp reminder helper
window.sendWhatsAppReminder = (name, amount) => {
  const msg = encodeURIComponent(`Namaste ${name} ji, aapka BolSetu Vyapar par ₹${amount} ka hisaab baaki hai. Kripya samay par chuka dein. Dhanyawaad!`);
  window.open(`https://api.whatsapp.com/send?text=${msg}`, '_blank');
};
