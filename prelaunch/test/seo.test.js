import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const homepage=read('public/index.html');
const headers=read('public/_headers');
const robots=read('public/robots.txt');

test('only the approved apex root becomes indexable; retain the default header',()=>{
 assert.doesNotMatch(homepage,/<meta\s+name="robots"[^>]*noindex/i);
 assert.match(homepage,/<link rel="canonical" href="https:\/\/premailcheck\.com\/">/);
 assert.match(headers,/^\/\*\s*\n\s+X-Robots-Tag: noindex, nofollow, noarchive/m);
 assert.deepEqual(headers.match(/^https:\/\/[^\n]+\n\s+! X-Robots-Tag$/gm),
  ['https://premailcheck.com/\n  ! X-Robots-Tag']);
 assert.equal((headers.match(/! X-Robots-Tag/g)||[]).length,1);
 assert.match(headers,/Content-Security-Policy: default-src 'none'/);
 for(const path of ['privacy','check-your-inbox','confirm-boarding','unsubscribe','boarding-confirmed','unsubscribed']){
  assert.match(read('public/'+path+'/index.html'),/<meta name="robots" content="noindex,nofollow,noarchive">/);
  if(path!=='privacy') assert.ok(headers.includes('/'+path+'/*\n  Cache-Control: no-store'));
 }
});

test('named search crawlers can discover the teaser and assets; training crawlers remain blocked',()=>{
 const groups=robots.split(/\n\s*\n/).filter(group=>group.includes('User-agent:'));
 const search=groups.find(g=>g.includes('User-agent: Googlebot'));
 assert.ok(search.includes('User-agent: Bingbot'));
 assert.equal(search.split('\n').some(line=>line==='Disallow: /'),false);
 for(const path of ['/api/','/check-your-inbox','/confirm-boarding','/unsubscribe','/boarding-confirmed','/unsubscribed'])
  assert.ok(search.includes('Disallow: '+path));
 const fallback=groups.find(g=>g.includes('User-agent: *'));
 assert.match(fallback,/User-agent: \*\nDisallow: \/(?:\n|$)/);
 assert.doesNotMatch(robots,/User-agent: (?:GPTBot|ClaudeBot|CCBot|Google-Extended)/i);
 assert.match(robots,/^Sitemap: https:\/\/premailcheck\.com\/sitemap\.xml$/m);
});

test('sitemap lists only the canonical teaser and a real static 404 exists',()=>{
 const sitemap=read('public/sitemap.xml');
 assert.match(sitemap,/^<\?xml version="1\.0" encoding="UTF-8"\?>/);
 assert.match(sitemap,/<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
 assert.deepEqual([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]),['https://premailcheck.com/']);
 const notFound=read('public/404.html');
 assert.match(notFound,/<h1>Page not found<\/h1>/);
 assert.match(notFound,/<meta name="robots" content="noindex,nofollow,noarchive">/);
 assert.match(notFound,/<a[^>]*href="\/">Return to PreMailCheck<\/a>/);
});

test('teaser metadata uses only the canonical site and existing brand assets',()=>{
 for(const marker of ['name="description"','property="og:title"','property="og:description"','property="og:image"','name="twitter:card"','name="twitter:image"'])
  assert.ok(homepage.includes(marker),marker);
 assert.match(homepage,/property="og:url" content="https:\/\/premailcheck\.com\//);
 assert.match(homepage,/property="og:image" content="https:\/\/premailcheck\.com\/email-assets\/runway-v2\.png"/);
 assert.match(homepage,/name="twitter:card" content="summary_large_image"/);
 const schema=JSON.parse(homepage.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 assert.equal(schema['@context'],'https://schema.org');
 assert.deepEqual(schema['@graph'].map(e=>e['@type']),['Organization','WebSite']);
 for(const entity of schema['@graph']){
  assert.equal(entity.name,'PreMailCheck');assert.equal(entity.url,'https://premailcheck.com/');
 }
 assert.equal(schema['@graph'][0].logo,'https://premailcheck.com/email-assets/logo-v2.png');
 assert.match(homepage,/<h1>Great things take preparation\.<\/h1>/);
});
