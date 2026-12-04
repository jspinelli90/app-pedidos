const test=require('node:test');const assert=require('node:assert/strict');
const format=require('../public/order-ticket');const cart=require('../public/retail-cart-model');
const quote={lines:[{name:'ASADO',listName:'CARNE MINORISTA.pdf',quantity:1.5,unit:'kg',subtotal:22500,offer:'Promoción de prueba',note:'Cortar finito\nSeparar en dos bolsas'}],total:22500,shipping:0,shippingPending:false,notice:cart.NOTICE};

test('encabezado impreso distingue Esenciales y mixtos y conserva el tipo de cliente', t => {
 const fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
 const dom=new JSDOM('',{runScripts:'outside-only'});t.after(()=>dom.window.close());
 const w=dom.window,source=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');
 w.RetailCartModel=cart;w.OrderCategory=require('../public/order-category');
 for(const name of ['orderSaleType','categoryForOrder','printTicket']){const start=source.indexOf('function '+name+'(');assert(start>=0,name);w.eval(source.slice(start,source.indexOf('\n}',start)+2));}
 let printed='';w.open=()=>({document:{write:html=>{printed=html;},close(){}}});
 w.escapeHtml=value=>String(value??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 for(const name of ['orderDeliveryLabel','orderPriority','formatDate','orderPrepDate','orderRouteVehicle','dateTime'])w[name]=()=>'';
 w.orderScheduledTime=()=>'';w.orderDetail=order=>order.detail;w.orderTicketDetail=format;
 const produce={...quote,lines:[{...quote.lines[0],name:'PAPAS',productId:'produce:papas',listName:'Esenciales.pdf'}]};
 const mixed={...quote,lines:[...quote.lines,...produce.lines]};
 for(const [order,expected] of [
  [{saleType:'Minorista',detail:'2 kg de papa'},'ESENCIALES'],
  [{saleType:'Minorista',detail:'1 kg de asado y 2 kg de papa'},'MINORISTA - ESENCIALES'],
  [{saleType:'Minorista',detail:'1 kg de asado'},'MINORISTA'],
  [{saleType:'Mayorista',detail:'1 kg de asado'},'MAYORISTA'],
  [{saleType:'Minorista',detail:'Pedido sin identificar'},'MINORISTA'],
  [{saleType:'Minorista',detail:cart.detail(produce),retailCart:produce},'ESENCIALES'],
  [{saleType:'Minorista',detail:cart.detail(mixed),retailCart:mixed},'MINORISTA - ESENCIALES'],
  [{saleType:'Minorista',detail:'1 kg de asado',categoryOverride:'essentials'},'ESENCIALES'],
  [{saleType:'Minorista',detail:'2 kg de papa',categoryOverride:'mixed'},'MINORISTA - ESENCIALES'],
  [{saleType:'Minorista',detail:'1 kg de asado',retailCart:produce},'MINORISTA'],
 ]){
  w.printTicket({...order,number:123,customer:'Cliente de prueba'});
  const ticket=new JSDOM(printed);t.after(()=>ticket.window.close());
  assert.equal(ticket.window.document.querySelector('.sale-type').textContent,expected);
  assert.match(ticket.window.document.body.textContent,new RegExp('Tipo cliente: '+order.saleType));
  assert.equal(ticket.window.document.querySelector('.detail').textContent,format(order,order.detail));
 }
});
test('ticket conserva cantidades e indicaciones y omite listas, precios, ofertas y total estimado',()=>{
 const detail=cart.detail(quote);const order={retailCart:quote};
 assert.equal(format(order,detail),'1.5 kg - ASADO\n  Aclaración: Cortar finito\nSeparar en dos bolsas');
 assert.match(detail,/TOTAL ESTIMADO/);assert.equal(quote.total,22500);
});
test('ticket respeta cambios de preparación posteriores al pedido y pedidos escritos',()=>{
 const detail=cart.detail(quote).replace('1.5 kg - ASADO','2 kg - VACÍO').replace('Cortar finito','Cortar grueso')+'\nAgregar huesos para sopa';
 assert.equal(format({retailCart:quote},detail),'2 kg - VACÍO\n  Aclaración: Cortar grueso\nSeparar en dos bolsas\nAgregar huesos para sopa');
 const manual='2 kilos de carne\nPresupuesto $30.000, llamar antes';assert.equal(format({},manual),manual);
});
test('ticket de delivery omite también la estimación de envío',()=>{
 for(const shippingPending of [true,false]){const q={...quote,shippingPending,shipping:15000,total:37500};assert.doesNotMatch(format({retailCart:q},cart.detail(q)),/ESTIMADO|envío|37\.500|CARNE MINORISTA/);}
});
