import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const indexed = ['index.html', 'fees.html', 'listing-guide.html', 'how-to-spot-a-fake-pokemon-card.html', 'pokemon-card-numbers-explained.html', 'sar-sir-ar-difference.html', 'privacy.html', 'terms.html', 'refund.html', 'support.html'];
const publicPages = [...indexed, 'card-worlds.html', 'collection-preview.html', 'packs-live-preview.html', 'marketplace.html'];
const privatePages = ['admin.html', 'join.html', 'reset-password.html', 'seller-center.html', 'partner-center.html', 'home-preview.html', 'local-support-test.html'];
const config = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
assert.equal(config.git.deploymentEnabled['draft/txv-traffic-recovery-20261213'], false);
assert.equal(Object.keys(config.git.deploymentEnabled).length, 1, 'No other branch deployment policy changes');
assert.equal(config.redirects, undefined, 'No production domain redirects');
assert.equal(config.rewrites, undefined, 'No fake intake rewrite');
const sitemap = fs.readFileSync('sitemap.xml', 'utf8');
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
assert.equal(new Set(urls).size, indexed.length);
assert.equal(urls.length, indexed.length);
for (const file of publicPages) {
  const html = fs.readFileSync(file, 'utf8');
  assert.equal((html.match(/<script defer src="\/txv-analytics.js"><\/script>/g) || []).length, 1, file);
  assert.ok(!html.includes('/_vercel/insights/script.js'), `${file}: no unguarded intake`);
  const canonical = `https://trixovel.com/${file === 'index.html' ? '' : file}`;
  assert.equal((html.match(/rel="canonical"/g) || []).length, 1);
  assert.ok(html.includes(`rel="canonical" href="${canonical}"`));
  if (indexed.includes(file)) {
    assert.ok(html.includes('<meta name="robots" content="index,follow">'), file);
    assert.ok(urls.includes(canonical));
    assert.ok(html.includes('aria-label="Collector resources"'), file);
  } else {
    assert.ok(html.includes('content="noindex,nofollow"'), file);
    assert.ok(!urls.includes(canonical));
  }
  const policy = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];
  if (policy) {
    for (const directive of ['script-src', 'connect-src']) {
      const values = policy.split(';').map(x => x.trim().split(/\s+/)).find(x => x[0] === directive);
      assert.ok(values?.includes("'self'"), `${file}: ${directive} permits same-origin intake`);
    }
  }
  for (const [, href] of html.matchAll(/<a\b[^>]*href="(\/[^"]*)"/g)) {
    const path = href.split(/[?#]/)[0];
    assert.ok(fs.existsSync(path === '/' ? 'index.html' : path.slice(1)), `${file}: broken local link ${href}`);
  }
}
for (const file of privatePages) {
  const html = fs.readFileSync(file, 'utf8');
  assert.ok(html.includes('content="noindex,nofollow"'), file);
  assert.ok(!html.includes('txv-analytics.js'), file);
}
console.log('PASS: 14 public integrations, 10 indexable canonicals/sitemap URLs, local links, CSP, private exclusions and deployment guard');

const source = fs.readFileSync('txv-analytics.js', 'utf8');
assert.ok(source.includes('const COLLECTION_APPROVED = false;'));
function run({ approved = false, href = 'https://trixovel.com/', duplicate = false } = {}) {
  const scripts = [], calls = [];
  const window = {};
  const document = {
    querySelector: () => duplicate ? {} : null,
    createElement: () => ({ setAttribute(key, value) { this[key] = value; } }),
    head: { append: script => scripts.push(script) },
  };
  const context = { window, document, location: new URL(href), URL, console };
  vm.runInNewContext(approved ? source.replace('const COLLECTION_APPROVED = false;', 'const COLLECTION_APPROVED = true;') : source, context);
  if (window.vaq) for (const args of window.vaq) calls.push([...args]);
  return { scripts, calls };
}
assert.equal(run().scripts.length, 0, 'Default must not load paid collector');
for (const href of ['http://trixovel.com/', 'https://preview.vercel.app/', 'https://trixovel.com.evil.invalid/', 'https://trixovel.com/join.html', 'https://trixovel.com/admin.html', 'https://trixovel.com/reset-password.html', 'https://trixovel.com/?code=secret', 'https://trixovel.com/?token_hash=secret', 'https://trixovel.com/#access_token=secret']) {
  assert.equal(run({ approved: true, href }).scripts.length, 0, href);
}
assert.equal(run({ approved: true, duplicate: true }).scripts.length, 0);
for (const host of ['trixovel.com', 'cardora-rose.vercel.app']) {
  for (const file of publicPages) {
    const result = run({ approved: true, href: `https://${host}/${file === 'index.html' ? '' : file}` });
    assert.equal(result.scripts.length, 1);
    assert.equal(result.scripts[0].src, '/_vercel/insights/script.js');
    assert.equal(result.calls[0][0], 'beforeSend');
  }
}
const filter = run({ approved: true }).calls[0][1];
assert.equal(filter({ type: 'event', url: 'https://trixovel.com/' }), null);
assert.equal(filter({ type: 'pageview', url: 'https://trixovel.com/join.html?token=x' }), null);
assert.equal(filter({ type: 'pageview', url: 'https://evil.invalid/' }), null);
assert.equal(filter({ type: 'pageview', url: 'not a url' }), null);
assert.equal(filter({ type: 'pageview', url: 'https://trixovel.com/index.html?email=private#private' }).url, 'https://trixovel.com/');
assert.equal(filter({ type: 'pageview', url: 'https://cardora-rose.vercel.app/fees.html?q=private' }).url, 'https://cardora-rose.vercel.app/fees.html');
assert.ok(!/fetch\(|sendBeacon|localStorage|cookie/.test(source), 'No direct network collection or browser storage');
console.log('PASS: RM0 default, both public hosts, preview/auth/callback exclusions, deduplication, query/hash redaction and no custom events (offline VM only)');
