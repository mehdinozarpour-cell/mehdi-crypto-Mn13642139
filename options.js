// آمار آپشن Deribit: در مرورگر بالای صفحه، در GitHub Actions اعلان ntfy
(async () => {
  const API = 'https://www.deribit.com/api/v2/public/';
  const get = async (path) => {
    const r = await fetch(API + path);
    if (!r.ok) throw new Error('Deribit ' + r.status);
    return (await r.json()).result;
  };
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const MONTHS = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ');
  const expiry = (name) => {
    const m = name.split('-')[1].match(/^(\d+)([A-Z]{3})(\d+)$/);
    return Date.UTC(2000 + +m[3], MONTHS.indexOf(m[2]), +m[1], 8);
  };

  async function trades(currency) {
    const start = Date.now() - 864e5;
    let end = Date.now(), complete = false;
    const all = new Map();
    for (let i = 0; i < 60; i++) {
      const res = await get(`get_last_trades_by_currency_and_time?currency=${currency}&kind=option&start_timestamp=${start}&end_timestamp=${end}&count=1000&sorting=desc`);
      const before = all.size;
      res.trades.forEach((t) => all.set(t.trade_id, t));
      if (!res.has_more || all.size === before) { complete = !res.has_more; break; }
      end = res.trades[res.trades.length - 1].timestamp;
    }
    return { list: [...all.values()], complete };
  }

  async function report() {
    const data = {}, books = {};
    for (const c of ['BTC', 'ETH', 'USDC']) {
      try {
        data[c] = await trades(c);
        books[c] = await get(`get_book_summary_by_currency?currency=${c}&kind=option`);
      } catch (e) { console.log(c, e.message); }
    }
    return ['BTC', 'ETH', 'SOL'].map((coin) => {
      const sources = coin === 'SOL' ? ['USDC'] : [coin, 'USDC'];
      if (sources.some((c) => !data[c] || !books[c])) return `${coin}: ❔ داده دریافت نشد`;
      const mine = (x) => x.instrument_name.startsWith(coin + '-') || x.instrument_name.startsWith(coin + '_USDC-');
      const v = { Pbuy: 0, Psell: 0, Cbuy: 0, Csell: 0 };
      let usd = 0, putOI = 0, callOI = 0;
      const strikes = { buy: {}, sell: {} };
      const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 3)
        .map(([k, n], i) => `\n${i + 1}) قیمت $${k} ← ${+n.toFixed(1)} ${coin}${away(+k)}`).join('') || ' موردی نبود';
      const latest = sources.flatMap((c) => data[c].list.filter(mine)).sort((a, b) => b.timestamp - a.timestamp)[0];
      const price = latest && latest.index_price;
      const away = (k) => price ? ` (${Math.abs((k / price - 1) * 100).toFixed(1)}٪ ${k < price ? 'پایین‌تر' : 'بالاتر'} از قیمت فعلی)` : '';
      const due = { P: {}, C: {} };
      sources.forEach((c) => {
        data[c].list.filter(mine).forEach((t) => {
          v[t.instrument_name.slice(-1) + t.direction] += t.amount;
          usd += t.amount * t.index_price;
          const p = t.instrument_name.split('-');
          if (p[3] === 'P') {
            const k = p[2].replace('d', '.');
            strikes[t.direction][k] = (strikes[t.direction][k] || 0) + t.amount;
          }
        });
        books[c].filter(mine).forEach((b) => {
          const left = expiry(b.instrument_name) - Date.now();
          if (left > 0 && left <= 864e5) {
            const p = b.instrument_name.split('-'), k = p[2].replace('d', '.');
            if (p[3] === 'P') putOI += b.open_interest;
            else callOI += b.open_interest;
            if (b.open_interest > 0) due[p[3]][k] = (due[p[3]][k] || 0) + b.open_interest;
          }
        });
      });
      const partial = sources.some((c) => !data[c].complete) ? ' (ناقص)' : '';
      return `${coin}${partial}${price ? ' — قیمت فعلی $' + price : ''}
۲۴ ساعت گذشته:
پوت خرید ${fmt(v.Pbuy)} | پوت فروش ${fmt(v.Psell)}
کال خرید ${fmt(v.Cbuy)} | کال فروش ${fmt(v.Csell)}
کل: ${fmt(v.Pbuy + v.Psell + v.Cbuy + v.Csell)} ${coin} (ارزش دارایی پایه $${fmt(usd)})
بیشترین قیمت اعمال پوت خرید: ${top(strikes.buy)}
بیشترین قیمت اعمال پوت فروش: ${top(strikes.sell)}
سررسید ۲۴ ساعت آینده:
پوت ${fmt(putOI)} | کال ${fmt(callOI)}
بیشترین پوت باز: ${top(due.P)}
بیشترین کال باز: ${top(due.C)}`;
    }).concat('ZEC: ❔ منبع داده اضافه نشده').join('\n\n');
  }

  if (typeof document !== 'undefined') {
    const box = document.createElement('pre');
    box.dir = 'rtl';
    box.style.cssText = 'margin:8px;padding:8px;border:1px solid #888;border-radius:8px;font:13px sans-serif;white-space:pre-wrap;max-height:35vh;overflow:auto';
    box.textContent = 'در حال دریافت آمار آپشن...';
    document.body.prepend(box);
    box.textContent = await report();
  } else {
    const text = await report();
    console.log(text);
    if (!process.env.NTFY_TOPIC) throw new Error('NTFY_TOPIC تنظیم نشده');
    // هر ارز یک پیام، تا از سقف اندازه ntfy بیشتر نشود
    for (const part of text.split('\n\n')) {
      const r = await fetch('https://ntfy.sh/' + process.env.NTFY_TOPIC.trim(), {
        method: 'POST', headers: { Title: 'Options ' + part.split(/\s/)[0].replace(':', '') }, body: part,
      });
      console.log('ntfy', r.status);
      if (!r.ok) throw new Error('ntfy ' + r.status);
    }
  }
})().catch((e) => { console.error(e); if (typeof process !== 'undefined') process.exitCode = 1; });
