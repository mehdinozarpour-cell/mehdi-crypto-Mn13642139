// نمودار چند تایم‌فریم برای BTC و ETH
(()=>{
delete COINS.SOL;delete COINS.ZEC;
const TF=[['۱د','1m','1min',60],['۵د','5m','5min',300],['۱س','1h','1hour',3600],['۲س','2h','2hour',7200],['۴س','4h','4hour',14400],['۱۲س','12h','12hour',43200],['۲۴س','1d','1day',86400],['۱ماه','1M','1month',2592000],['۱سال','1Y','1month',2592000]];
let tf=TF[6],shown='',series=[],busy=false;
['chart','rsi','sig'].forEach(i=>$(i).style.display='none');
const nav=document.createElement('nav'),box=document.createElement('div'),info=document.createElement('p');
box.style.cssText='height:420px;direction:ltr';
$('chart').before(nav,box,info);
const ch=LightweightCharts.createChart(box,{autoSize:true,timeScale:{timeVisible:true},layout:{background:{color:css('--card')},textColor:css('--ink')}});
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
    candles.setData(d);
    info.textContent=`${COINS[s]} ${t[0]}: `+(g.alerts.map(a=>a.msg).join(' | ')||(g.lines.length?'بدون شکست':'خط روند معتبری پیدا نشد'));
    if(shown!==s+t[1]){ch.timeScale().setVisibleLogicalRange({from:d.length-150,to:d.length+3});if(d.length<150)ch.timeScale().fitContent();shown=s+t[1]}
  }catch(e){info.textContent='داده دریافت نشد'}
  busy=false;
  if(t!==tf||(COINS[cur]&&cur!==s))load();
}
$('tabs').addEventListener('click',()=>setTimeout(load));
render();load();setInterval(load,10000);
})();
