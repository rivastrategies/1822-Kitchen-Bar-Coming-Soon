from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
import json

ROOT = Path(__file__).resolve().parents[1]
class Page(HTMLParser):
    def __init__(self, path):
        super().__init__(); self.path=path; self.tags=[]; self.ids=[]; self.h1=0
    def handle_starttag(self, tag, attrs):
        attrs=dict(attrs); self.tags.append((tag,attrs))
        if tag=='h1': self.h1+=1
        if 'id' in attrs: self.ids.append(attrs['id'])

PAGES = ['index.html','careers/index.html','reviews/index.html','press/index.html','404.html','privacy-policy/index.html','terms/index.html','accessibility/index.html']
for filename in PAGES:
    path=ROOT/filename; html=path.read_text(); p=Page(path); p.feed(html)
    assert p.h1==1, filename
    assert len(p.ids)==len(set(p.ids)), 'Duplicate IDs'
    assert 'Built By Riva Strategies' in html and 'https://rivastrategies.com' in html
    assert 'https://kiershcateringevents.com/' in html
    assert 'target="_blank" rel="noopener noreferrer"' in html
    riva = [(t, a) for t, a in p.tags if t == 'a' and 'rivastrategies.com' in a.get('href', '')]
    assert riva, filename
    for _, a in riva:
        rel = set(a.get('rel', '').split())
        assert {'nofollow', 'noopener', 'noreferrer'} <= rel, (filename, a.get('rel'))
        assert a.get('target') == '_blank', filename
    assert any(t=='meta' and a.get('name')=='viewport' for t,a in p.tags)
    assert html.count('<main') == 1, filename
    assert 'lang="en"' in html, filename
    assert 'Skip To Main Content' in html, filename
    assert 'data-cookie-settings' in html, filename
    assert '/consent.js' in html, filename
    assert '/privacy-policy/' in html and '/terms/' in html and '/accessibility/' in html, filename
    assert 'Privacy Policy' in html and 'Terms Of Service' in html and 'Accessibility Statement' in html and 'Cookie Settings' in html, filename
    for tag,a in p.tags:
        if tag=='img': assert a.get('alt') and a.get('width') and a.get('height')
        for key in ['src','href']:
            value=a.get(key,''); u=urlsplit(value)
            if not value or u.scheme or u.netloc: continue
            if u.path:
                target=ROOT/u.path.lstrip('/') if u.path.startswith('/') else path.parent/u.path
                if u.path.endswith('/'): target=target/'index.html'
                assert target.exists(), (filename,value)
            elif u.fragment: assert u.fragment in p.ids, (filename,value)
    print('PASS:',filename,'headings, assets, local links and footer')
live = "mode: 'live'" in (ROOT/'site-config.js').read_text()
if live:
    assert 'index, follow, max-image-preview:large' in (ROOT/'careers/index.html').read_text()
    assert 'noindex' not in (ROOT/'careers/index.html').read_text()
    assert '/careers/' in (ROOT/'sitemap.xml').read_text()
    assert 'Send test application' not in (ROOT/'careers/index.html').read_text()
else:
    assert "mode: 'draft'" in (ROOT/'site-config.js').read_text()
    assert 'noindex, nofollow' in (ROOT/'careers/index.html').read_text()
    assert '/careers/' not in (ROOT/'sitemap.xml').read_text()
assert 'JobPosting' not in (ROOT/'careers/index.html').read_text()
assert 'localStorage' not in (ROOT/'careers/careers.js').read_text()
print('PASS: indexing/sitemap match release mode; no invented JobPosting schema; no browser storage for applicant data')

FORBIDDEN = (
    'tracker.metricool.com/resources/be.js',
    'googletagmanager.com/gtag/js',
    'google-analytics.com/analytics.js',
    'connect.facebook.net',
    'clarity.ms',
    'hotjar.com',
    'snap.licdn.com',
    'ct.pinterest.com',
    'googletagmanager.com/gtm.js',
)
consent = (ROOT / 'consent.js').read_text()
assert 'tracker.metricool.com/resources/be.js' in consent
assert 'googletagmanager.com/gtag/js' in consent
assert 'globalPrivacyControl' in consent
assert '1822-consent' in consent
for path in list(ROOT.rglob('*.html')) + list(ROOT.rglob('*.js')):
    if path.resolve() == (ROOT / 'consent.js').resolve():
        continue
    text = path.read_text(errors='ignore')
    for token in FORBIDDEN:
        assert token not in text, (path.relative_to(ROOT), token)
home = (ROOT / 'index.html').read_text().lower()
assert '<iframe' not in home, 'Google Maps iframe must stay unloaded until Show Map'
print('PASS: GA4 and Metricool URLs exist only in consent.js')
