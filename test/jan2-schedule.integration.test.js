require('../test-support/authenticated-server.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

test('desde el 2/1/2027, lunes a sábado: retiro hasta las 11 y delivery hasta las 10', async t => {
  const RealDate = Date;
  let now = '2027-01-02T13:59:59Z';
  global.Date = class extends RealDate {
    constructor(...args) { super(...(args.length ? args : [now])); }
  };
  t.after(() => { global.Date = RealDate; });
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jan2-schedule-'));
  t.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));
  process.env.DATA_DIR = dataDir;
  process.env.PORT = '0';
  const { server, startServer, publicOrderDatePolicy } = require('../server');
  await startServer();
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const source = fs.readFileSync(path.join(__dirname, '../public/cliente.js'), 'utf8');
  const policyCode = source.slice(source.indexOf('function localDatePolicy()'), source.indexOf('function applyDatePolicy('));
  const scheduleCode = source.slice(source.indexOf('function fulfillmentSchedule('), source.indexOf('function showSuccess('));
  for (const day of ['2027-01-02', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09']) {
    for (const [type, before, at, cutoff] of [['RETIRO', '13:59:59', '14:00:00', 11], ['DELIVERY', '12:59:59', '13:00:00', 10]]) {
      for (const [time, closed] of [[before, false], [at, true]]) {
        now = `${day}T${time}Z`;
        const policy = publicOrderDatePolicy(type, new Date());
        assert.equal(policy.cutoffHour, cutoff);
        assert.equal(policy.afterCutoff, closed);
        assert.equal(policy.minDate === day, !closed);
        const context = vm.createContext({ Date, Intl, deliveryType: { value: type }, isCabaDelivery: () => false,
          addDays: (value, days) => { const d = new RealDate(value + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); },
          nextWorkingDate: value => { const d = new RealDate(value + 'T12:00:00Z'); if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); }
        });
        const local = vm.runInContext(policyCode + ';localDatePolicy()', context);
        assert.deepEqual(JSON.parse(JSON.stringify(local)), policy);
        vm.runInContext(scheduleCode, context);
        assert.match(vm.runInContext(`fulfillmentSchedule('${type}', 'REGULAR')`, context), new RegExp(`De lunes a sábados.*${cutoff}:00`));
        for (const saleType of ['Minorista', 'Mayorista']) {
          const response = await fetch(base + '/api/public-orders', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ customer: 'Prueba', phone: '1140000000', detail: 'Pedido de prueba', address: 'Direccion de prueba',
              deliveryType: type, saleType, prepDate: day })
          });
          assert.equal(response.status, closed ? 400 : 201, await response.text());
        }
      }
    }
  }
  assert.equal(publicOrderDatePolicy('RETIRO', new RealDate('2027-01-02T02:59:59Z')).cutoffHour, 10);
  assert.equal(publicOrderDatePolicy('RETIRO', new RealDate('2027-01-02T03:00:00Z')).cutoffHour, 11);
  assert.equal(publicOrderDatePolicy('RETIRO', new RealDate('2027-01-03T12:00:00Z')).minDate, '2027-01-04');
  assert.equal(publicOrderDatePolicy('DELIVERY', new RealDate('2027-01-08T13:00:00Z'), 'CABA_VIERNES').minDate, '2027-01-15');
});
