// همان معیارهای index.html، بدون مرورگر
const fs=require('fs');
const db=fs.existsSync('oi.json')?JSON.parse(fs.readFileSync('oi.json')):{};
global.localStorage={getItem:k=>db[k]??null,setItem:(k,v)=>{db[k]=v;fs.writeFileSync('oi.json',JSON.stringify(db))}};
const src=fs.readFileSync('index.html','utf8').split('<script>').pop().split('</script>')[0];
const logic=src.slice(0,src.indexOf('function alarm('))+src.slice(src.indexOf('const css=')).split('let chart')[0];
const doc={getElementById:()=>({value:process.env.MIN||'5'})};
const {scan,state,COINS}=new Function('document','alarm',logic.replace('const css=v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim();','')+';return {scan,state,COINS}')(doc,()=>{});
const url='https://ntfy.sh/'+process.env.TOPIC;
(async()=>{
  if(!process.env.TOPIC)throw new Error('TOPIC تنظیم نشده');
  const old=await (await fetch(url+'/json?poll=1&since=12h')).text();
  let failed=0;
  for(const s in COINS){
    try{
      await scan(s);
      const {count,all}=state[s];
      console.log(s,count,state[s].rows[6][2]);
      const tag=`${s}-${new Date().toISOString().slice(0,10)}`;
      if(all&&!old.includes(tag)){
        const r=await fetch(url,{method:'POST',headers:{Title:tag,Priority:'high'},body:`${COINS[s]}: ${count} معیار از ۸\n`+state[s].rows.map(x=>(x[1]===true?'✅ ':x[1]===null?'❔ ':'❌ ')+x[0]).join('\n')});
        if(!r.ok)throw new Error('ntfy '+r.status);
      }
      // اعلان‌های جدا برای خط روند و واگرایی
      for(const g of state[s].signals){
        const k=`sig-${s}-${g.key}`;
        if(db[k]||old.includes(k))continue;
        const r=await fetch(url,{method:'POST',headers:{Title:k',Priority:'high'},body:`${COINS[s]}: ${g.msg}`});
        if(!r.ok)throw new Error('ntfy '+r.status);
        localStorage.setItem(k,1);
        console.log('sent',k);
      }
    }catch(e){failed++;console.error(s,e.message)}
  }
  if(failed)process.exit(1);
})();
