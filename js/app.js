// ── Main App Controller ──────────────────────────────────────────────────────
const App = (() => {

  // ── State ────────────────────────────────────────────────────────────────
  let lang = 'lo';
  let currentTab = 'dashboard';
  let cart = [];
  let historyPeriod = 'week';
  let statsPeriod = 'month';
  // Wallet sheet state
  let walletBank    = '';   // selected bank id
  let walletAmtBuf  = '';   // top-up amount raw digits
  // Terms & Conditions savings calculator state
  let tcMonthly = 50000;
  let tcYears   = 5;
  // Buy screen state
  let buyDigits    = 2;
  let buyType      = 'single'; // 'single' | 'set'
  let numpadBuf    = '';
  let defaultAmt   = 20000;
  let amtBuf       = '20000'; // raw digit string for amount field
  let amtFresh     = false;   // first numpad digit clears old amount
  let activeField  = 'number'; // 'number' | 'amount'
  let showPlan     = false;
  let buyDrawDate  = '';

  // ── i18n ─────────────────────────────────────────────────────────────────
  function t(key, ...args) {
    const val = (I18N[lang] || I18N.lo)[key] ?? I18N.lo[key] ?? key;
    return typeof val === 'function' ? val(...args) : val;
  }

  function animalName(a) {
    return a[lang] || a.lo;
  }

  function getAnimalForNum(num) {
    return Lottery.ANIMALS.find(a => a.nums.includes(num)) || null;
  }

  function prizeName(d) {
    return t('prize_' + d);
  }

  function setLang(l) {
    lang = l;
    Store.settings.set({ ...Store.settings.get(), lang: l });
    document.documentElement.lang = l === 'en' ? 'en' : l === 'th' ? 'th' : 'lo';
    applyStaticTranslations();
    renderTab(currentTab);
  }

  function applyStaticTranslations() {
    // Update nav labels
    document.querySelectorAll('[data-t]').forEach(el => {
      el.textContent = t(el.dataset.t);
    });
    // Update header subtitle
    const sub = document.getElementById('header-sub');
    if (sub) sub.textContent = t('app_sub');
    // Update lang button active state
    ['lo','th','en'].forEach(l => {
      const btn = document.getElementById('lang-' + l);
      if (btn) btn.classList.toggle('active', l === lang);
    });
  }

  // ── Helpers ───────────────────────────────────────────────────────────────
  function $(id) { return document.getElementById(id); }

  function toast(msg, type = '') {
    const el = $('toast');
    el.textContent = msg;
    el.className = 'toast ' + type;
    setTimeout(() => el.classList.add('show'), 10);
    setTimeout(() => el.classList.remove('show'), 2800);
  }

  function fmtDate(d) {
    const dt = new Date(d + 'T00:00:00');
    const locale = lang === 'en' ? 'en-GB' : 'th-TH';
    return dt.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function fmtLAK(n) {
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M';
    if (n >= 1_000) return (n / 1_000).toFixed(0) + 'K';
    return n.toLocaleString();
  }

  function fmtLAKFull(n) { return n.toLocaleString() + ' LAK'; }

  // ── Tab Navigation ────────────────────────────────────────────────────────
  function switchTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    const panel = $(tab + '-tab');
    if (panel) panel.classList.add('active');
    const btn = $('nav-' + tab);
    if (btn) btn.classList.add('active');
    renderTab(tab);
  }

  function renderTab(tab) {
    if (tab === 'dashboard') renderDashboard();
    else if (tab === 'buy') renderBuy();
    else if (tab === 'results') renderResults();
    else if (tab === 'history') renderHistory();
    else if (tab === 'stats') renderStats();
  }

  // ── Dashboard ─────────────────────────────────────────────────────────────
  function renderDashboard() {
    const { from, to } = Lottery.dateRange('day');
    const todayTickets = Store.tickets.byDate(from, to);
    const st = Lottery.getStats(todayTickets);
    const latest = Store.results.latest();
    const netCls = st.net >= 0 ? 'net-positive' : 'net-negative';

    let bannerHtml = '';
    if (latest) {
      bannerHtml = `<div class="result-banner">
        <div class="rb-label">${t('latest_result')} · ${fmtDate(latest.date)}</div>
        <div class="rb-number">${latest.winNum}</div>
        <div class="rb-date">${t('draw_time')} ${latest.drawTime || '16:30'}</div>
      </div>`;
    } else {
      bannerHtml = `<div class="result-banner">
        <div class="rb-label">${t('result_label')}</div>
        <div class="rb-none">${t('no_result')}</div>
      </div>`;
    }

    const statsHtml = `<div class="stat-row">
      <div class="stat-tile tile-blue">
        <div class="tile-label">${t('today_buy')}</div>
        <div class="tile-val">${fmtLAK(st.totalBet)}</div>
        <div class="tile-sub">${st.count} ${t('tickets_unit')}</div>
      </div>
      <div class="stat-tile tile-green">
        <div class="tile-label">${t('today_prize')}</div>
        <div class="tile-val">${fmtLAK(st.totalWon)}</div>
        <div class="tile-sub">${st.wonCount} ${t('times_unit')}</div>
      </div>
    </div>
    <div class="stat-row">
      <div class="stat-tile ${st.net >= 0 ? 'tile-green' : 'tile-red'}">
        <div class="tile-label">${t('net_label')}</div>
        <div class="tile-val ${netCls}">${st.net >= 0 ? '+' : ''}${fmtLAK(st.net)}</div>
        <div class="tile-sub">LAK</div>
      </div>
      <div class="stat-tile tile-gold">
        <div class="tile-label">${t('win_rate')}</div>
        <div class="tile-val">${st.winRate}%</div>
        <div class="tile-sub">${st.pendingCount} ${t('pending_unit')}</div>
      </div>
    </div>`;

    const recent = Store.tickets.all().slice(0, 5);
    let recentHtml = recent.length === 0
      ? `<div class="empty-state"><div class="es-icon">🎫</div><div class="es-text">${t('no_tickets')}</div><div class="es-sub">${t('buy_first')}</div></div>`
      : recent.map(t_ => ticketItemHtml(t_)).join('');

    const walletBal = Store.wallet.balance();
    const walletHtml = `<div class="wallet-card">
      <div class="wallet-card-left">
        <div class="wallet-icon">👛</div>
        <div>
          <div class="wallet-label">${lang==='en'?'My Wallet':lang==='th'?'กระเป๋าเงิน':'ກະເປົ໋າເງິນ'}</div>
          <div class="wallet-bal">${walletBal.toLocaleString()} <span class="wallet-unit">K</span></div>
        </div>
      </div>
      <button class="wallet-topup-btn" onclick="App.openWallet()">
        + ${lang==='en'?'Top Up':lang==='th'?'เติมเงิน':'ຕື່ມເງິນ'}
      </button>
    </div>`;

    $('dashboard-tab').innerHTML = `${walletHtml}${bannerHtml}${statsHtml}
      <div class="section-title">${t('recent_tickets')}</div>
      ${recentHtml}
      <button class="btn-secondary" onclick="App.go('history')">${t('view_all')}</button>`;
  }

  function ticketItemHtml(tk, showDelete = false) {
    const statusLabel = { won: t('status_won'), lost: t('status_lost'), pending: t('status_pending') }[tk.status] || tk.status;
    const prize = tk.status === 'won'
      ? `<div style="font-size:11px;color:var(--success);font-weight:700;">+${fmtLAKFull(tk.prizeAmount)}</div>` : '';
    const animalTag = tk.animalName
      ? `<span class="animal-tag">${tk.animalEmoji || ''}${tk.animalName}</span>` : '';
    const billTag = tk.billId
      ? `<span class="chip" style="margin-left:4px;">${t('bill_label')}</span>` : '';
    const delBtn = showDelete
      ? `<button class="ticket-del-btn" onclick="App.deleteTicket('${tk.id}')" title="Delete">🗑</button>` : '';
    return `<div class="ticket-item">
      <div class="ticket-badge">${tk.digits}D</div>
      <div class="ticket-info">
        <div class="ticket-num">${tk.numbers}${animalTag}</div>
        <div class="ticket-meta">${fmtDate(tk.drawDate)} · ${prizeName(tk.digits)}${billTag}</div>
      </div>
      <div class="ticket-right">
        <div class="ticket-amount">${fmtLAKFull(tk.betAmount)}</div>
        ${prize}
        <span class="ticket-status status-${tk.status}">${statusLabel}</span>
      </div>
      ${delBtn}
    </div>`;
  }

  function deleteTicket(id) {
    Store.tickets.remove(id);
    const lbl = lang === 'en' ? 'Ticket deleted' : lang === 'th' ? 'ลบใบหวยแล้ว' : 'ລຶບໃບຫວຍແລ້ວ';
    toast(lbl);
    renderHistory();
  }

  function deleteResult(id) {
    Store.results.remove(id);
    const lbl = lang === 'en' ? 'Result deleted · tickets reset to pending' : lang === 'th' ? 'ลบผลแล้ว · ใบหวยกลับเป็นรอผล' : 'ລຶບຜົນແລ້ວ · ໃບຫວຍກັບເປັນລໍຖ້າ';
    toast(lbl, 'success');
    renderResults();
    if (currentTab === 'dashboard') renderDashboard();
  }

  // ── Buy ───────────────────────────────────────────────────────────────────
  function renderBuy() {
    if (!buyDrawDate) buyDrawDate = Lottery.today();
    const total = cart.reduce((s, c) => s + c.betAmount * (c.nums?.length || 1), 0);
    // placeholder shows expected format, e.g. "00,00,…" for 2-digit
    const ph = buyDigits <= 4
      ? '0'.repeat(buyDigits) + ', ' + '0'.repeat(buyDigits) + ', …'
      : '0'.repeat(buyDigits);
    const lbl = (lo, th, en) => lang === 'en' ? en : lang === 'th' ? th : lo;

    $('buy-tab').innerHTML = `<div class="buy-screen">

      <!-- Top bar: digit selector + date -->
      <div class="buy-top-bar">
        <div class="buy-digit-tabs">
          ${[1,2,3,4,5,6].map(d =>
            `<button class="bdt ${d === buyDigits ? 'active' : ''}" onclick="App.setBuyDigits(${d})">${d}</button>`
          ).join('')}
          <span class="bdt-label">${t('digit_unit')}</span>
        </div>
        <input class="buy-date-input" type="date" id="buy-draw-date" value="${buyDrawDate}"
          onchange="App.onDrawDateChange(this.value)">
      </div>

      <!-- Ticket list -->
      <div class="buy-list-area">
        <div class="buy-list-hdr">
          <span class="bcol-no">#</span>
          <span class="bcol-num">${lbl('ເລກ','เลข','Number')}</span>
          <span class="bcol-amt">${lbl('ມູນຄ່າ','มูลค่า','Amount')}</span>
          <button class="bcol-del-all" onclick="App.clearCart()">🗑</button>
        </div>
        <div id="buy-rows"></div>
        <div class="buy-total-row">
          <span>${lbl('ລວມຈຳນວນເງິນ','รวมจำนวนเงิน','Total')}</span>
          <span id="buy-total" class="buy-total-val">${total.toLocaleString()} K</span>
        </div>
      </div>

      <!-- Input panel (no numpad — native keyboard) -->
      <div class="buy-input-panel">

        <!-- Type pills -->
        <div class="buy-type-row">
          <button class="type-pill ${buyType==='single'?'active':''}" onclick="App.setBuyType('single')">
            🎫 <span class="type-pill-lbl">${lbl('ຕໍ່ລາ','ต่อลา','Single')}</span>
          </button>
          <button class="type-pill ${buyType==='set'?'active':''}" onclick="App.setBuyType('set')">
            🐘 <span class="type-pill-lbl">${lbl('ຊຸດ','ชุด','Set')}</span>
          </button>
          <button class="type-pill ${showPlan?'active':''}" onclick="App.togglePlan()">
            📋 <span class="type-pill-lbl">${lbl('ແຜນ','แผน','Plan')}</span>
          </button>
        </div>

        <!-- Number input row -->
        <div class="buy-num-row">
          <button class="ocr-cam-btn" id="ocr-cam-btn"
            title="${lbl('ອ່ານຈາກຮູບ','อ่านจากรูป','Scan from image')}"
            onmousedown="event.preventDefault()" onclick="App.triggerOcrUpload()">📷</button>
          <input class="num-display ${numpadBuf ? 'filled' : ''}" id="num-display"
            type="text" inputmode="numeric"
            value="${numpadBuf}"
            placeholder="${ph}"
            oninput="App.onNumInput(this)"
            onkeydown="if(event.key==='Enter'){event.preventDefault();App.addTicketFromNumpad();}"
            autocomplete="off">
        </div>

        <!-- Amount row: quick shortcuts + custom input -->
        <div class="buy-amt-row">
          <span class="bqa-label">${lbl('K','K','K')}:</span>
          ${[20000, 50000, 100000, 200000].map(a =>
            `<button class="bqa ${defaultAmt === a ? 'active' : ''}" data-amt="${a}"
              onclick="App.setQuickAmt(${a})">${a / 1000}K</button>`
          ).join('')}
          <input class="buy-amt-input" id="buy-amt-input"
            type="tel" inputmode="numeric"
            value="${amtBuf || defaultAmt}"
            placeholder="${lbl('ອື່ນໆ','อื่นๆ','other')}"
            oninput="App.onAmtDirectInput(this)">
        </div>

        <!-- Add button -->
        <button class="buy-add-btn-full" onclick="App.addTicketFromNumpad()">
          🛒 ${lbl('ເພີ່ມໃສ່ລາຍການ','เพิ่มรายการ','Add to list')}
        </button>

        <!-- Animal plan panel (toggle) -->
        ${showPlan ? `<div class="plan-panel">
          <input class="animal-search" id="plan-search" type="text"
            placeholder="${t('animal_search')}" oninput="App.filterPlan(this.value)">
          <div class="plan-grid" id="plan-grid">${planGridHtml(Lottery.ANIMALS)}</div>
        </div>` : ''}

        <!-- Wallet hint + Confirm button -->
        <div class="buy-wallet-hint">
          <span>👛 ${Store.wallet.balance().toLocaleString()} K</span>
          <button class="buy-wallet-topup" onclick="App.openWallet()">+ ${lbl('ຕື່ມ','เติมเงิน','Top Up')}</button>
        </div>
        <button class="confirm-pay-btn" onclick="App.buyAll()">
          ${lbl('ຊຳລະເງິນ','ชำระเงิน','Confirm Payment')}
          ${total > 0 ? ' · ' + total.toLocaleString() + ' K' : ''}
        </button>
      </div>
    </div>`;

    renderBuyRows();
  }

  function setQuickAmt(amount) {
    defaultAmt = amount;
    amtBuf = String(amount);
    const inp = $('buy-amt-input');
    if (inp) inp.value = amount;
    document.querySelectorAll('.bqa').forEach(b =>
      b.classList.toggle('active', parseInt(b.dataset.amt) === amount)
    );
  }

  function renderBuyRows() {
    const rows = $('buy-rows');
    if (!rows) return;

    if (cart.length === 0) {
      rows.innerHTML = `<div class="buy-empty-row">${lang==='en'?'No tickets yet — enter a number and tap Add':lang==='th'?'ยังไม่มีหวย — ใส่เลขแล้วกด เพิ่ม':'ຍັງບໍ່ມີ — ໃສ່ເລກ ແລ້ວກົດ ເພີ່ມ'}</div>`;
    } else {
      rows.innerHTML = cart.map((c, i) => {
        const nums = c.nums || [c.numbers]; // backwards-compat
        const count = nums.length;
        const chips = nums.map(n => {
          const a = c.digits === 2 ? getAnimalForNum(n) : null;
          return `<span class="row-num-chip">${a ? `<span class="chip-emoji">${a.emoji}</span>` : ''}<strong>${n}</strong></span>`;
        }).join('');
        const countTag = count > 1 ? `<span class="chip-count">×${count}</span>` : '';
        return `<div class="buy-row">
          <span class="bcol-no">${i + 1}</span>
          <span class="bcol-num">
            <div class="row-num-chips">${chips}</div>
          </span>
          <span class="bcol-amt">
            <button class="amt-step" onclick="App.adjustCartAmount(${i},-1000)">−</button>
            <span class="amt-val">${c.betAmount.toLocaleString()}${countTag}</span>
            <button class="amt-step" onclick="App.adjustCartAmount(${i},1000)">+</button>
          </span>
          <button class="bcol-del" onclick="App.removeBuyRow(${i})">❌</button>
        </div>`;
      }).join('');
    }

    const total = cart.reduce((s, c) => s + c.betAmount * (c.nums?.length || 1), 0);
    const totalEl = $('buy-total');
    if (totalEl) totalEl.textContent = total.toLocaleString() + ' K';
    const confirmBtn = document.querySelector('.confirm-pay-btn');
    if (confirmBtn) {
      const label = lang==='en'?'Confirm Payment':lang==='th'?'ชำระเงิน':'ຊຳລະເງິນ';
      confirmBtn.textContent = label + (total > 0 ? ' · ' + total.toLocaleString() + ' K' : '');
    }
  }

  // ── Numpad ────────────────────────────────────────────────────────────────
  function currentSegment() {
    return numpadBuf.split(',').pop();
  }

  function setActiveField(field) {
    activeField = field;
    if (field === 'amount') amtFresh = true; // first numpad digit clears old value
    const numInp = $('num-display');
    const amtInp = $('buy-amt-input');
    if (numInp) numInp.classList.toggle('field-active', field === 'number');
    if (amtInp) amtInp.classList.toggle('field-active', field === 'amount');
  }

  function onAmtDirectInput(el) {
    const v = el.value.replace(/\D/g, '');
    amtBuf = v || '0';
    defaultAmt = parseInt(amtBuf) || 0;
    amtFresh = false;
  }

  function numpadPress(key) {
    if (activeField === 'amount') {
      if (key === ',') return;
      if (amtFresh) { amtBuf = key; amtFresh = false; }
      else {
        if (amtBuf.length >= 8) return;
        amtBuf = amtBuf === '0' ? key : amtBuf + key;
      }
      defaultAmt = parseInt(amtBuf) || 0;
      const inp = $('buy-amt-input');
      if (inp) inp.value = parseInt(amtBuf).toLocaleString();
      return;
    }
    // number field
    const inp = $('num-display');
    if (key === ',') {
      const seg = currentSegment();
      if (seg.length === 0 || numpadBuf.endsWith(',')) return;
      numpadBuf += ',';
    } else {
      if (currentSegment().length >= buyDigits) return;
      numpadBuf += key;
    }
    if (inp) { inp.value = numpadBuf; syncNumDisplay(inp); }
  }

  function numpadDelete() {
    if (activeField === 'amount') {
      if (amtFresh) { amtBuf = '0'; amtFresh = false; }
      else amtBuf = amtBuf.slice(0, -1) || '0';
      defaultAmt = parseInt(amtBuf) || 0;
      const inp = $('buy-amt-input');
      if (inp) inp.value = parseInt(amtBuf).toLocaleString();
      return;
    }
    const inp = $('num-display');
    numpadBuf = numpadBuf.slice(0, -1);
    if (inp) { inp.value = numpadBuf; syncNumDisplay(inp); }
  }

  function syncNumDisplay(inp) {
    const seg = currentSegment();
    inp.classList.toggle('filled', numpadBuf.length > 0);
    inp.classList.toggle('complete', seg.length === buyDigits && !numpadBuf.endsWith(','));
  }

  function onNumInput(el) {
    // allow digits and commas; cap each segment at buyDigits
    const raw = el.value.replace(/[^\d,]/g, '');
    const capped = raw.split(',').map(s => s.slice(0, buyDigits)).join(',');
    el.value = capped;
    numpadBuf = capped;
    syncNumDisplay(el);
  }

  function setBuyDigits(d) {
    buyDigits = d; numpadBuf = ''; activeField = 'number';
    renderBuy();
  }

  function setBuyType(tp) {
    buyType = tp;
    renderBuy();
  }

  function onDrawDateChange(val) {
    buyDrawDate = val;
  }

  function addTicketFromNumpad() {
    const inp = $('num-display');
    const raw = (inp?.value || numpadBuf).trim().replace(/,+$/, '');

    const parsed = raw.split(',')
      .map(s => s.trim())
      .filter(s => s.length === buyDigits && /^\d+$/.test(s));

    if (parsed.length === 0) return toast(t('err_enter_num', buyDigits), 'error');

    const amount = defaultAmt || 1000;
    if (amount < 1000) return toast(t('err_min_amount'), 'error');
    const drawDate = buyDrawDate || Lottery.today();

    // Flat set of all numbers already in cart (for duplicate check)
    const existingKey = n => n + '_' + buyDigits;
    const existing = new Set(cart.flatMap(c => (c.nums || [c.numbers]).map(existingKey)));

    let finalNums = [];

    if (buyType === 'set' && buyDigits === 2) {
      // Expand each entered number to the full animal set
      parsed.forEach(num => {
        const animal = getAnimalForNum(num);
        const toAdd = animal ? animal.nums : [num];
        toAdd.forEach(n => { if (!existing.has(existingKey(n))) finalNums.push(n); });
      });
    } else {
      finalNums = parsed.filter(n => !existing.has(existingKey(n)));
    }

    // Deduplicate within the new batch
    finalNums = [...new Set(finalNums)];
    const skipped = parsed.length - (buyType === 'set' ? parsed.length : finalNums.length);

    if (finalNums.length === 0) return toast(t('err_duplicate'), 'error');

    // One cart item holds all numbers as an array
    cart.push({ digits: buyDigits, nums: finalNums, betAmount: amount, drawDate });

    numpadBuf = '';
    renderBuy();

    if (finalNums.length === 1) toast(t('msg_added', finalNums[0]));
    else toast(`✅ ${lang==='en'?'Added':lang==='th'?'เพิ่มแล้ว':'ເພີ່ມ'} ${finalNums.length} ${lang==='en'?'numbers':lang==='th'?'เลข':'ເລກ'}${skipped>0?' ('+skipped+' dup)':''}`);
  }

  function adjustCartAmount(idx, delta) {
    if (!cart[idx]) return;
    cart[idx].betAmount = Math.max(1000, cart[idx].betAmount + delta);
    renderBuyRows();
  }

  function removeBuyRow(idx) {
    cart.splice(idx, 1);
    renderBuyRows();
    // also update total/confirm
    const total = cart.reduce((s, c) => s + c.betAmount, 0);
    const totalEl = $('buy-total');
    if (totalEl) totalEl.textContent = total.toLocaleString() + ' K';
  }

  function clearCart() {
    cart = [];
    if (currentTab === 'buy') renderBuyRows();
  }

  // ── Animal plan panel ─────────────────────────────────────────────────────
  function togglePlan() {
    showPlan = !showPlan;
    renderBuy();
  }

  function planGridHtml(animals) {
    return animals.map(a =>
      `<div class="plan-row" onclick="App.planPick('${a.id}')">
        <span class="plan-emoji">${a.emoji}</span>
        <span class="plan-name">${animalName(a)}</span>
        <span class="plan-nums">${a.nums.join(' · ')}</span>
      </div>`
    ).join('');
  }

  function filterPlan(q) {
    const query = q.trim().toLowerCase();
    const filtered = query === '' ? Lottery.ANIMALS
      : Lottery.ANIMALS.filter(a =>
          animalName(a).toLowerCase().includes(query) ||
          a.lo.includes(query) || a.th.includes(query) || a.en.toLowerCase().includes(query) ||
          a.nums.some(n => n.includes(query))
        );
    const grid = $('plan-grid');
    if (grid) grid.innerHTML = planGridHtml(filtered);
  }

  function planPick(animalId) {
    const animal = Lottery.ANIMALS.find(a => a.id === animalId);
    if (!animal) return;
    // Fill first num into numpad buffer
    numpadBuf = animal.nums[0].slice(0, buyDigits);
    buyType = 'set';
    showPlan = false;
    renderBuy();
  }

  // ── OCR (OCR.space API — no library needed) ───────────────────────────────
  function triggerOcrUpload() {
    const fi = $('ocr-file-input');
    if (fi) fi.click();
  }

  async function handleOcrFile(file) {
    if (!file) return;
    const fi = $('ocr-file-input');
    if (fi) fi.value = '';

    const btn = $('ocr-cam-btn');
    if (btn) { btn.textContent = '⏳'; btn.disabled = true; }
    toast(lang === 'en' ? 'Scanning…' : lang === 'th' ? 'กำลังอ่าน…' : 'ກຳລັງອ່ານ…', '');

    try {
      // Resize to max 1200px and encode as JPEG to stay under API 1MB limit
      const dataUrl = await new Promise((resolve, reject) => {
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
          URL.revokeObjectURL(url);
          const MAX = 1200;
          let w = img.width, h = img.height;
          if (w > MAX || h > MAX) {
            if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
            else       { w = Math.round(w * MAX / h); h = MAX; }
          }
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL('image/jpeg', 0.88));
        };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image load failed')); };
        img.src = url;
      });

      // POST to OCR.space free API — works from file:// (no WASM / worker needed)
      const form = new FormData();
      form.append('base64image', dataUrl);
      form.append('language',          'eng');
      form.append('isOverlayRequired', 'false');
      form.append('detectOrientation', 'true');
      form.append('OCREngine',         '2');   // engine 2 is better for numbers
      form.append('apikey',            'helloworld');

      const res = await fetch('https://api.ocr.space/parse/image', { method: 'POST', body: form });
      if (!res.ok) throw new Error('HTTP ' + res.status);

      const data = await res.json();
      if (data.IsErroredOnProcessing) throw new Error(data.ErrorMessage?.[0] || 'API error');

      const text = data.ParsedResults?.[0]?.ParsedText || '';

      // Strategy 1: sequences that are exactly buyDigits long (e.g. "10 20 30")
      const exact = [...text.matchAll(/\d+/g)].map(m => m[0]).filter(n => n.length === buyDigits);
      let nums = [...new Set(exact)];

      // Strategy 2: strip non-digits and chunk (e.g. "102030" → ["10","20","30"])
      if (nums.length === 0) {
        const allDigits = text.replace(/\D/g, '');
        const chunks = [];
        for (let i = 0; i + buyDigits <= allDigits.length; i += buyDigits)
          chunks.push(allDigits.slice(i, i + buyDigits));
        nums = [...new Set(chunks)];
      }

      if (nums.length === 0) {
        toast(lang === 'en' ? 'No numbers found' : lang === 'th' ? 'ไม่พบตัวเลข' : 'ບໍ່ພົບຕົວເລກ', 'error');
        return;
      }

      numpadBuf = nums.join(',');
      const inp = $('num-display');
      if (inp) { inp.value = numpadBuf; syncNumDisplay(inp); }
      setActiveField('number');
      toast(`📷 ${lang === 'en' ? 'Found' : lang === 'th' ? 'พบ' : 'ພົບ'} ${nums.length} ${lang === 'en' ? 'numbers' : lang === 'th' ? 'เลข' : 'ເລກ'}`, 'success');

    } catch (err) {
      console.error('OCR error:', err);
      toast('OCR: ' + (err.message || String(err)).slice(0, 55), 'error');
    } finally {
      if (btn) { btn.textContent = '📷'; btn.disabled = false; }
    }
  }

  // ── Wallet ────────────────────────────────────────────────────────────────
  const BANKS = [
    { id:'bcel',  name:'BCEL',      color:'#004A97', light:'#E3ECFA' },
    { id:'ldb',   name:'LDB',       color:'#1a5c38', light:'#E3F5EC' },
    { id:'jdb',   name:'JDB',       color:'#c0392b', light:'#FAEAEA' },
    { id:'acleda',name:'ACLEDA',    color:'#7B2D8B', light:'#F5EAF8' },
    { id:'cash',  name:'💵 ເງິນສົດ', color:'#27ae60', light:'#E9F9EF' },
    { id:'other', name:'🏦 ອື່ນໆ',   color:'#555',    light:'#F3F4F6' },
  ];

  function openWallet() {
    walletBank = ''; walletAmtBuf = '';
    renderWalletSheet();
  }

  function closeWallet() {
    walletBank = ''; walletAmtBuf = '';
    const ov = $('wallet-overlay');
    if (ov) { ov.classList.remove('open'); ov.innerHTML = ''; }
  }

  function renderWalletSheet() {
    const ov = $('wallet-overlay');
    if (!ov) return;
    ov.classList.add('open');
    const bal = Store.wallet.balance();
    const amt = walletAmtBuf ? parseInt(walletAmtBuf) : 0;
    const lbl = (lo, th, en) => lang==='en'?en:lang==='th'?th:lo;

    ov.innerHTML = `
      <div class="wallet-backdrop" onclick="App.closeWallet()"></div>
      <div class="wallet-sheet">
        <div class="wallet-sheet-handle"></div>
        <div class="wallet-sheet-title">${lbl('ຕື່ມເງິນໃນກະເປົ໋າ','เติมเงินกระเป๋า','Top Up Wallet')}</div>

        <div class="wallet-bal-row">
          <span class="wallet-bal-label">${lbl('ຍອດເງິນປັດຈຸບັນ','ยอดเงินปัจจุบัน','Current Balance')}</span>
          <span class="wallet-bal-num">${bal.toLocaleString()} K</span>
        </div>

        <div class="wallet-sec-label">${lbl('ເລືອກທະນາຄານ / ວິທີໂອນ','เลือกธนาคาร / วิธีโอน','Select Bank / Method')}</div>
        <div class="bank-grid">
          ${BANKS.map(b => `
            <button class="bank-btn ${walletBank===b.id?'selected':''}"
              style="--bc:${b.color};--bl:${b.light}"
              onclick="App.selectBank('${b.id}')">
              ${b.name}
            </button>`).join('')}
        </div>

        <div class="wallet-sec-label">${lbl('ຈຳນວນເງິນ (LAK)','จำนวนเงิน (LAK)','Amount (LAK)')}</div>
        <input class="wallet-amt-inp" id="wallet-amt" type="tel" inputmode="numeric"
          placeholder="100,000"
          value="${amt > 0 ? amt.toLocaleString() : ''}"
          oninput="App.onWalletAmtInput(this)">

        <div class="wallet-quick-row">
          ${[50000,100000,200000,500000].map(a =>
            `<button class="wallet-quick-btn ${walletAmtBuf===String(a)?'active':''}"
              onclick="App.setWalletAmt(${a})">${(a/1000).toLocaleString()}K</button>`
          ).join('')}
        </div>

        <button class="wallet-confirm-btn ${walletBank&&amt>=1000?'':'disabled'}"
          onclick="App.confirmTopup()">
          ✅ ${lbl('ຢືນຢັນການຕື່ມເງິນ','ยืนยันการเติมเงิน','Confirm Top Up')}
          ${amt > 0 ? ' · ' + amt.toLocaleString() + ' K' : ''}
        </button>
      </div>`;
  }

  function selectBank(id) {
    walletBank = id;
    renderWalletSheet();
  }

  function onWalletAmtInput(el) {
    walletAmtBuf = el.value.replace(/\D/g, '');
    // update confirm button text without full re-render
    const btn = document.querySelector('.wallet-confirm-btn');
    if (btn) {
      const amt = parseInt(walletAmtBuf) || 0;
      const lbl = lang==='en'?'Confirm Top Up':lang==='th'?'ยืนยันการเติมเงิน':'ຢືນຢັນການຕື່ມເງິນ';
      btn.textContent = '✅ ' + lbl + (amt > 0 ? ' · ' + amt.toLocaleString() + ' K' : '');
      btn.classList.toggle('disabled', !walletBank || amt < 1000);
    }
  }

  function setWalletAmt(amount) {
    walletAmtBuf = String(amount);
    renderWalletSheet();
  }

  function confirmTopup() {
    const lbl = (lo, th, en) => lang==='en'?en:lang==='th'?th:lo;
    if (!walletBank) return toast(lbl('ກະລຸນາເລືອກທະນາຄານ','กรุณาเลือกธนาคาร','Please select a bank'), 'error');
    const amount = parseInt(walletAmtBuf);
    if (!amount || amount < 1000) return toast(lbl('ຕ່ຳສຸດ 1,000 K','ขั้นต่ำ 1,000 K','Minimum 1,000 K'), 'error');
    const bank = BANKS.find(b => b.id === walletBank);
    Store.wallet.topup(amount, walletBank);
    closeWallet();
    toast(`✅ ${bank?.name} +${amount.toLocaleString()} K`);
    if (currentTab === 'dashboard') renderDashboard();
  }

  function buyAll() {
    if (cart.length === 0) return toast(t('err_cart_empty'), 'error');

    const billId = Lottery.uid();
    let wonCount = 0, totalTickets = 0;
    const totalSpent = cart.reduce((s, c) => s + c.betAmount * (c.nums?.length || 1), 0);

    cart.forEach(item => {
      const drawDate = item.drawDate || Lottery.today();
      const nums = item.nums || [item.numbers]; // backwards-compat
      nums.forEach(num => {
        const animal = item.digits === 2 ? getAnimalForNum(num) : null;
        const ticket = {
          id: Lottery.uid(), billId,
          createdAt: new Date().toISOString(),
          drawDate, digits: item.digits, numbers: num,
          betAmount: item.betAmount,
          animalName: animal ? animalName(animal) : null,
          animalEmoji: animal?.emoji || null,
          status: 'pending', prizeAmount: 0
        };
        const result = Store.results.byDate(drawDate);
        if (result) {
          const prize = Lottery.calcPrize(item.betAmount, item.digits, num, result.winNum);
          ticket.status = prize > 0 ? 'won' : 'lost';
          ticket.prizeAmount = prize;
          if (prize > 0) wonCount++;
        }
        Store.tickets.add(ticket);
        totalTickets++;
      });
    });

    Store.wallet.spend(totalSpent, billId);
    cart = [];
    toast(wonCount > 0 ? t('msg_buy_won', totalTickets, wonCount) : t('msg_buy_ok', totalTickets),
          wonCount > 0 ? 'success' : '');
    renderBuy();
  }

  // ── Results ───────────────────────────────────────────────────────────────
  function renderResults() {
    const all = Store.results.all().slice(0, 30);
    let listHtml = all.length === 0
      ? `<div class="empty-state"><div class="es-icon">🏆</div><div class="es-text">${t('no_results_yet')}</div></div>`
      : all.map(r => `
        <div class="result-item">
          <div>
            <div class="ri-num">${r.winNum}</div>
            <div class="ri-date">${fmtDate(r.date)} ${r.drawTime ? '· ' + r.drawTime : ''}</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="ri-badge">${t('past_badge')}</span>
            <button class="ri-del-btn" onclick="App.deleteResult('${r.id}')" title="Delete">🗑</button>
          </div>
        </div>`).join('');

    $('results-tab').innerHTML = `
      <div class="card">
        <div class="card-title" style="margin-bottom:4px;">${t('save_result')}</div>
        <div class="card-subtitle" style="margin-bottom:14px;font-size:12px;color:var(--text-3);">
          ${t('fb_note')} <strong>@laolotteryliveofficial</strong>
        </div>
        <div class="form-group">
          <label class="form-label">${t('date_label')}</label>
          <input class="form-input amount" id="res-date" type="date" value="${Lottery.today()}">
        </div>
        <div class="form-group">
          <label class="form-label">${t('win_num_label')}</label>
          <input class="form-input" id="res-num" type="tel" inputmode="numeric"
            maxlength="6" placeholder="000000"
            oninput="this.value=this.value.replace(/\\D/g,'').slice(0,6)">
        </div>
        <div class="form-group">
          <label class="form-label">${t('time_optional')}</label>
          <input class="form-input amount" id="res-time" type="time" value="16:30">
        </div>
        <button class="btn-primary" onclick="App.saveResult()">${t('save_check')}</button>
      </div>
      <div class="section-title">${t('past_results')}</div>
      ${listHtml}`;
  }

  function saveResult() {
    const date = $('res-date').value;
    const winNum = ($('res-num').value || '').trim();
    const drawTime = $('res-time').value || '16:30';

    if (!date) return toast(t('err_no_res_date'), 'error');
    if (winNum.length !== 6) return toast(t('err_win_6'), 'error');
    if (Store.results.byDate(date)) return toast(t('err_res_exists'), 'error');

    Store.results.add({ id: Lottery.uid(), date, winNum, drawTime });
    const settled = Lottery.checkAndSettleTickets(winNum, date);
    renderResults();

    const wonTickets = Store.tickets.byDate(date, date).filter(tk => tk.status === 'won');
    if (wonTickets.length > 0) {
      setTimeout(() => showWinScreen(wonTickets, winNum), 220);
    } else {
      toast(t('msg_saved', settled), 'success');
    }
  }

  // ── Win Celebration Screen ────────────────────────────────────────────────
  function confettiHtml() {
    const colors = ['#FFD700','#FF6B6B','#4CAF50','#2196F3','#FF9800','#9C27B0','#E91E63','#00BCD4'];
    return Array.from({ length: 32 }, (_, i) => {
      const c    = colors[i % colors.length];
      const left = (Math.random() * 98).toFixed(1);
      const delay = (Math.random() * 2).toFixed(2);
      const dur  = (1.6 + Math.random() * 1.4).toFixed(2);
      const size = (6 + Math.random() * 9).toFixed(1);
      const br   = Math.random() > 0.45 ? '50%' : '3px';
      return `<span class="confetti-dot" style="left:${left}%;animation-delay:${delay}s;animation-duration:${dur}s;background:${c};width:${size}px;height:${size}px;border-radius:${br}"></span>`;
    }).join('');
  }

  function showWinScreen(wonTickets, winNum) {
    const ov = $('win-overlay');
    if (!ov) return;
    const totalPrize = wonTickets.reduce((s, tk) => s + tk.prizeAmount, 0);
    const lbl = (lo, th, en) => lang === 'en' ? en : lang === 'th' ? th : lo;

    const ticketRows = wonTickets.map(tk => `
      <div class="win-ticket-row">
        <div class="win-tk-info">
          <span class="win-tk-badge">${tk.digits}D</span>
          <span class="win-tk-num">${tk.numbers}</span>
          ${tk.animalEmoji ? `<span style="font-size:18px;margin-left:3px;">${tk.animalEmoji}</span>` : ''}
        </div>
        <div class="win-tk-prize">+${fmtLAK(tk.prizeAmount)}</div>
      </div>`).join('');

    ov.innerHTML = `
      ${confettiHtml()}
      <div class="win-sheet">
        <span class="win-trophy">🏆</span>
        <div class="win-title">${lbl('ຊະນະແລ້ວ!','ชนะแล้ว!','You Won!')}</div>
        <div class="win-subtitle">${lbl('ຂໍສະແດງຄວາມຍິນດີ 🎊','ยินดีด้วย 🎊','Congratulations 🎊')}</div>

        <div class="win-num-wrap">
          <div class="win-num-label">${lbl('ເລກທີ່ອອກ','เลขที่ออก','Winning Number')}</div>
          <div class="win-num">${winNum}</div>
        </div>

        <div class="win-tickets">${ticketRows}</div>

        <div class="win-total-label">${lbl('ລາງວັນທັງໝົດ','รางวัลทั้งหมด','Total Prize')}</div>
        <div class="win-total-amt">${totalPrize.toLocaleString()} <span class="win-total-unit">K</span></div>

        <button class="win-claim-btn" onclick="App.claimToWallet(${totalPrize})">
          👛 ${lbl('ໂອນໃສ່ກະເປົ໋າເງິນ','โอนเข้ากระเป๋าเงิน','Add to Wallet')}
        </button>
        <button class="win-close-btn" onclick="App.closeWinScreen()">
          ${lbl('ປິດ','ปิด','Close')}
        </button>
      </div>`;

    ov.classList.add('open');
  }

  function closeWinScreen() {
    const ov = $('win-overlay');
    if (ov) { ov.classList.remove('open'); ov.innerHTML = ''; }
  }

  function claimToWallet(amount) {
    Store.wallet.topup(amount, 'prize');
    closeWinScreen();
    const msg = lang === 'en' ? `+${amount.toLocaleString()} K added to wallet!`
      : lang === 'th' ? `+${amount.toLocaleString()} K เข้ากระเป๋าแล้ว!`
      : `+${amount.toLocaleString()} K ເຂົ້າກະເປົ໋າແລ້ວ!`;
    toast(`👛 ${msg}`, 'success');
    if (currentTab === 'dashboard') renderDashboard();
  }

  // ── History ───────────────────────────────────────────────────────────────
  function renderHistory() {
    const periods = [
      { key: 'day',   lk: 'period_day' },
      { key: 'week',  lk: 'period_week' },
      { key: 'month', lk: 'period_month' },
      { key: 'year',  lk: 'period_year' },
      { key: 'all',   lk: 'period_all' }
    ];
    const { from, to } = Lottery.dateRange(historyPeriod);
    const tickets = Store.tickets.byDate(from, to);
    const st = Lottery.getStats(tickets);
    const netCls = st.net >= 0 ? 'net-positive' : 'net-negative';

    const periodHtml = `<div class="period-tabs">${periods.map(p =>
      `<button class="period-btn ${p.key === historyPeriod ? 'active' : ''}" onclick="App.setHistoryPeriod('${p.key}')">${t(p.lk)}</button>`
    ).join('')}</div>`;

    const summaryHtml = `<div class="stat-row stat-row-3">
      <div class="stat-tile tile-blue">
        <div class="tile-label">${t('hist_buy')}</div>
        <div class="tile-val">${fmtLAK(st.totalBet)}</div>
        <div class="tile-sub">${st.count} ${t('tickets_unit')}</div>
      </div>
      <div class="stat-tile tile-green">
        <div class="tile-label">${t('hist_won')}</div>
        <div class="tile-val">${fmtLAK(st.totalWon)}</div>
        <div class="tile-sub">${st.wonCount} ${t('times_unit')}</div>
      </div>
      <div class="stat-tile ${st.net >= 0 ? 'tile-green' : 'tile-red'}">
        <div class="tile-label">${t('hist_profit')}</div>
        <div class="tile-val ${netCls}">${st.net >= 0 ? '+' : ''}${fmtLAK(st.net)}</div>
        <div class="tile-sub">LAK</div>
      </div>
    </div>`;

    const listHtml = tickets.length === 0
      ? `<div class="empty-state"><div class="es-icon">📋</div><div class="es-text">${t('no_data')}</div><div class="es-sub">${t('in_period')}</div></div>`
      : tickets.map(tk => ticketItemHtml(tk, true)).join('');

    $('history-tab').innerHTML = `${periodHtml}${summaryHtml}
      <div class="section-title">${t('details', tickets.length)}</div>
      ${listHtml}`;
  }

  function setHistoryPeriod(p) { historyPeriod = p; renderHistory(); }

  // ── Stats ─────────────────────────────────────────────────────────────────
  function renderStats() {
    const periods = [
      { key: 'day', lk: 'period_day' }, { key: 'week', lk: 'period_week' },
      { key: 'month', lk: 'period_month' }, { key: 'year', lk: 'period_year' },
      { key: 'all', lk: 'period_all' }
    ];
    const { from, to } = Lottery.dateRange(statsPeriod);
    const tickets = Store.tickets.byDate(from, to);
    const st = Lottery.getStats(tickets);
    const netCls = st.net >= 0 ? 'net-positive' : 'net-negative';
    const roi = st.totalBet > 0 ? ((st.net / st.totalBet) * 100).toFixed(1) : 0;
    const roiCls = parseFloat(roi) >= 0 ? 'net-positive' : 'net-negative';

    const periodHtml = `<div class="period-tabs">${periods.map(p =>
      `<button class="period-btn ${p.key === statsPeriod ? 'active' : ''}" onclick="App.setStatsPeriod('${p.key}')">${t(p.lk)}</button>`
    ).join('')}</div>`;

    const ringHtml = `<div style="text-align:center;padding:16px 0;">
      <div style="font-size:48px;font-weight:900;color:var(--primary);">${st.winRate}%</div>
      <div style="font-size:14px;color:var(--text-3);margin-top:4px;">${t('win_rate')} · ${st.wonCount}W / ${st.lostCount}L / ${st.pendingCount}P</div>
    </div>`;

    const overviewHtml = `<div class="stat-row">
      <div class="stat-tile tile-blue">
        <div class="tile-label">${t('total_buy')}</div>
        <div class="tile-val">${fmtLAK(st.totalBet)}</div>
        <div class="tile-sub">${st.count} ${t('tickets_unit')}</div>
      </div>
      <div class="stat-tile tile-green">
        <div class="tile-label">${t('total_prize')}</div>
        <div class="tile-val">${fmtLAK(st.totalWon)}</div>
        <div class="tile-sub">LAK</div>
      </div>
    </div>
    <div class="stat-row">
      <div class="stat-tile ${st.net >= 0 ? 'tile-green' : 'tile-red'}">
        <div class="tile-label">${t('net_label')}</div>
        <div class="tile-val ${netCls}">${st.net >= 0 ? '+' : ''}${fmtLAK(st.net)}</div>
        <div class="tile-sub">LAK</div>
      </div>
      <div class="stat-tile tile-gold">
        <div class="tile-label">${t('roi_label')}</div>
        <div class="tile-val ${roiCls}">${roi}%</div>
        <div class="tile-sub">${t('return_label')}</div>
      </div>
    </div>`;

    const byDigit = [1,2,3,4,5,6].map(d => {
      const dt = tickets.filter(tk => tk.digits === d);
      return { d, ...Lottery.getStats(dt) };
    }).filter(x => x.count > 0);

    let digitHtml = '';
    if (byDigit.length > 0) {
      const maxBet = Math.max(...byDigit.map(x => x.totalBet), 1);
      digitHtml = `<div class="card">
        <div class="card-title" style="margin-bottom:14px;">${t('by_type')}</div>
        ${byDigit.map(x => {
          const pct = Math.round((x.totalBet / maxBet) * 100);
          const wonPct = x.count ? Math.round((x.wonCount / x.count) * 100) : 0;
          return `<div class="chart-bar-wrap">
            <div class="chart-bar-label"><span>${prizeName(x.d)} (${x.count} ${t('tickets_unit')})</span><span>${fmtLAKFull(x.totalBet)}</span></div>
            <div class="chart-bar-track"><div class="chart-bar-fill bar-blue" style="width:${pct}%"></div></div>
            <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text-3);margin-top:3px;margin-bottom:10px;">
              <span>${t('win_of', x.wonCount, x.count, wonPct)}</span>
              <span style="color:var(--success);">+${fmtLAKFull(x.totalWon)}</span>
            </div>
          </div>`;
        }).join('')}
      </div>`;
    }

    const animalTickets = tickets.filter(tk => tk.animalName);
    let animalHtml = '';
    if (animalTickets.length > 0) {
      const byAnimal = {};
      animalTickets.forEach(tk => {
        const k = (tk.animalEmoji || '') + (tk.animalName || '');
        if (!byAnimal[k]) byAnimal[k] = { name: tk.animalName, emoji: tk.animalEmoji, tickets: [] };
        byAnimal[k].tickets.push(tk);
      });
      animalHtml = `<div class="card">
        <div class="card-title" style="margin-bottom:14px;">${t('animal_stats')}</div>
        ${Object.values(byAnimal).map(a => {
          const ast = Lottery.getStats(a.tickets);
          return `<div class="flex-between" style="padding:8px 0;border-bottom:1px solid var(--border);">
            <span style="font-size:16px;">${a.emoji} <strong>${a.name}</strong></span>
            <span style="font-size:12px;color:var(--text-3);">${ast.count} ${t('tickets_unit')} · ${ast.wonCount}W · ${fmtLAK(Math.abs(ast.net))} ${ast.net >= 0 ? '📈' : '📉'}</span>
          </div>`;
        }).join('')}
      </div>`;
    }

    $('stats-tab').innerHTML = `${periodHtml}<div class="card">${ringHtml}${overviewHtml}</div>${digitHtml}${animalHtml}${renderMonthlyTrend()}`;
  }

  function renderMonthlyTrend() {
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const ym = d.toISOString().slice(0, 7);
      const from = ym + '-01';
      const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
      const to = last.toISOString().slice(0, 10);
      const ts = Store.tickets.byDate(from, to);
      months.push({ label: ym.slice(5) + '/' + ym.slice(2, 4), ...Lottery.getStats(ts) });
    }
    if (months.every(m => m.count === 0)) return '';
    const maxBet = Math.max(...months.map(m => m.totalBet), 1);
    const maxWon = Math.max(...months.map(m => m.totalWon), 1);
    return `<div class="card">
      <div class="card-title" style="margin-bottom:14px;">${t('trend_6m')}</div>
      ${months.map(m => `
        <div class="chart-bar-wrap">
          <div class="chart-bar-label"><span>${m.label}</span><span>${fmtLAK(m.totalBet)}</span></div>
          <div class="chart-bar-track" style="margin-bottom:3px;"><div class="chart-bar-fill bar-blue" style="width:${Math.round((m.totalBet/maxBet)*100)}%"></div></div>
          <div class="chart-bar-track" style="margin-bottom:10px;"><div class="chart-bar-fill bar-green" style="width:${Math.round((m.totalWon/maxWon)*100)}%"></div></div>
        </div>`).join('')}
      <div style="display:flex;gap:12px;font-size:11px;color:var(--text-3);">
        <span style="color:var(--primary);">${t('legend_buy')}</span>
        <span style="color:var(--success);">${t('legend_won')}</span>
      </div>
    </div>`;
  }

  function setStatsPeriod(p) { statsPeriod = p; renderStats(); }

  // ── Public ────────────────────────────────────────────────────────────────
  function go(tab) { switchTab(tab); }

  function init() {
    // Load saved language
    const saved = Store.settings.get();
    if (saved.lang && I18N[saved.lang]) lang = saved.lang;

    document.documentElement.lang = lang === 'en' ? 'en' : lang === 'th' ? 'th' : 'lo';

    const hd = $('header-date');
    if (hd) {
      const locale = lang === 'en' ? 'en-GB' : 'th-TH';
      hd.textContent = new Date().toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' });
    }

    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    applyStaticTranslations();
    switchTab('dashboard');

    // Show T&C on first launch
    if (!saved.tcAccepted) showTC();
  }

  // ── Terms & Conditions ────────────────────────────────────────────────────
  function renderTC() {
    const ov = $('tc-overlay');
    if (!ov) return;
    const L = (lo, th, en) => lang === 'en' ? en : lang === 'th' ? th : lo;
    const total = tcMonthly * 12 * tcYears;
    const totalFmt = total >= 1_000_000
      ? (total / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M'
      : Math.round(total / 1000) + 'K';

    ov.innerHTML = `<div class="tc-scroll">

      <!-- Header -->
      <div class="tc-header">
        <div class="tc-lang-row">
          ${['lo','th','en'].map(l =>
            `<button class="tc-lang-btn ${lang === l ? 'active' : ''}" onclick="App.setTcLang('${l}')">
              ${l === 'lo' ? 'ລາວ' : l === 'th' ? 'ไทย' : 'EN'}
            </button>`
          ).join('')}
        </div>
        <div class="tc-logo-row">
          <div class="tc-logo-icon">ເລ</div>
          <div>
            <div class="tc-logo-name">LekAom · ເລກອອມ</div>
            <div class="tc-logo-sub">${L('ຂໍ້ກໍານົດການໃຊ້ງານ','ข้อกำหนดการใช้งาน','Terms of Use')}</div>
          </div>
        </div>
      </div>

      <!-- Alert banner -->
      <div class="tc-alert-box">
        <div class="tc-alert-emoji">🎮</div>
        <div>
          <div class="tc-alert-title">${L('ຊິມູເລເຕີ — ບໍ່ໃຊ້ເງິນຈິງ','ซิมูเลเตอร์ — ไม่ใช่เงินจริง','Simulator — No Real Money')}</div>
          <div class="tc-alert-body">${L(
            'ເງິນ ແລະ ລາງວັນທີ່ສະແດງໃນແອັບ ເປັນ ເງິນສົມມຸດ (ຈຳລອງ) ທັງໝົດ — ບໍ່ໃຊ່ເງິນຈິງ',
            'เงินและรางวัลที่แสดงในแอปเป็นเงินสมมุติ (จำลอง) ทั้งหมด — ไม่ใช่เงินจริง',
            'All money and prizes shown in this app are simulated amounts — not real currency.'
          )}</div>
        </div>
      </div>

      <!-- Section 1: What is LekAom -->
      <div class="tc-section">
        <div class="tc-sec-hdr">📱 ${L('LekAom ແມ່ນຫຍັງ?','LekAom คืออะไร?','What is LekAom?')}</div>
        <p class="tc-p">${L(
          'LekAom ແມ່ນແອັບຈຳລອງ (Simulator) ສຳລັບການຕິດຕາມການໃຊ້ຈ່າຍຫວຍ ຊ່ວຍໃຫ້ທ່ານເຫັນພາບລວມ ແລະ ສ້າງຈິດສຳນຶກໃນການເງິນ ແລະ ການອອມ',
          'LekAom เป็นแอปจำลอง (Simulator) สำหรับติดตามการใช้จ่ายหวย ช่วยให้คุณเห็นภาพรวมและสร้างจิตสำนึกทางการเงินและการออม',
          'LekAom is a lottery-spending simulator that helps you visualize how much you spend on lottery tickets and builds financial awareness.'
        )}</p>
      </div>

      <!-- Section 2: What this is NOT -->
      <div class="tc-section">
        <div class="tc-sec-hdr">⚠️ ${L('ສຳຄັນ — ສິ່ງທີ່ແອັບນີ້ ບໍ່ແມ່ນ','สำคัญ — สิ่งที่แอปนี้ไม่ใช่','Important — What this app is NOT')}</div>
        <ul class="tc-list">
          <li>${L('ບໍ່ໃຊ່ການພະນັນ ຫຼື ການຊື້ຫວຍຈິງ','ไม่ใช่การพนันหรือซื้อหวยจริง','NOT real gambling or real lottery purchasing')}</li>
          <li>${L('ເງິນ "ກະເປົ໋າ" ໃນແອັບ ບໍ່ໃຊ່ເງິນຈິງ ແລະ ບໍ່ສາມາດຖອນໄດ້','เงิน "กระเป๋า" ในแอปไม่ใช่เงินจริงและไม่สามารถถอนได้','The in-app "wallet" is NOT real money and cannot be withdrawn')}</li>
          <li>${L('ລາງວັນທີ່ "ຊະນະ" ໃນແອັບ ເປັນເງິນສົມມຸດ ບໍ່ໄດ້ຮັບເງິນຈິງ','รางวัลที่ "ชนะ" ในแอปเป็นเงินสมมุติ ไม่ได้รับเงินจริง','Prize amounts when you "win" are simulated — no real winnings')}</li>
          <li>${L('ແອັບນີ້ ບໍ່ໄດ້ຊຸກຍູ້ ຫຼື ໂຄສະນາ ການຊື້ຫວຍ','แอปนี้ไม่ได้ส่งเสริมหรือโฆษณาการซื้อหวย','This app does NOT promote or encourage lottery gambling')}</li>
        </ul>
      </div>

      <!-- Section 3: Purpose -->
      <div class="tc-section">
        <div class="tc-sec-hdr">🎯 ${L('ຈຸດປະສົງ','จุดประสงค์','Purpose')}</div>
        <ul class="tc-list">
          <li>${L('ຊ່ວຍໃຫ້ທ່ານຮູ້ວ່າ ໃຊ້ຈ່າຍຫວຍໄປຫຼາຍເທົ່າໃດ ໃນແຕ່ລະ ເດືອນ ແລະ ປີ','ช่วยให้คุณรู้ว่าใช้จ่ายหวยไปเท่าไหร่ต่อเดือนและปี','Track how much you spend on lottery each month and year')}</li>
          <li>${L('ສ້າງຈິດສຳນຶກດ້ານການເງິນ ແລະ ການອອມ','สร้างจิตสำนึกด้านการเงินและการออม','Build financial awareness and healthy saving habits')}</li>
          <li>${L('ສະແດງໃຫ້ເຫັນ: ຖ້າອອມແທນຊື້ຫວຍ ຈະໄດ້ເທົ່າໃດ?','แสดงให้เห็นว่า ถ้าออมแทนซื้อหวยจะได้เท่าไหร่?','Show what you could save if you stopped buying lottery tickets')}</li>
        </ul>
      </div>

      <!-- Interactive Savings Calculator -->
      <div class="tc-calc-box">
        <div class="tc-calc-title">💰 ${L('ຄຳນວນ: ຖ້າອອມແທນຊື້ຫວຍ...','คำนวณ: ถ้าออมแทนซื้อหวย...','Calculator: What if you saved instead?')}</div>

        <div class="tc-calc-label">${L('ໃຊ້ຈ່າຍຫວຍ / ເດືອນ','ใช้จ่ายหวย / เดือน','Monthly lottery spend')}</div>
        <div class="tc-calc-row">
          ${[20000, 50000, 100000, 200000].map(a =>
            `<button class="tc-calc-btn tc-monthly-btn ${tcMonthly === a ? 'active' : ''}"
              data-val="${a}" onclick="App.setTcCalc(${a}, null)">${a/1000}K</button>`
          ).join('')}
        </div>

        <div class="tc-calc-label">${L('ໄລຍະ','ระยะเวลา','Duration')}</div>
        <div class="tc-calc-row">
          ${[1, 3, 5, 10].map(y =>
            `<button class="tc-calc-btn tc-years-btn ${tcYears === y ? 'active' : ''}"
              data-val="${y}" onclick="App.setTcCalc(null, ${y})">${y} ${L('ປີ','ปี','yr')}</button>`
          ).join('')}
        </div>

        <div class="tc-calc-result">
          <div class="tc-result-label">${L('ສາມາດອອມໄດ້','สามารถออมได้','You could save')}</div>
          <div class="tc-result-num" id="tc-result-num">${totalFmt}</div>
          <div class="tc-result-sub" id="tc-result-sub">${total.toLocaleString()} LAK</div>
          <div class="tc-result-tip">${tcMonthly/1000}K × 12 ${L('ເດືອນ','เดือน','mo')} × ${tcYears} ${L('ປີ','ปี','yr')}</div>
        </div>
      </div>

      <!-- Accept button -->
      <button class="tc-accept-btn" onclick="App.acceptTC()">
        ✅ ${L('ຂ້ອຍເຂົ້າໃຈ ແລະ ຍອມຮັບ','ฉันเข้าใจและยอมรับ','I Understand & Accept')}
      </button>
      <div class="tc-footer">LekAom · ເລກອອມ</div>
    </div>`;

    ov.classList.add('open');
  }

  function showTC() { renderTC(); }

  function acceptTC() {
    const saved = Store.settings.get();
    Store.settings.set({ ...saved, tcAccepted: true });
    const ov = $('tc-overlay');
    if (ov) ov.classList.remove('open');
  }

  function setTcLang(l) {
    lang = l;
    Store.settings.set({ ...Store.settings.get(), lang: l });
    document.documentElement.lang = l === 'en' ? 'en' : l === 'th' ? 'th' : 'lo';
    applyStaticTranslations();
    renderTC();
  }

  function setTcCalc(monthly, years) {
    if (monthly !== null) tcMonthly = monthly;
    if (years !== null)   tcYears   = years;
    const total = tcMonthly * 12 * tcYears;
    const totalFmt = total >= 1_000_000
      ? (total / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M'
      : Math.round(total / 1000) + 'K';
    document.querySelectorAll('.tc-monthly-btn').forEach(b =>
      b.classList.toggle('active', parseInt(b.dataset.val) === tcMonthly));
    document.querySelectorAll('.tc-years-btn').forEach(b =>
      b.classList.toggle('active', parseInt(b.dataset.val) === tcYears));
    const L = (lo, th, en) => lang === 'en' ? en : lang === 'th' ? th : lo;
    const rn = $('tc-result-num'); if (rn) rn.textContent = totalFmt;
    const rs = $('tc-result-sub'); if (rs) rs.textContent = total.toLocaleString() + ' LAK';
  }

  return {
    init, go, setLang,
    // Buy screen
    setBuyDigits, setBuyType, setActiveField,
    numpadPress, numpadDelete, onNumInput, onAmtDirectInput,
    addTicketFromNumpad, adjustCartAmount, removeBuyRow, clearCart, buyAll,
    onDrawDateChange, setQuickAmt,
    togglePlan, filterPlan, planPick,
    triggerOcrUpload, handleOcrFile,
    openWallet, closeWallet, selectBank, onWalletAmtInput, setWalletAmt, confirmTopup,
    saveResult, deleteTicket, deleteResult,
    showWinScreen, closeWinScreen, claimToWallet,
    setHistoryPeriod, setStatsPeriod,
    showTC, acceptTC, setTcLang, setTcCalc
  };
})();

document.addEventListener('DOMContentLoaded', App.init);
