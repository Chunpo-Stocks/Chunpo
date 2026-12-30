import test from 'node:test';
import assert from 'node:assert/strict';
import {expectedClose,inspect} from '../scripts/check-freshness.mjs';
test('台北盤後、法人時間與假日切換',()=>{
 assert.deepEqual(expectedClose(new Date('2026-12-30T07:29:00Z')),{date:'2026-12-29',requireInstitutions:true});
 assert.deepEqual(expectedClose(new Date('2026-12-30T07:30:00Z')),{date:'2026-12-30',requireInstitutions:false});
 assert.deepEqual(expectedClose(new Date('2026-12-30T09:30:00Z')),{date:'2026-12-30',requireInstitutions:true});
 assert.equal(expectedClose(new Date('2027-01-02T12:00:00Z'),new Set(['2027-01-01'])).date,'2026-12-31');
});
test('市場日期或法人缺漏不得判為新行情',()=>{
 const date='2026-12-30'; const markets={'上市':{date,count:1000,institutionDate:date},'上櫃':{date,count:800,institutionDate:date}};
 assert.equal(inspect({mode:'official',markets},{date,requireInstitutions:true}).length,0);
 markets['上櫃'].date='2026-12-29';assert.equal(inspect({mode:'official',markets},{date,requireInstitutions:true}).length,1);
 markets['上櫃'].institutionDate='2026-12-29';assert.equal(inspect({mode:'official',markets},{date,requireInstitutions:true}).length,2);
});
