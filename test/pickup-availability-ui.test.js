const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

test('Delivery permite elegir, guardar y mostrar la restricción de retiro', async t => {
  const root = path.join(__dirname, '../public');
  const dom = new JSDOM(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), { runScripts: 'outside-only' });
  t.after(() => dom.window.close());
  const w = dom.window;
  const source = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const functions = ['renderAvailability', 'loadAvailability', 'saveAvailability', 'deleteAvailability', 'formatDate', 'escapeHtml'].map(name => {
    const start = source.search(new RegExp(`(?:async )?function ${name}\\(`));
    return source.slice(start, source.indexOf('\n}', start) + 2);
  }).join('\n');
  let saved;
  const records = [];
  w.fetch = async (url, options = {}) => {
    if (options.method === 'POST') {
      saved = { id: `date-${records.length}`, ...JSON.parse(options.body) };
      records.push(saved);
    }
    return { ok: true, json: async () => options.method === 'POST' ? saved : records };
  };
  const ids = ['availabilityDate', 'availabilityType', 'availabilityNote', 'availabilityMessage', 'availabilityList'];
  w.eval(`const state = { availability: [] };
    const els = Object.fromEntries(${JSON.stringify(ids)}.map(id => [id, document.getElementById(id)]));
    ${functions}
    window.saveAvailability = saveAvailability;`);
  const el = id => w.document.getElementById(id);
  el('availabilityType').value = 'NO_PICKUP';
  assert.equal(el('availabilityType').selectedOptions[0].textContent, 'Sin toma de pedidos para retiro');
  el('availabilityDate').value = '2026-12-22';
  el('availabilityNote').value = 'Cupo completo <b>retiro</b>';
  await w.saveAvailability({ preventDefault() {} });
  assert.equal(saved.type, 'NO_PICKUP');
  assert.equal(saved.date, '2026-12-22');
  assert.equal(el('availabilityList').querySelector('.availability-badge').textContent, 'Sin toma de pedidos para retiro');
  assert.equal(el('availabilityList').querySelector('p').textContent, saved.note);
  assert.equal(el('availabilityList').querySelector('b'), null);
  assert.match(el('availabilityMessage').textContent, /Fecha guardada/);
  el('availabilityType').value = 'NO_DELIVERY';
  await w.saveAvailability({ preventDefault() {} });
  assert.equal(saved.date, '2026-12-22');
  assert.deepEqual(Array.from(el('availabilityList').querySelectorAll('.availability-badge'), node => node.textContent), [
    'Sin toma de pedidos para retiro', 'Sin delivery'
  ]);
  assert.equal(el('availabilityList').querySelectorAll('button').length, 2);
});
