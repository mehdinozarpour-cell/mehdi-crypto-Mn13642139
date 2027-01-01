// نمودار چند تایم‌فریم برای BTC و ETH
(()=>{
delete COINS.SOL;delete COINS.ZEC;
const TF=[['۱د','1m','1min',60],['۵د','5m','5min',300],['۱س','1h','1hour',3600],['۲س','2h','2hour',7200],['۴س','4h','4hour',14400],['۱۲س','12h','12hour',43200],['۲۴س','1d','1day',86400],['۱ماه','1M','1month',2592000],['۱سال','1Y','1month',2592000]];
let tf=TF[6],shown='',series=[],busy=false;
['chart','rsi','sig'].forEach(i=>$(i).style.display='none');
const nav=document.createElement('nav'),box=document.createElement('div'),info=document.createElement('p');
box.style.cssText='height:420px;direction:ltr';
const panel=(title,h)=>{const t=document.createElement('small'),el=document.createElement('div');t.textContent=title;el.style.cssText=`height:${h}px;direction:ltr`;return [t,el]};
const [rt,rbox]=panel('RSI 14 (آبی) و میانگین ۱۴ آن (نارنجی)',160),[mt,mbox]=panel('MACD 12,26,9: خط آبی، سیگنال نارنجی، ستون‌ها هیستوگرام',160);
const key=document.createElement('small');key.textContent='EMA50 نارنجی، SMA100 سبزآبی، SMA200 بنفش';
$('chart').before(nav,key,box,rt,rbox,mt,mbox,info);
const opts={autoSize:true,timeScale:{timeVisible:true},rightPriceScale:{minimumWidth:80},layout:{background:{color:css('--card')},textColor:css('--ink')}};
const ch=LightweightCharts.createChart(box,opts),rc=LightweightCharts.createChart(rbox,opts),mc=LightweightCharts.createChart(mbox,opts);
const line=(c,color)=>c.addLineSeries({color,lineWidth:2,priceLineVisible:false,lastValueVisible:false});
const m50=line(ch,'#e08a1e'),m100=line(ch,'#17a2b8'),m200=line(ch,'#8b6fd6');
const rl=line(rc,'#4a90d9'),rm=line(rc,'#e08a1e');
const hist=mc.addHistogramSeries({priceLineVisible:false,lastValueVisible:false}),ml=line(mc,'#4a90d9'),msig=line(mc,'#e08a1e');
const all=[ch,rc,mc];let syncing=false;
all.forEach(a=>a.timeScale().subscribeVisibleLogicalRangeChange(r=>{if(!r||syncing)return;syncing=true;all.forEach(b=>{if(b!==a)b.timeScale().setVisibleLogicalRange(r)});syncing=false}));
// دکمه‌های نمایش/حذف؛ انتخاب در همین مرورگر ذخیره می‌شود
let off={};try{off=JSON.parse(localStorage.getItem('off'))||{}}catch(e){}
const toggles=document.createElement('nav');nav.after(toggles);
const series_=o=>v=>o.applyOptions({visible:v});
const block=(...els)=>v=>els.forEach(e=>e.style.display=v?'':'none');
[['EMA50',series_(m50)],['SMA100',series_(m100)],['SMA200',series_(m200)],['RSI',block(rt,rbox)],['MA14 RSI',series_(rm)],['MACD',block(mt,mbox)]].forEach(([name,show])=>{
  const b=document.createElement('button');
  const apply=()=>{show(!off[name]);b.className=off[name]?'':'on';b.textContent=(off[name]?'○ ':'✓ ')+name};
  b.onclick=()=>{off[name]=!off[name];try{localStorage.setItem('off',JSON.stringify(off))}catch(e){}apply()};
  apply();toggles.append(b);
});
function indicators(d){
  const c=d.map(x=>x.close),pts=(a,from=0)=>a.map((v,i)=>v===null||i<from?{time:d[i].time}:{time:d[i].time,value:v});
  m50.setData(pts(ema(c,50),49));m100.setData(pts(sma(c,100)));m200.setData(pts(sma(c,200)));
  const R=rsi(c);rl.setData(pts(R,14));rm.setData(pts(sma(R,14),27));
  const e12=ema(c,12),e26=ema(c,26),M=c.map((_,i)=>e12[i]-e26[i]),S=ema(M,9);
  ml.setData(pts(M,25));msig.setData(pts(S,33));
  hist.setData(d.map((x,i)=>i<33?{time:x.time}:{time:x.time,value:M[i]-S[i],color:M[i]>=S[i]?css('--up'):css('--down')}));
}
const candles=ch.addCandlestickSeries({upColor:css('--up'),downColor:css('--down'),borderVisible:false,wickUpColor:css('--up'),wickDownColor:css('--down')});
TF.forEach(t=>{const b=document.createElement('button');b.textContent=t[0];b.onclick=()=>{tf=t;load()};nav.append(b)});
async function fetchData(s,t){
  const year=t[1]==='1Y';
  try{
    return (await get(`${SPOT}?symbol=${s}USDT&interval=${year?'1M':t[1]}&limit=500`)).map(k=>row(k[0]/1000,k[1],k[2],k[3],k[4],k[5]));
  }catch(e){
    const now=Math.floor(Date.now()/1000);
    return (await get(`https://api.kucoin.com/api/v1/market/candles?type=${t[2]}&symbol=${s}-USDT&startAt=${now-500*t[3]}&endAt=${now}`)).data.map(k=>row(k[0],k[1],k[3],k[4],k[2],k[5])).sort((a,b)=>a.time-b.time);
  }
}
function yearly(d){
  const y={};
  d.forEach(x=>{const k=new Date(x.time*1000).getUTCFullYear(),c=y[k];
    if(!c)y[k]={...x};else{c.high=Math.max(c.high,x.high);c.low=Math.min(c.low,x.low);c.close=x.close}});
  return Object.values(y);
}
async function load(){
  if(busy)return;busy=true;
  const s=COINS[cur]?cur:'BTC',t=tf;
  [...nav.children].forEach((b,i)=>b.className=TF[i]===t?'on':'');
  try{
    let d=await fetchData(s,t);
    if(t[1]==='1Y')d=yearly(d);
    const g=signals(d.slice(0,-1));
    series.forEach(x=>ch.removeSeries(x));
    series=g.lines.map(p=>{const l=ch.addLineSeries({color:'#2f80ed',lineWidth:2,priceLineVisible:false,lastValueVisible:false});l.setData(p);return l});
    candles.setData(d);indicators(d);
    info.textContent=`${COINS[s]} ${t[0]}: `+(g.alerts.map(a=>a.msg).join(' | ')||(g.lines.length?'بدون شکست':'خط روند معتبری پیدا نشد'));
    if(shown!==s+t[1]){ch.timeScale().setVisibleLogicalRange({from:d.length-150,to:d.length+3});if(d.length<150)ch.timeScale().fitContent();shown=s+t[1]}
  }catch(e){info.textContent='داده دریافت نشد'}
  busy=false;
  if(t!==tf||(COINS[cur]&&cur!==s))load();
}
$('tabs').addEventListener('click',()=>setTimeout(load));
render();load();setInterval(load,10000);
})();
