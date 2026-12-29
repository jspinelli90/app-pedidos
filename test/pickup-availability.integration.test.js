require('../test-support/authenticated-server.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

test('retiro y delivery se bloquean juntos por fecha y cada restricción se elimina por separado', async t => {
  const RealDate = Date;
  let now = '2026-12-21T12:00:00Z';
  global.Date = class extends RealDate {
    constructor(...args) { super(...(args.length ? args : [now])); }
  };
  t.after(() => { global.Date = RealDate; });
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pickup-availability-'));
  t.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));
  process.env.DATA_DIR = dataDir;
  process.env.PORT = '0';
  const { server, startServer } = require('../server');
  await startServer();
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (route, payload) => fetch(base + route, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
  });
  const submit = payload => post('/api/public-orders', {
    customer: 'Prueba', phone: '1140000000', detail: 'Pedido de prueba',
    address: 'Direccion de prueba', prepDate: '2026-12-22', ...payload
  });
  const policy = async type => (await fetch(`${base}/api/public-order-policy?deliveryType=${type}`)).json();
  const save = async (type, date = '2026-12-22') => {
    const response = await post('/api/order-availability', { date, type, note: 'Cupo de retiro completo' });
    assert.ok(response.ok);
    const item = await response.json();
    assert.equal(item.type, type);
    return item;
  };

  const exception = await save('NO_PICKUP');
  const records = await (await fetch(base + '/api/order-availability')).json();
  assert.equal(records.find(item => item.id === exception.id).type, 'NO_PICKUP');
  assert.ok((await policy('RETIRO')).unavailableDates.some(item => item.type === 'NO_PICKUP'));
  assert.equal((await policy('DELIVERY')).unavailableDates.length, 0);
  for (const saleType of ['Minorista', 'Mayorista']) {
    const blocked = await submit({ deliveryType: 'RETIRO', saleType });
    assert.equal(blocked.status, 400);
    assert.match((await blocked.json()).error, /No se tomaran pedidos para retiro.*Cupo de retiro completo/);
    const delivery = await submit({ deliveryType: 'DELIVERY', saleType });
    assert.equal(delivery.status, 201, await delivery.text());
  }

  const deliveryException = await save('NO_DELIVERY');
  assert.notEqual(deliveryException.id, exception.id);
  assert.equal((await save('NO_DELIVERY')).id, deliveryException.id);
  const combined = await (await fetch(base + '/api/order-availability')).json();
  assert.equal(combined.length, 2);
  const stored = JSON.parse(fs.readFileSync(path.join(dataDir, 'order-availability.json'), 'utf8'));
  assert.deepEqual(stored.map(item => item.type).sort(), ['NO_DELIVERY', 'NO_PICKUP']);
  assert.equal((await policy('RETIRO')).unavailableDates[0].type, 'NO_PICKUP');
  assert.equal((await policy('DELIVERY')).unavailableDates[0].type, 'NO_DELIVERY');
  for (const saleType of ['Minorista', 'Mayorista']) {
    for (const deliveryType of ['RETIRO', 'DELIVERY']) {
      assert.equal((await submit({ deliveryType, saleType })).status, 400);
    }
  }

  assert.ok((await fetch(`${base}/api/order-availability/${exception.id}`, { method: 'DELETE' })).ok);
  assert.equal((await policy('RETIRO')).unavailableDates.length, 0);
  assert.equal((await submit({ deliveryType: 'RETIRO' })).status, 201);
  assert.equal((await submit({ deliveryType: 'DELIVERY' })).status, 400);

  const pickupAgain = await save('NO_PICKUP');
  assert.ok((await fetch(`${base}/api/order-availability/${deliveryException.id}`, { method: 'DELETE' })).ok);
  assert.equal((await policy('DELIVERY')).unavailableDates.length, 0);
  assert.equal((await submit({ deliveryType: 'DELIVERY' })).status, 201);
  assert.equal((await submit({ deliveryType: 'RETIRO' })).status, 400);

  const closed = await save('CLOSED');
  for (const deliveryType of ['RETIRO', 'DELIVERY']) {
    assert.equal((await submit({ deliveryType })).status, 400);
  }
  assert.ok((await fetch(`${base}/api/order-availability/${closed.id}`, { method: 'DELETE' })).ok);
  assert.equal((await submit({ deliveryType: 'RETIRO' })).status, 400);
  assert.equal((await submit({ deliveryType: 'DELIVERY' })).status, 201);
  await fetch(`${base}/api/order-availability/${pickupAgain.id}`, { method: 'DELETE' });
  assert.equal((await submit({ deliveryType: 'RETIRO' })).status, 201);

  const today = await save('NO_PICKUP', '2026-12-21');
  assert.equal((await policy('RETIRO')).minDate, '2026-12-22');
  assert.equal((await policy('DELIVERY')).minDate, '2026-12-21');
  await fetch(`${base}/api/order-availability/${today.id}`, { method: 'DELETE' });
  now = '2026-12-21T12:59:59Z';
  for (const saleType of ['Minorista', 'Mayorista']) {
    assert.equal((await submit({ deliveryType: 'RETIRO', prepDate: '2026-12-21', saleType })).status, 201);
  }
  now = '2026-12-21T13:00:00Z';
  for (const saleType of ['Minorista', 'Mayorista']) {
    const blocked = await submit({ deliveryType: 'RETIRO', prepDate: '2026-12-21', saleType });
    assert.equal(blocked.status, 400);
    const body = await blocked.json();
    assert.equal(body.cutoffHour, 10);
    assert.match(body.error, /cerraron a las 10:00/);
    assert.equal((await submit({ deliveryType: 'RETIRO', saleType })).status, 201);
  }
});
