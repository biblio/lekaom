// Core lottery logic — prizes, win checking, stats
const Lottery = (() => {

  const PRIZES = {
    1: { multiplier: 5,       payout: 5_000 },
    2: { multiplier: 60,      payout: 60_000 },
    3: { multiplier: 500,     payout: 500_000 },
    4: { multiplier: 5_000,   payout: 5_000_000 },
    5: { multiplier: 40_000,  payout: 40_000_000 },
    6: { multiplier: 400_000, payout: 400_000_000 }
  };

  // winning number is always 6 digits; ticket checks last N digits
  function isWin(ticketNum, winNum, digits) {
    if (!winNum || winNum.length < digits) return false;
    const win6 = winNum.padStart(6, '0');
    const last = win6.slice(-digits);
    return ticketNum === last;
  }

  function calcPrize(betAmount, digits, ticketNum, winNum) {
    if (!isWin(ticketNum, winNum, digits)) return 0;
    const p = PRIZES[digits];
    return Math.round((betAmount / 1000) * p.payout);
  }

  function checkAndSettleTickets(winNum, drawDate) {
    const tickets = Store.tickets.all();
    let settled = 0;
    tickets.forEach(t => {
      if (t.drawDate === drawDate && t.status === 'pending') {
        const prize = calcPrize(t.betAmount, t.digits, t.numbers, winNum);
        Store.tickets.update(t.id, {
          status: prize > 0 ? 'won' : 'lost',
          prizeAmount: prize
        });
        settled++;
      }
    });
    return settled;
  }

  function getStats(tickets) {
    const totalBet = tickets.reduce((s, t) => s + t.betAmount, 0);
    const totalWon = tickets.filter(t => t.status === 'won').reduce((s, t) => s + t.prizeAmount, 0);
    const wonCount = tickets.filter(t => t.status === 'won').length;
    const lostCount = tickets.filter(t => t.status === 'lost').length;
    const pendingCount = tickets.filter(t => t.status === 'pending').length;
    const totalSettled = wonCount + lostCount;
    return {
      totalBet, totalWon,
      net: totalWon - totalBet,
      winRate: totalSettled ? Math.round((wonCount / totalSettled) * 100) : 0,
      wonCount, lostCount, pendingCount,
      count: tickets.length
    };
  }

  function dateRange(period) {
    const today = new Date();
    const fmt = d => d.toISOString().slice(0, 10);
    const todayStr = fmt(today);
    if (period === 'day') return { from: todayStr, to: todayStr };
    if (period === 'week') {
      const mon = new Date(today); mon.setDate(today.getDate() - today.getDay() + 1);
      return { from: fmt(mon), to: todayStr };
    }
    if (period === 'month') {
      return { from: `${todayStr.slice(0,7)}-01`, to: todayStr };
    }
    if (period === 'year') {
      return { from: `${todayStr.slice(0,4)}-01-01`, to: todayStr };
    }
    return { from: '2000-01-01', to: '9999-12-31' };
  }

  // Official Lao animal lottery numbers (ຫວຍສັດ) — 40 animals, numbers 00-99
  const ANIMALS = [
    { id:'a00', lo:'ຂີ້ເຂັບ',    th:'ตะขาบ',      en:'Centipede',    emoji:'🐛', nums:['00','20','60'] },
    { id:'a01', lo:'ປານ້ອຍ',     th:'ปลาเล็ก',     en:'Small Fish',   emoji:'🐟', nums:['01','41','81'] },
    { id:'a02', lo:'ຫອຍ',        th:'หอย',         en:'Shellfish',    emoji:'🐌', nums:['02','42','82'] },
    { id:'a03', lo:'ຫ່ານ',        th:'ห่าน',        en:'Goose',        emoji:'🦢', nums:['03','43','83'] },
    { id:'a04', lo:'ນົກຍູງ',      th:'นกยูง',       en:'Peacock',      emoji:'🦚', nums:['04','44','84'] },
    { id:'a05', lo:'ສິງ',         th:'สิงห์',        en:'Lion',         emoji:'🦁', nums:['05','45','85'] },
    { id:'a06', lo:'ເສືອ',        th:'เสือ',        en:'Tiger',        emoji:'🐯', nums:['06','46','86'] },
    { id:'a07', lo:'ໝູ',         th:'หมู',         en:'Pig',          emoji:'🐷', nums:['07','47','87'] },
    { id:'a08', lo:'ກະຕ່າຍ',     th:'กระต่าย',     en:'Rabbit',       emoji:'🐰', nums:['08','48','88'] },
    { id:'a09', lo:'ຄວາຍ',       th:'ควาย',        en:'Buffalo',      emoji:'🐃', nums:['09','49','89'] },
    { id:'a10', lo:'ນາກນ້ຳ',      th:'นาก',         en:'Otter',        emoji:'🦦', nums:['10','50','90'] },
    { id:'a11', lo:'ໝາ',         th:'หมา',         en:'Dog',          emoji:'🐕', nums:['11','51','91'] },
    { id:'a12', lo:'ມ້າ',         th:'ม้า',          en:'Horse',        emoji:'🐴', nums:['12','52','92'] },
    { id:'a13', lo:'ຊ້າງ',        th:'ช้าง',        en:'Elephant',     emoji:'🐘', nums:['13','53','93'] },
    { id:'a14', lo:'ແມວບ້ານ',    th:'แมวบ้าน',     en:'House Cat',    emoji:'🐱', nums:['14','54','94'] },
    { id:'a15', lo:'ໜູ',         th:'หนู',         en:'Rat',          emoji:'🐭', nums:['15','55','95'] },
    { id:'a16', lo:'ເຜິ້ງ',       th:'ผึ้ง',         en:'Bee',          emoji:'🐝', nums:['16','56','96'] },
    { id:'a17', lo:'ນົກຍາງ',      th:'นกยาง',       en:'Egret',        emoji:'🦩', nums:['17','57','97'] },
    { id:'a18', lo:'ແມວປ່າ',      th:'แมวป่า',      en:'Wild Cat',     emoji:'🐆', nums:['18','58','98'] },
    { id:'a19', lo:'ແມງກະເບື້ອ', th:'ผีเสื้อ',      en:'Butterfly',    emoji:'🦋', nums:['19','59','99'] },
    { id:'a21', lo:'ນົກແອ່ນ',     th:'นกแอ่น',      en:'Swallow',      emoji:'🐦', nums:['21','61'] },
    { id:'a22', lo:'ນົກກາງແກ',   th:'นกพิราบ',     en:'Pigeon',       emoji:'🕊️', nums:['22','62'] },
    { id:'a23', lo:'ລີງ',         th:'ลิง',         en:'Monkey',       emoji:'🐒', nums:['23','63'] },
    { id:'a24', lo:'ກົບ',         th:'กบ',          en:'Frog',         emoji:'🐸', nums:['24','64'] },
    { id:'a25', lo:'ແຫຼວ',        th:'เหยี่ยว',     en:'Hawk',         emoji:'🦉', nums:['25','65'] },
    { id:'a26', lo:'ນາກບິນ',      th:'นาคบิน',      en:'Flying Naga',  emoji:'🐉', nums:['26','66'] },
    { id:'a27', lo:'ເຕົ່າ',        th:'เต่า',        en:'Turtle',       emoji:'🐢', nums:['27','67'] },
    { id:'a28', lo:'ໄກ່',         th:'ไก่',         en:'Rooster',      emoji:'🐓', nums:['28','68'] },
    { id:'a29', lo:'ອ່ຽນ',        th:'ปลาไหล',      en:'Eel',          emoji:'🐠', nums:['29','69'] },
    { id:'a30', lo:'ປາໃຫຍ່',      th:'ปลาใหญ่',     en:'Big Fish',     emoji:'🐡', nums:['30','70'] },
    { id:'a31', lo:'ກຸ້ງ',         th:'กุ้ง',         en:'Shrimp',       emoji:'🦐', nums:['31','71'] },
    { id:'a32', lo:'ງູ',          th:'งู',          en:'Snake',        emoji:'🐍', nums:['32','72'] },
    { id:'a33', lo:'ແມງມຸມ',      th:'แมงมุม',      en:'Spider',       emoji:'🕷️', nums:['33','73'] },
    { id:'a34', lo:'ກວາງ',        th:'กวาง',        en:'Deer',         emoji:'🦌', nums:['34','74'] },
    { id:'a35', lo:'ແພະ',         th:'แพะ',         en:'Goat',         emoji:'🐐', nums:['35','75'] },
    { id:'a36', lo:'ເຫງັນ',       th:'อีเห็น',      en:'Civet',        emoji:'🦡', nums:['36','76'] },
    { id:'a37', lo:'ລິ່ນ',         th:'ลิ่น',         en:'Pangolin',     emoji:'🦎', nums:['37','77'] },
    { id:'a38', lo:'ເໝັ້ນ',        th:'เม่น',        en:'Porcupine',    emoji:'🦔', nums:['38','78'] },
    { id:'a39', lo:'ກະປູ',        th:'ปู',          en:'Crab',         emoji:'🦀', nums:['39','79'] },
    { id:'a40', lo:'ນົກອິນຊີ',    th:'นกอินทรี',    en:'Eagle',        emoji:'🦅', nums:['40','80'] },
  ];

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2); }
  function today() { return new Date().toISOString().slice(0, 10); }
  function fmtLAK(n) { return n.toLocaleString() + ' LAK'; }

  return { PRIZES, ANIMALS, isWin, calcPrize, checkAndSettleTickets, getStats, dateRange, uid, today, fmtLAK };
})();
