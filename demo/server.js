/**
 * Standalone demo server: serves the static demo of the cross-sell feature
 * and mocks the Shopify AJAX Cart API endpoints the section uses.
 * (GET /cart.js, POST /cart/add.js, POST /cart/clear.js)
 *
 * Run: node demo/server.js  →  http://localhost:8787/demo/
 *
 * With this running you can click through the whole feature — including the
 * "main already in cart" behavior — exactly as it behaves inside a theme.
 */
'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.env.PORT) || 8787;
const ROOT = __dirname;
const PARENT = path.join(ROOT, '..');

// --- Fake catalog (mirrors the client brief: main + one complement) ---------
const VARIANTS = {
  1111: { id: 1111, title: 'Featherlight Down Duvet — Double', price: 12900, available: true, product: 'Featherlight Down Duvet' },
  2222: { id: 2222, title: 'Duvet Clip Set — White', price: 1900, available: true, product: 'Duvet Clip Set' },
  2223: { id: 2223, title: 'Duvet Clip Set — Black', price: 1900, available: true, product: 'Duvet Clip Set' },
  2224: { id: 2224, title: 'Duvet Clip Set — Sage', price: 2100, available: false, product: 'Duvet Clip Set' },
};

// --- In-memory cart, starts with the main product already added so you can
//     verify the "adds only the complement" path on the very first click. ----
let cart = {
  items: [{ variant_id: 1111, product_title: 'Featherlight Down Duvet', variant_title: 'Double', quantity: 1, price: 12900 }],
};
let nextLineId = 2;

function cartTotals() {
  return {
    ...cart,
    token: 'demo-token',
    note: null,
    total_price: cart.items.reduce((sum, i) => sum + i.price * i.quantity, 0),
    item_count: cart.items.reduce((sum, i) => sum + i.quantity, 0),
  };
}

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload),
    'Access-Control-Allow-Origin': '*',
  });
  res.end(payload);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1e6) reject(new Error('body too large'));
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

function handleApi(req, res) {
  if (req.method === 'GET' && req.url === '/cart.js') {
    return json(res, 200, cartTotals());
  }

  if (req.method === 'POST' && req.url === '/cart/clear.js') {
    cart.items = []; // real Shopify endpoint, used by the demo's reset button
    return json(res, 200, cartTotals());
  }

  if (req.method === 'POST' && req.url === '/cart/add.js') {
    return readBody(req)
      .then((body) => {
        const parsed = JSON.parse(body || '{}');
        const items = parsed.items || (parsed.id ? [parsed] : []);

        const added = [];
        for (const item of items) {
          const variant = VARIANTS[item.id];
          if (!variant) return json(res, 404, { status: 404, message: 'Cart Error: variant not found' });
          if (!variant.available) return json(res, 422, { status: 422, message: 'Cart Error: all items are sold out' });

          const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
          const existing = cart.items.find((i) => i.variant_id === variant.id);
          if (existing) {
            existing.quantity += quantity; // add.js merges into the same line
          } else {
            cart.items.push({
              id: nextLineId++,
              variant_id: variant.id,
              product_title: variant.product,
              variant_title: variant.title.split(' — ')[1] || variant.title,
              quantity,
              price: variant.price,
            });
          }
          added.push(variant);
        }
        return json(res, 200, { items: added });
      })
      .catch((err) => json(res, 400, { status: 400, message: String(err.message || err) }));
  }

  return json(res, 404, { status: 404, message: 'Not found' });
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.png': 'image/png',
};

function serveFile(res, absPath) {
  fs.readFile(absPath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Not found');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(absPath)] || 'application/octet-stream' });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];

  // Mocked Shopify AJAX Cart API
  if (url === '/cart.js' || url === '/cart/add.js' || url === '/cart/clear.js') return handleApi(req, res);

  // The demo shares the REAL theme assets — same code, different transport.
  if (url.startsWith('/assets/')) {
    return serveFile(res, path.join(PARENT, 'assets', path.basename(url)));
  }
  if (url === '/demo/' || url === '/demo' || url === '/demo/index.html') {
    return serveFile(res, path.join(ROOT, 'index.html'));
  }
  if (url.startsWith('/demo/')) {
    return serveFile(res, path.join(ROOT, path.basename(url)));
  }
  if (url === '/' || url === '/index.html') {
    res.writeHead(302, { Location: '/demo/' });
    return res.end();
  }
  serveFile(res, path.join(ROOT, path.basename(url) || 'index.html'));
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Demo running:  http://localhost:${PORT}/demo/`);
  console.log(`Cart starts with the main duvet pre-added — first "Add both" click adds ONLY the clips.`);
  console.log(`API endpoints mocked: GET /cart.js · POST /cart/add.js`);
});
