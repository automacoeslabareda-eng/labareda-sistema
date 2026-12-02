/**
 * Resolucao de assets do site em rotas profundas (/shop/ etc.).
 *
 * Bug: o rewrite catch-all do vercel.json entrega index.html para qualquer
 * caminho sem arquivo fisico. Com caminhos relativos (src="app.js"), em
 * /shop/ o navegador pedia /shop/app.js e recebia HTML 200 -> catalogo nao
 * carregava. Estes testes simulam o roteamento do Vercel (filesystem
 * primeiro, depois os rewrites lidos do proprio src/vercel.json) e
 * verificam que todo asset referenciado no index.html resolve para o
 * arquivo real, em /shop/ e na home (regressao), incluindo o menu mobile.
 *
 *   node --test tests/rotas-assets.test.js
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', 'src');
const INDEX = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
const VERCEL = JSON.parse(fs.readFileSync(path.join(SRC, 'vercel.json'), 'utf8'));

const TIPOS = {
  '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.pdf': 'application/pdf', '.otf': 'font/otf', '.ttf': 'font/ttf',
};

/* Converte o "source" do Vercel (path-to-regexp com grupo regex) em RegExp. */
function regraParaRegExp(source) {
  return new RegExp('^' + source + '$');
}

/* Simula o roteamento do Vercel: arquivo estatico existente vence; senao, rewrites. */
function resolverVercel(pathname) {
  const rel = decodeURIComponent(pathname).replace(/^\/+/, '');
  const arquivo = path.join(SRC, rel);
  if (rel && arquivo.startsWith(SRC) && fs.existsSync(arquivo) && fs.statSync(arquivo).isFile()) {
    return arquivo;
  }
  for (const r of VERCEL.rewrites || []) {
    if (regraParaRegExp(r.source).test(pathname)) return path.join(SRC, r.destination);
  }
  return null;
}

function servidor() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const { pathname } = new URL(req.url, 'http://localhost');
      const arquivo = resolverVercel(pathname);
      if (!arquivo) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': TIPOS[path.extname(arquivo)] || 'application/octet-stream' });
      res.end(fs.readFileSync(arquivo));
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

/* Referencias locais estaticas do index.html (ignora externas, ancoras e data:). */
function referenciasLocais(html) {
  const refs = new Set();
  const re = /\s(?:src|href)="([^"]+)"/g;
  let m;
  while ((m = re.exec(html))) {
    const v = m[1];
    if (/^(https?:|mailto:|tel:|data:|#|javascript:)/i.test(v)) continue;
    refs.add(v);
  }
  return [...refs];
}

const ROTAS = ['/', '/shop/', '/shop', '/journal/', '/qualquer/rota/profunda/'];

let srv, base;
test.before(async () => { srv = await servidor(); base = 'http://127.0.0.1:' + srv.address().port; });
test.after(() => srv.close());

test('simulador reproduz o cenario de producao: /shop/ e rota desconhecida entregam index.html', async () => {
  for (const rota of ['/shop/', '/shop/app.js']) {
    const r = await fetch(base + rota);
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type'), /text\/html/, rota);
  }
  const js = await fetch(base + '/app.js');
  assert.match(js.headers.get('content-type'), /javascript/);
});

test('index.html nao usa caminhos relativos ao documento para assets locais', () => {
  const relativos = referenciasLocais(INDEX).filter((v) => !v.startsWith('/'));
  assert.deepEqual(relativos, [], 'referencias relativas quebram em /shop/: ' + relativos.join(', '));
});

for (const rota of ROTAS) {
  test('em ' + rota + ' todo asset local resolve para o arquivo real (nao para index.html)', async () => {
    const html = await (await fetch(base + rota)).text();
    assert.equal(html, INDEX, rota + ' deve servir o index.html');
    for (const ref of referenciasLocais(html)) {
      const url = new URL(ref, base + rota);
      const esperado = path.join(SRC, decodeURIComponent(url.pathname).replace(/^\/+/, ''));
      assert.ok(fs.existsSync(esperado), ref + ' em ' + rota + ' aponta para ' + url.pathname + ' (inexistente)');
      const r = await fetch(url);
      assert.equal(r.status, 200, ref);
      const tipo = r.headers.get('content-type');
      assert.equal(tipo, TIPOS[path.extname(esperado)] || 'application/octet-stream', ref + ' em ' + rota + ' veio como ' + tipo);
    }
  });
}

test('em /shop/ o app.js carregado e o JavaScript real (catalogo)', async () => {
  const html = await (await fetch(base + '/shop/')).text();
  const src = html.match(/<script src="([^"]+app\.js)"/)[1];
  const r = await fetch(new URL(src, base + '/shop/'));
  assert.match(r.headers.get('content-type'), /javascript/);
  assert.equal(await r.text(), fs.readFileSync(path.join(SRC, 'app.js'), 'utf8'));
});

test('url() dos CSS resolvem para arquivos existentes (relativos ao proprio CSS)', () => {
  for (const css of ['style.css', 'identidade-visual.css']) {
    const conteudo = fs.readFileSync(path.join(SRC, css), 'utf8');
    const re = /url\(\s*['"]?([^'")]+)['"]?\s*\)/g;
    let m;
    while ((m = re.exec(conteudo))) {
      const v = m[1];
      if (/^(data:|https?:|#)/.test(v)) continue;
      const alvo = new URL(v, 'http://x/' + css).pathname;
      assert.ok(fs.existsSync(path.join(SRC, alvo)), css + ': ' + v + ' -> ' + alvo);
    }
  }
});

test('link do card do Journal em app.js e absoluto (em /shop/ nao vira /shop/journal.html)', () => {
  const APP = fs.readFileSync(path.join(SRC, 'app.js'), 'utf8');
  const links = APP.match(/['"]\/?journal\.html\?slug=/g) || [];
  assert.ok(links.length > 0, 'link journal.html?slug= nao encontrado em app.js');
  for (const l of links) assert.ok(l.slice(1).startsWith('/'), 'link relativo: ' + l);
  assert.ok(fs.existsSync(path.join(SRC, 'journal.html')), 'src/journal.html deve existir');
  assert.equal(resolverVercel(new URL('/journal.html?slug=x', 'http://x/shop/').pathname), path.join(SRC, 'journal.html'));
  assert.equal(new URL('journal.html?slug=x', 'http://x/shop/').pathname, '/shop/journal.html', 'sanidade: relativo quebraria');
  assert.equal(resolverVercel('/shop/journal.html'), path.join(SRC, 'index.html'), 'sanidade: /shop/journal.html cai na home');
});

test('regressao home/mobile: ancoras de navegacao continuam hash-only e sem <base>', () => {
  assert.doesNotMatch(INDEX, /<base\s/i, '<base> mudaria o comportamento dos links #ancora');
  assert.match(INDEX, /<meta name="viewport"[^>]*width=device-width/);
  assert.match(INDEX, /<a href="#shop" class="nav-link"/);
  assert.match(INDEX, /<a href="#shop" class="mobile-nav-link"/);
  const mobile = INDEX.match(/class="mobile-nav-link"/g) || [];
  assert.ok(mobile.length > 0);
});
