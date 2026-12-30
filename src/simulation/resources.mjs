// Quantities are mL, game kcal and q, never body points. Each source batch
// retains its identity after splitting, moving, installing and consuming it.
export const units={water:500,food:1000,'canned-food':500,snack:350,'cooked-food':450,produce:150,'refrigerated-food':350,cell:120};

function inventory(s){
  const result={};
  function set(owner,item,n){
    if(n)(result[item]??={})[owner]=n;
  }
  function stock(owner,bag){
    for(const item in bag)if(units[item])set(owner,item,bag[item]*units[item]);
  }
  if(s.region){
    const p=s.region.pantry;
    set('bottle750','water',s.region.bottle);
    for(const k of ['large','medium'])set('HP.'+k,'water',p[k]);
    for(const [key,kcal] of Object.entries({can:500,pouch:500,retort:450,snack:350}))
      set('HP.'+key,'food',p[key]*kcal);
    for(const [id,plan] of Object.entries(s.region.plans))stock('aid.'+id,plan);
  }
  stock('P',s.bag);
  for(const name of ['shop','warehouse','community'])stock(name,s[name]);
  for(const name of ['stores','finds','caches','depots'])for(const key in s[name])stock(name+'.'+key,s[name][key]);
  for(const n of s.npcs)stock(n.id,n.bag);
  for(const [key,v] of Object.entries(s.vehicles))if(v.load)stock(key,v.load);
  set('warehouse.proceeds','water',s.warehouse.proceeds*500);
  set('shop.consigned','food',s.shop.consigned*1000);
  if(s.npcs.find(n=>n.hauling))set('hauling','food',1000);
  for(const k of ['flask','foldedWater'])set(k,'water',s[k]);
  for(const k of ['light','radio'])set(k,'cell',s.power[k]);
  set('hall','cell',s.hallQ);
  return result;
}

function issue(s,item,owner,amount) {
  (s.ledger[item]??=[]).push({origin:owner,at:s.t,amount,held:{[owner]:amount},spent:{},lost:{}});
}

const foodSite={shop:'C','depots.G':'G','depots.R':'R',warehouse:'W'};
const edible=(s,lot)=>!lot.ref||s.region?.quality[lot.ref]!==0;
export function foodAvailable(s,owner,count){
  if(!s.region||!s.ledger)return count;
  return Math.min(count,(s.ledger.food??[]).reduce((n,l)=>n+(edible(s,l)?l.held[owner]??0:0),0)/1000);
}
export function beginLedger(s){
  if(s.ledger)return;
  s.ledger={};
  for(const [item,owners] of Object.entries(inventory(s)))
    for(const [owner,n] of Object.entries(owners)){
      if(s.region&&item==='water'&&owner==='P'){
        for(let i=0;i<n/500;i++){issue(s,item,owner,500);s.ledger.water.at(-1).origin=i?'PREP.W'+i:'HP.water.1';}
      }else if(s.region&&item==='food'&&Object.hasOwn(foodSite,owner)){
        issue(s,item,owner,1000);
        s.ledger.food.at(-1).ref='lot.stock.reference.'+foodSite[owner]+'.dry.1';
        if(n>1000)issue(s,item,owner,n-1000);
      }else issue(s,item,owner,n);
    }
}

export function moveLot(s,item,from,to,count,reason){
  if(!s.ledger)return;
  for(const lot of s.ledger[item]??[]){
    if(!edible(s,lot)&&reason!=='lost')continue;
    const take=Math.min(count,lot.held[from]??0);
    if(!take)continue;
    lot.held[from]-=take;
    if(!lot.held[from])delete lot.held[from];
    const dest=reason?lot[reason]:lot.held;
    dest[to]=(dest[to]??0)+take;
    count-=take;
    if(!count)return;
  }
  // A fixture or imported snapshot with undocumented stock must fail the audit.
  if(count)s.ledger.error='원천 수량 부족';
}

// An action's P4 changes at most one source/destination pair per item, except
// consignment (two sources, same recipient). Shift and incident writes settle separately.
export function transfer(s,reason,fn) {
  if(!s.ledger)return fn();
  const before=inventory(s),result=fn(),after=inventory(s);
  for(const item in units){
    const a=before[item]??{},b=after[item]??{},debits=[];
    for(const key in a)if(a[key]>(b[key]??0))debits.push({key,left:a[key]-(b[key]??0)});
    for(const key in b){
      let gain=b[key]-(a[key]??0);
      if(gain<=0)continue;
      for(const d of debits){
        const n=Math.min(gain,d.left);
        if(n)moveLot(s,item,d.key,key,n);
        gain-=n;d.left-=n;
      }
      if(gain){
        if(reason==='REC.aid_distribution'||reason==='REC.aid_plan'&&key.startsWith('aid.'))issue(s,item,key,gain);
        else s.ledger.error='미승인 공급';
      }
    }
    for(const d of debits)if(d.left){
      const loss=reason==='PHY.stock_quality_loss'||reason.startsWith('discard:')||reason==='handover:yield'||
        (reason.startsWith('eat:') && s.lots[item]?.exposure>=s.lots[item]?.limit);
      const consumption=['drink','meal','eat','handover:meal'].some(id=>reason===id||reason.startsWith(id+':'));
      if(!loss&&!consumption)s.ledger.error='미확인 소실';
      moveLot(s,item,d.key,reason,d.left,loss?'lost':'spent');
    }
  }
  return result;
}

export function auditResources(s){
  if(!s.ledger||s.ledger.error)throw Error(s.ledger?.error??'물자 원장 없음');
  const actual=inventory(s),summary={};
  const sum=obj=>Object.values(obj).reduce((a,b)=>a+b,0);
  for(const [item,lots] of Object.entries(s.ledger)){
    const held=actual[item]??{};
    const channel=item==='cell'?'q':item==='water'?'mL':'gameKcal';
    const row=summary[channel]??={issued:0,spent:0,lost:0,remaining:0};
    for(const lot of lots){
      if(sum(lot.held)+sum(lot.spent)+sum(lot.lost)!==lot.amount)throw Error('묶음 보존 오류');
      for(const [owner,n] of Object.entries(lot.held))held[owner]=(held[owner]??0)-n;
      row.issued+=lot.amount;row.spent+=sum(lot.spent);row.lost+=sum(lot.lost);row.remaining+=sum(lot.held);
    }
    if(Object.values(held).some(n=>n!==0))throw Error('보관처 오류 '+item);
  }
  for(const item of Object.keys(actual))if(!s.ledger[item])throw Error('미기록 물품');
  return summary;
}
