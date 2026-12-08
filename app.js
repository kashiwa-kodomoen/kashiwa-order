(() => {
'use strict';
const $=id=>document.getElementById(id), yen=n=>n.toLocaleString('ja-JP')+'円';
const demo=new URLSearchParams(location.search).get('preview')==='1';
const roomsByGrade={つぼみ:['つぼみ'],宙:['宙'],花:['ぞう','うさぎ','くま'],星:['ぞう','うさぎ','くま'],月:['ぞう','うさぎ','くま']};
let products=[], choices={}, active='すべて', pending=null, busy=false;
const endpoint=window.KASHIWA_CONFIG?.endpoint||'';
function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function error(id,text){$(id).textContent=text;$(id).hidden=!text;}
function jsonp(params){return new Promise((resolve,reject)=>{
  const cb='kashiwaCb_'+crypto.randomUUID().replaceAll('-','_'), script=document.createElement('script');
  const clean=()=>{clearTimeout(timer);delete window[cb];script.remove();};
  const timer=setTimeout(()=>{clean();reject(Error('通信できませんでした。接続を確認して、もう一度お試しください。'));},20000);
  window[cb]=data=>{clean();data.error?reject(Error(data.error)):resolve(data);};
  script.onerror=()=>{clean();reject(Error('商品を取得できません。しばらくしてから読み直してください。'));};
  const url=new URL(endpoint);Object.entries({...params,callback:cb}).forEach(([k,v])=>url.searchParams.set(k,v));script.src=url;document.head.append(script);
});}
function allLines(){return products.flatMap(p=>(choices[p.id]||[]).filter(c=>c.quantity>0).map(c=>({...c,id:p.id,name:p.name,price:p.price})));}
function total(){return allLines().reduce((s,l)=>s+l.price*l.quantity,0);}
function update(){const lines=allLines();$('total').textContent=total().toLocaleString('ja-JP');$('quantity-label').textContent=lines.reduce((s,l)=>s+l.quantity,0)+'点';$('review').disabled=!lines.length;pending=null;}
function imageUrl(raw){try{const u=new URL(raw);if(u.protocol!=='https:')return '';if(u.hostname==='drive.google.com'){const id=u.pathname.match(/\/d\/([a-zA-Z0-9_-]+)/)?.[1]||u.searchParams.get('id');return id?'https://drive.google.com/thumbnail?id='+encodeURIComponent(id)+'&sz=w400':'';}return u.href;}catch{return '';}}
function render(){
  $('catalog').replaceChildren();
  products.filter(p=>active==='すべて'||p.category===active).forEach(p=>{
    const article=node('article',undefined,'product'), top=node('div',undefined,'product-top');
    const url=imageUrl(p.image);if(url){const img=node('img');img.src=url;img.alt=p.name;img.loading='lazy';img.referrerPolicy='no-referrer';img.addEventListener('error',()=>img.remove(),{once:true});top.append(img);}
    const info=node('div',undefined,'product-info');info.append(node('h3',p.name));const price=node('div',yen(p.price),'price');price.append(node('small',' / 1点'));info.append(price);if(p.note)info.append(node('p',p.note,'note'));top.append(info);article.append(top);
    choices[p.id].forEach((c,i)=>{
      const row=node('div',undefined,'variant'+(!p.options.length?' no-option':'')), option=node('div',undefined,'option');
      if(p.options.length){const label=node('label','サイズ・色');label.htmlFor=p.id+'-'+i;const select=node('select');select.id=label.htmlFor;select.setAttribute('aria-label',p.name+' サイズ・色 '+(i+1));const empty=node('option','選んでください');empty.value='';select.append(empty);p.options.forEach(v=>{const o=node('option',v);o.value=v;select.append(o);});select.value=c.option;select.addEventListener('change',()=>{c.option=select.value;update();});option.append(label,select);}else option.append(node('span','数量を選んでください'));
      const quantity=node('div'), label=node('label','数量');label.id='qty-'+p.id+'-'+i;const stepper=node('div',undefined,'stepper'), minus=node('button','−'), value=node('output',String(c.quantity)), plus=node('button','＋');minus.type=plus.type='button';minus.setAttribute('aria-label',p.name+' '+(i+1)+' 数量を減らす');plus.setAttribute('aria-label',p.name+' '+(i+1)+' 数量を増やす');value.setAttribute('aria-labelledby',label.id);
      const sync=()=>{value.textContent=c.quantity;minus.disabled=c.quantity===0;plus.disabled=c.quantity===20;};sync();minus.onclick=()=>{c.quantity=Math.max(0,c.quantity-1);sync();update();};plus.onclick=()=>{c.quantity=Math.min(20,c.quantity+1);sync();update();};stepper.append(minus,value,plus);quantity.append(label,stepper);row.append(option,quantity);article.append(row);
    });
    if(p.options.length){const add=node('button','＋ 別のサイズ・色も選ぶ','add-variant');add.type='button';add.disabled=choices[p.id].length>=p.options.length;add.onclick=()=>{choices[p.id].push({option:'',quantity:0});render();};article.append(add);}
    $('catalog').append(article);
  });
}
function renderLines(target,lines){target.replaceChildren();lines.forEach(l=>{const d=node('div',undefined,'review-line');d.append(node('strong',l.name));const detail=node('span',(l.option||'')+(l.option?' / ':'')+yen(l.price)+' × '+l.quantity);d.append(detail,node('b',yen(l.price*l.quantity)));target.append(d);});}
function prepare(){
  if(!$('child-form').reportValidity())return;
  const selected=allLines();if(!selected.length)return;
  if(selected.some(l=>products.find(p=>p.id===l.id).options.length&&!l.option)){error('page-error','選んだ商品のサイズ・色を指定してください。');$('page-error').scrollIntoView({block:'center'});return;}
  const merged=[];selected.forEach(l=>{const old=merged.find(x=>x.id===l.id&&x.option===l.option);if(old)old.quantity+=l.quantity;else merged.push({...l});});
  if(merged.some(l=>l.quantity>20)){error('page-error','同じサイズ・色は合計20点までお申し込みできます。');return;}
  error('page-error','');error('send-error','');$('send-status').textContent='';
  const person={name:$('child-name').value.trim(),grade:$('grade').value,room:$('room').value};
  if(!person.name){$('child-name').setCustomValidity('お子様の氏名を入力してください。');$('child-name').reportValidity();return;}
  if(!pending)pending={...person,requestId:crypto.randomUUID(),lines:merged};
  $('review-person').textContent=person.name+' さん / '+person.grade+' / '+person.room;
  renderLines($('review-lines'),merged);$('review-total').textContent=yen(total());$('review-dialog').showModal();
}
async function send(){
  if(busy||!pending)return;
  if(demo){error('send-error','画面確認用のため送信されません。本番接続後に注文できます。');return;}
  busy=true;$('send').disabled=$('back').disabled=true;error('send-error','');$('send-status').textContent='注文を送信しています。この画面でお待ちください。';
  try{
    await fetch(endpoint,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(pending),redirect:'follow'});
    let receipt;
    for(let i=0;i<8;i++){receipt=await jsonp({action:'receipt',requestId:pending.requestId});if(!receipt.pending)break;await new Promise(r=>setTimeout(r,1500));}
    if(!receipt?.id)throw Error('受付結果を確認できません。同じ内容で再送してください。重複した注文にはなりません。');
    $('receipt-id').textContent=receipt.id;renderLines($('receipt-lines'),pending.lines);$('receipt-total').textContent=yen(receipt.total);
    $('review-dialog').close();$('order-page').hidden=$('checkout').hidden=true;$('success-page').hidden=false;$('success-page').focus();window.scrollTo(0,0);
  }catch(e){error('send-error',e.message||'送信できませんでした。同じ内容で再送してください。');}
  finally{busy=false;$('send').disabled=$('back').disabled=false;$('send-status').textContent='';}
}
async function init(){
  try{
    let data;
    if(demo){$('demo-notice').hidden=false;const response=await fetch('catalog.json');if(!response.ok)throw Error('確認用データを読み込めません。');data={products:await response.json(),classes:['ぞう','うさぎ','くま','つぼみ0･1歳','宙','花','星','月'],grades:['0歳児','1歳児','2歳児','年少（3歳児）','年中（4歳児）','年長（5歳児）']};}
    else{if(!endpoint)throw Error('ただいま受付の準備中です。園からのご案内をお待ちください。');data=await jsonp({action:'catalog'});}
    products=data.products;products.forEach(p=>choices[p.id]=[{option:'',quantity:0}]);
    const grade=$('grade'),room=$('room');
    const options=(select,values,placeholder)=>select.replaceChildren(new Option(placeholder,''),...values.map(value=>new Option(value,value)));
    options(grade,Object.keys(roomsByGrade),'選んでください');
    const syncRoom=()=>{const rooms=roomsByGrade[grade.value]||[];options(room,rooms,rooms.length?'選んでください':'学年を選んでください');room.disabled=rooms.length<=1;if(rooms.length===1)room.value=rooms[0];pending=null;};
    grade.addEventListener('change',syncRoom);syncRoom();
    $('item-count').textContent=products.length+'品目';
    ['すべて',...new Set(products.map(p=>p.category))].forEach(category=>{const b=node('button',category);b.setAttribute('aria-pressed',category===active);b.onclick=()=>{active=category;[...$('categories').children].forEach(x=>x.setAttribute('aria-pressed',x===b));render();};$('categories').append(b);});
    render();if(!products.length)$('catalog').append(node('p','現在、お申し込みできる商品はありません。','loading'));
  }catch(e){$('catalog').replaceChildren(node('p',e.message,'error'));const retry=node('button','読み直す','secondary');retry.onclick=()=>location.reload();$('catalog').append(retry);}
}
$('review').onclick=prepare;$('send').onclick=send;$('back').onclick=()=>$('review-dialog').close();$('review-dialog').addEventListener('cancel',e=>{if(busy)e.preventDefault();});$('child-form').addEventListener('input',()=>{pending=null;$('child-name').setCustomValidity('');});$('child-form').addEventListener('submit',e=>{e.preventDefault();prepare();});$('new-order').onclick=()=>location.reload();
init();
})();
