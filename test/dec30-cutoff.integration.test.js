require('../test-support/authenticated-server.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

test('solo el 30/12/2026, retiro y delivery cierran a las 8 de Buenos Aires', async t => {
  const RealDate = Date;
  let now = '2026-12-30T10:59:59Z';
  global.Date = class extends RealDate {
    constructor(...args) { super(...(args.length ? args : [now])); }
  };
  t.after(() => { global.Date = RealDate; });
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dec30-cutoff-'));
  t.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));
  process.env.DATA_DIR = dataDir;
  process.env.PORT = '0';
  const { server, startServer, publicOrderDatePolicy } = require('../server');
  await startServer();
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const submit = (deliveryType, saleType, prepDate = '2026-12-30') => fetch(base + '/api/public-orders', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customer: 'Prueba', phone: '1140000000', detail: 'Pedido de prueba',
      address: 'Direccion de prueba', deliveryType, saleType, prepDate })
  });
  const source = fs.readFileSync(path.join(__dirname, '../public/cliente.js'), 'utf8');
  const policyCode = source.slice(source.indexOf('function localDatePolicy()'), source.indexOf('function applyDatePolicy('));
  const scheduleCode = source.slice(source.indexOf('function fulfillmentSchedule('), source.indexOf('function showSuccess('));
  for (const timestamp of ['2026-12-29T11:00:00Z', '2026-12-30T02:59:59Z', '2026-12-30T10:59:59Z', '2026-12-30T11:00:00Z', '2026-12-31T03:00:00Z', '2026-12-31T11:00:00Z', '2027-01-02T11:00:00Z']) {
    now = timestamp;
    for (const type of ['RETIRO', 'DELIVERY']) {
      const context = vm.createContext({ Date, Intl, deliveryType: { value: type }, isCabaDelivery: () => false,
        addDays: (value, days) => { const d = new RealDate(value + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); },
        nextWorkingDate: value => { const d = new RealDate(value + 'T12:00:00Z'); if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); }
      });
      const local = vm.runInContext(policyCode + ';localDatePolicy()', context);
      const policy = publicOrderDatePolicy(type, new Date());
      assert.deepEqual(JSON.parse(JSON.stringify(local)), policy);
      const exceptional = policy.today === '2026-12-30';
      const newPickupSchedule = policy.today >= '2027-01-02' && type === 'RETIRO';
      assert.equal(policy.cutoffHour, exceptional ? 8 : newPickupSchedule ? 11 : 10);
      vm.runInContext(scheduleCode, context);
      const schedule = vm.runInContext(`fulfillmentSchedule('${type}', 'REGULAR')`, context);
      if (exceptional) {
        assert.match(schedule, /Solo hoy, 30\/12\/2026.*8:00/);
        assert.doesNotMatch(schedule, /10:00/);
      } else assert.doesNotMatch(schedule, /Solo hoy/);
    }
  }
  for (const deliveryType of ['RETIRO', 'DELIVERY']) {
    for (const saleType of ['Minorista', 'Mayorista']) {
      now = '2026-12-30T10:59:59Z';
      const accepted = await submit(deliveryType, saleType);
      assert.equal(accepted.status, 201, await accepted.text());
      now = '2026-12-30T11:00:00Z';
      const rejected = await submit(deliveryType, saleType);
      assert.equal(rejected.status, 400);
      const body = await rejected.json();
      assert.equal(body.cutoffHour, 8);
      assert.match(body.error, /cerraron a las 8:00/);
      assert.equal((await submit(deliveryType, saleType, '2027-01-02')).status, 201);
    }
  }
});
