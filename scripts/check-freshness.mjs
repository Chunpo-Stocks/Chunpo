import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const shift = (date, n) => new Date(Date.parse(date+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
export function expectedClose(now, closures=new Set()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,p.value]));
  const day = `${parts.year}-${parts.month}-${parts.day}`;
  const clock = `${parts.hour}:${parts.minute}`;
  let date = clock>='15:30' ? day : shift(day,-1);
  while ([0,6].includes(new Date(date+'T00:00:00Z').getUTCDay()) || closures.has(date)) date=shift(date,-1);
  return {date,requireInstitutions:date!==day||clock>='17:30'};
}

export function inspect(index, expected) {
  const errors=[];
  if(index?.mode!=='official') errors.push('行情不是官方有效快照');
  for(const [market,min] of [['上市',500],['上櫃',250]]) {
    const m=index?.markets?.[market];
    if(m?.date!==expected.date || m?.count<min || !Number.isFinite(m?.count)) errors.push(`${market}行情 ${m?.date??'缺'}（${m?.count??0} 檔），預期 ${expected.date}；未確認是否休市`);
    if(expected.requireInstitutions&&m?.institutionDate!==expected.date) errors.push(`${market}法人 ${m?.institutionDate??'缺'}，預期 ${expected.date}`);
  }
  return errors;
}

async function main(){
  const {verifiedClosures}=await import('./history-policy.mjs');
  const expected=expectedClose(new Date(),verifiedClosures);
  const local=JSON.parse(await readFile(new URL('../public/data/index.json',import.meta.url),'utf8'));
  const errors=inspect(local,expected);
  if(process.argv.includes('--remote')){
    const url='https://chunpo-stocks.github.io/Chunpo/data/index.json';
    let error='';
    for(let i=0;i<4;i++){
      try{
        const r=await fetch(`${url}?verify=${Date.now()}`,{cache:'no-store',signal:AbortSignal.timeout(15000)});
        if(!r.ok)throw Error(`HTTP ${r.status}`);
        const remote=await r.json();
        if(remote.generatedAt!==local.generatedAt)throw Error('部署的快照版本仍未同步');
        const problems=inspect(remote,expected);
        if(problems.length)throw Error(problems.join('；'));
        error=''; break;
      }catch(e){error=e.message;if(i<3)await new Promise(r=>setTimeout(r,10000));}
    }
    if(error)errors.push('公開網站驗證：'+error);
  }
  console.log('預期交易日',expected.date,'法人必須同期',expected.requireInstitutions,'實際市場',JSON.stringify(local.markets));
  if(errors.length){for(const e of errors)console.error('::warning::'+e);process.exitCode=1;}
  else console.log('行情日期核對通過',expected.date);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{console.error(e);process.exitCode=1;});
