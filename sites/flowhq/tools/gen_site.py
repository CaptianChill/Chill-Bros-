"""Generate the approved national FlowBuilt service pages. Run: python -X utf8 tools/gen_site.py."""
import os
D = os.path.join(os.path.dirname(__file__), '..', 'public', 'site')
NAV = [('/site/', 'Home'), ('/site/pricing.html', 'Pricing'), ('/site/services.html', "What's included"), ('/site/work.html', 'Our work'), ('/site/about.html', 'About')]
LIVE = 'https://sa-ppf-wrap-quotes.vercel.app/vperformance'
PHONE, TEL = '(210) 904-9306', 'tel:+12109049306'

def page(file, title, desc, body, active):
    nav = ''.join(f'<a href="{h}"{" aria-current=page" if h == active else ""}>{t}</a>' for h, t in NAV)
    html = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="icon" href="/favicon.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="/site/site.css">
<script src="/site/site.js" defer></script>
<script>function loadScript(a){{var b=document.getElementsByTagName("head")[0],c=document.createElement("script");c.type="text/javascript",c.src="https://tracker.metricool.com/resources/be.js",c.onreadystatechange=a,c.onload=a,b.appendChild(c)}}loadScript(function(){{beTracker.t({{hash:"e4f690cb1940e59e9834d63671133a4d"}})}});</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="bar">
  <a href="/site/" class="logo" aria-label="FlowBuilt home"><img src="/brand/flowbuilt-lockup.png" alt="FlowBuilt" width="200" height="32"></a>
  <nav aria-label="Main" class="desk">{nav}</nav>
  <div class="hdr-cta"><a href="{TEL}" class="call">{PHONE}</a><a href="/site/audit.html#check" class="btn small">Free Google check</a></div>
  <details class="menu"><summary aria-label="Menu">Menu</summary><nav aria-label="Mobile">{nav}<a href="{TEL}">Call {PHONE}</a></nav></details>
</header>
<main id="main">
{body}
</main>
<div class="callbar" aria-label="Quick contact"><a href="{TEL}" class="btn ghost">Call</a><a href="/site/audit.html#check" class="btn">Free Google check</a></div>
<footer class="foot">
  <p><b>FlowBuilt</b> · BUILD. IMPROVE. GROW. · Serving businesses nationwide · Based in San Antonio, Texas</p>
  <p>FlowBuilt is a dba of Chill Professionals LLC, a Texas limited liability company · <a href="{TEL}">{PHONE}</a> · <a href="mailto:chillprostx@gmail.com">chillprostx@gmail.com</a></p>
  <p><a href="/site/partners.html">Referral partners</a> · <a href="/site/legal.html">Terms of service</a> · <a href="/site/legal.html#privacy">Privacy</a> · <a href="/site/legal.html#disclaimers">Disclaimers</a> · <a href="/">Team sign-in</a></p>
  <p class="fine">Google Business Profile is a free service from Google. FlowBuilt charges only for the work we do on it, and is not affiliated with or endorsed by Google. Read Google's notice on <a href="https://support.google.com/business/answer/7163406" rel="noopener">working with a third party</a>.</p>
  <p class="fine">Results vary by business, market and effort. FlowBuilt does not guarantee rankings, calls, reviews, sales or revenue. See <a href="/site/legal.html#disclaimers">disclaimers</a>.</p>
</footer>
</body>
</html>'''
    open(os.path.join(D, file), 'w').write('\n'.join(line.rstrip() for line in html.splitlines())+'\n')


from national_site import generate
generate(page)
