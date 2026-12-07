"""Generates the FlowBuilt public site pages (public/site/*.html). One shared header and footer.
Run: python3 tools/gen_site.py
Offer (owner-approved 2026-12-07, business plan "Get Found on Google"): free Google check -> $199 Get Found on Google
(first 5 at $149 for case-study permission, never for a review) -> $499 Get Found Package -> $799 Website Refresh,
plus $99/mo Keep It Fresh and $49/mo Site Care. Lead sales and the older one-time services are off the public site."""
import os
D = os.path.join(os.path.dirname(__file__), '..', 'public', 'site')
NAV = [('/site/', 'Home'), ('/site/pricing.html', 'Pricing'), ('/site/services.html', "What's included"), ('/site/work.html', 'Our work'), ('/site/about.html', 'About')]
LIVE = 'https://sa-ppf-wrap-quotes.vercel.app/vperformance'

# Square checkout links, one per offer. A blank link turns that offer's button into "Book it" (the booking form).
PAY = {
    'gfog': 'https://square.link/u/NrCxCaHA',       # Get Found on Google, $199
    'founding': 'https://square.link/u/md4dA0QF',   # Get Found on Google, founding $149 (first 5)
    'package': 'https://square.link/u/N8fPohnU',    # Get Found Package, $499
    'refresh': 'https://square.link/u/XhMO7K3z',    # Website Refresh, $799
    'fresh': 'https://square.link/u/tB2vYhfZ',      # Keep It Fresh, $99/mo
}
def buy(key, label):
    """Pay button for an offer: Square when the link exists, otherwise the booking form with the offer picked."""
    return f'<a class="btn" href="{PAY[key]}">{label}</a>' if PAY[key] else f'<a class="btn" href="/site/book.html?plan={key}">Book it</a>'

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
  <nav aria-label="Main">{nav}<a href="/site/audit.html#check" class="btn small">Free Google check</a></nav>
</header>
<main id="main">
{body}
</main>
<footer class="foot">
  <p><b>FlowBuilt</b> · Get Found on Google, for service businesses · Based in San Antonio, Texas</p>
  <p>FlowBuilt is a dba of Chill Professionals LLC, a Texas limited liability company · <a href="mailto:chillprostx@gmail.com">chillprostx@gmail.com</a></p>
  <p><a href="/site/partners.html">Referral partners</a> · <a href="/site/legal.html">Terms of service</a> · <a href="/site/legal.html#privacy">Privacy</a> · <a href="/site/legal.html#disclaimers">Disclaimers</a> · <a href="/">Team sign-in</a></p>
  <p class="fine">Results vary by business, market and effort. FlowBuilt does not guarantee rankings, calls, reviews, sales or revenue. See <a href="/site/legal.html#disclaimers">disclaimers</a>.</p>
</footer>
</body>
</html>'''
    open(os.path.join(D, file), 'w').write(html)

CTA = '<section class="section cta-band"><h2>Not sure where you stand on Google?</h2><p>Send us your business name. We pull up your Google listing and send back the 3 things costing you calls, free, within 1 business day.</p><div class="row"><a class="btn" href="/site/audit.html#check">Get my free Google check</a><a class="btn ghost" href="/site/book.html">Book a free call</a></div></section>'

FOUNDING = '<div class="founding"><b>Founding price for the first 5 clients: $149 instead of $199.</b> In exchange, you let us use your before-and-after as a case study. Reviews are never part of the deal.' + (f' <a href="{PAY["founding"]}">Claim a founding spot</a>' if PAY['founding'] else ' <a href="/site/book.html?plan=founding">Ask for a founding spot</a>') + '</div>'

# The four offers. Shared by Home and Pricing: edit here to change both.
def offers():
    return f'''<div class="grid three plans plans-four offers">
      <article class="card plan" id="gfog"><div class="plan-top"><span class="tag">START HERE</span><span class="when">done in 48 hours</span></div><h3>Get Found on Google</h3><p class="amt">$199</p><p class="amt2">one time</p><p>Your Google Business Profile fixed the way Google rewards, so the people searching for your trade find you and call.</p><ul class="checks"><li>Name, address or service area set by Google's rules</li><li>Categories, services, hours and description</li><li>10+ real photos and your first Google post</li><li>Review kit: QR card and a text for every customer</li><li>Before-and-after report</li></ul><div class="buy">{buy('gfog', 'Pay $199 and start')}</div></article>
      <article class="card plan" id="package"><div class="plan-top"><span class="tag">MOST COMPLETE</span><span class="when">one-time</span></div><h3>Get Found Package</h3><p class="amt">$499</p><p class="amt2">Google fix + one-page website</p><p>For shops with no website, or one that doesn't make people call.</p><ul class="checks"><li>Everything in Get Found on Google</li><li>A one-page website built for phones</li><li>Tap-to-call button, services, area, photos, reviews</li><li>Contact form that sends to your email</li><li>2 rounds of changes; you own the domain</li></ul><div class="buy">{buy('package', 'Pay $499 and start')}</div></article>
      <article class="card plan" id="refresh"><div class="plan-top"><span class="tag">BIGGER SITE</span><span class="when">one-time</span></div><h3>Website Refresh</h3><p class="amt">$799</p><p class="amt2">up to 5 pages</p><p>Your website rebuilt or rebranded: faster, clearer and built to get calls.</p><ul class="checks"><li>Home, Services, About, Reviews and Contact</li><li>New colors and fonts, logo cleanup if needed</li><li>Old page addresses forwarded, so links keep working</li><li>2 rounds of changes; extra pages $75 each</li></ul><div class="buy">{buy('refresh', 'Pay $799 and start')}</div></article>
      <article class="card plan" id="fresh"><div class="plan-top"><span class="tag">MONTHLY</span><span class="when">cancel any time</span></div><h3>Keep It Fresh</h3><p class="amt">$99<small>/mo</small></p><p class="amt2">after your Google fix</p><p>The listings that keep climbing post every week and answer every review. We do that for you.</p><ul class="checks"><li>A Google post every week with a real photo</li><li>Every review answered within 48 hours</li><li>Hours and info checked, 4+ new photos a month</li><li>A one-page report every month</li></ul><div class="buy">{buy('fresh', 'Start $99/mo')}</div></article>
    </div>'''

# ---------- Home ----------
page('index.html', 'FlowBuilt: Get Found on Google, for service businesses',
 'FlowBuilt fixes and manages Google Business Profiles for HVAC, plumbing, roofing, auto, towing and other service businesses. Flat price, done in 48 hours, you keep every login. Free Google check.', f'''
  <div id="paid-banner" class="paid" hidden role="status"><b>Payment received. Thank you!</b> Square emailed your receipt. We'll text or call you within 1 business day to get started. Questions? <a href="mailto:chillprostx@gmail.com">chillprostx@gmail.com</a></div>
  <section class="hero">
    <p class="eyebrow">FOR HVAC, PLUMBING, ROOFING, AUTO, TOWING AND OTHER SERVICE BUSINESSES</p>
    <h1>Get found on Google.<br><span>Get the call.</span></h1>
    <p class="lead">Most of your calls start with a Google search. We fix your Google listing in 48 hours for a flat $199, and you keep every login.</p>
    <div class="row"><a href="/site/audit.html#check" class="btn">Get my free Google check</a><a href="/site/pricing.html" class="btn ghost">See pricing</a></div>
    <p class="note">Run by a former trade-business owner in San Antonio. In person around Bexar County, by video call anywhere else.</p>
  </section>

  <section class="section">
    <p class="eyebrow">WHAT WE DO</p>
    <h2>One job, done right: your Google listing.</h2>
    {offers()}
    {FOUNDING}
  </section>

  <section class="section">
    <p class="eyebrow">HOW IT WORKS</p>
    <h2>From free check to more calls.</h2>
    <ol class="steps">
      <li><b>Free Google check.</b> We pull up your listing and show you the 3 things costing you calls. Free, no obligation.</li>
      <li><b>Pay a flat price.</b> One price, in writing, before any work starts. Secure checkout by Square.</li>
      <li><b>Add us as a Manager.</b> You stay the owner of your Google profile. We never ask for your password.</li>
      <li><b>Done in 48 hours.</b> You get a before-and-after report showing exactly what we changed.</li>
      <li><b>Keep it fresh, if you want.</b> Weekly posts, review replies and a monthly report for $99 a month. Cancel any time.</li>
    </ol>
  </section>

  <section class="section split">
    <div>
      <p class="eyebrow">LIVE CLIENT EXAMPLE</p>
      <h2>V Performance <span class="sub2">· a San Antonio auto shop</span></h2>
      <p>Our founding client. A full shop website where customers request quotes by vehicle, approve estimates online and pay invoices.</p>
      <div class="row"><a class="btn" href="{LIVE}" target="_blank" rel="noopener noreferrer">Visit the live site ↗</a><a class="btn ghost" href="/site/work.html">More examples</a></div>
    </div>
    <div class="panel" aria-hidden="true">
      <div class="mock-top"><i></i><i></i><i></i></div>
      <div class="mock-line w60"></div><div class="mock-line w90"></div><div class="mock-line w40"></div>
      <div class="mock-box"><b>Call now</b><span>Tap to call</span></div>
      <div class="mock-box"><b>Reviews</b><span>★★★★★</span></div>
      <div class="mock-box"><b>Open today</b><span>8 AM to 6 PM</span></div>
    </div>
  </section>

  <section class="section owner-note">
    <p class="eyebrow">FROM THE OWNER</p>
    <h2>I ran a trade business. Most of our calls came off Google.</h2>
    <p>I spent about 15 years in the service trades, from the truck to running my own HVAC company in San Antonio. The months the phone rang were the months our Google listing was right. Now I fix that for other owners: a flat price, done fast, and you keep every login.</p>
    <p>No contracts, no jargon, no promises nobody can keep. Just the work, in writing.</p>
    <p class="sig">B.M., Founder · <a href="/site/about.html">Read the full story →</a></p>
  </section>
  {CTA}''', '/site/')

# ---------- Pricing ----------
page('pricing.html', 'Pricing · FlowBuilt', 'FlowBuilt pricing: Get Found on Google $199, Get Found Package $499, Website Refresh $799, Keep It Fresh $99 a month. Free Google check first.', f'''
  <div id="paid-banner" class="paid" hidden role="status"><b>Payment received. Thank you!</b> Square emailed your receipt. We'll text or call you within 1 business day to get started. Questions? <a href="mailto:chillprostx@gmail.com">chillprostx@gmail.com</a></div>
  <section class="section">
    <p class="eyebrow">PRICING</p>
    <h1 class="h1-sm">Flat prices. Full scope in writing.</h1>
    <p class="lead">Start with a free Google check. Most owners start with the $199 fix, then add Keep It Fresh or a website when it makes sense.</p>
    {offers()}
    {FOUNDING}
    <h2 class="h2-sm">Add-on for website clients</h2>
    <div class="card check"><div><h3>Site Care · $49 a month</h3><p>Hosting, security updates and small edits for a website we built for you. Cancel any time.</p></div></div>
    <h2 class="h2-sm">The fine print, in plain English</h2>
    <ul class="checks">
      <li>Payment comes before work starts. Secure checkout by Square: card, Apple Pay, Google Pay or bank transfer.</li>
      <li>You stay the owner of your Google profile. You add FlowBuilt as a Manager; we never ask for your password.</li>
      <li>Websites: you buy your domain in your own name (about $12 to $20 a year). You send photos, logo and services before we start.</li>
      <li>Monthly plans are month to month. Cancel any time before your next billing date.</li>
      <li>Nobody honest can promise rankings or calls. We promise the work, in writing, and show you before and after.</li>
      <li>Prices exclude sales tax where it applies.</li>
    </ul>
  </section>
  {CTA}''', '/site/pricing.html')

# ---------- What's included (services) ----------
page('services.html', "What's included · FlowBuilt", 'Exactly what FlowBuilt does in Get Found on Google, the Get Found Package, the Website Refresh and Keep It Fresh.', f'''
  <div id="paid-banner" class="paid" hidden role="status"><b>Payment received. Thank you!</b> Square emailed your receipt. We'll text or call you within 1 business day to get started. Questions? <a href="mailto:chillprostx@gmail.com">chillprostx@gmail.com</a></div>
  <section class="section about">
    <p class="eyebrow">WHAT'S INCLUDED</p>
    <h1 class="h1-sm">Exactly what we do, step by step.</h1>
    <p class="lead">No mystery and no long contracts. Here is the work behind each price.</p>

    <h2 class="h2-sm" id="gfog">Get Found on Google · $199, done in 48 hours</h2>
    <ol class="steps">
      <li><b>Before snapshot.</b> Your listing, star rating, review count and where you show up for "[your trade] near me".</li>
      <li><b>Name and location by Google's rules.</b> Your real business name, no stuffed keywords. A shop address if customers visit, or a hidden address with a service area if you drive to them.</li>
      <li><b>Categories and services.</b> The most specific main category for your money job, plus the services and area you actually cover.</li>
      <li><b>Hours, phone, website and description.</b> Complete, accurate and written in plain words.</li>
      <li><b>10+ real photos.</b> Your truck, team, shop and jobs. No stock photos.</li>
      <li><b>Review kit.</b> Your review link, a printable QR card, and a short text to send every customer after every job.</li>
      <li><b>First Google post,</b> and the next 3 weeks planned.</li>
      <li><b>Before-and-after report</b> showing what changed.</li>
    </ol>
    <p class="note">What we need from you: add FlowBuilt as a Manager on your profile (you stay the owner), plus your services, service area, hours and 10+ photos. The 48 hours start when we have them.</p>
    <div class="row">{buy('gfog', 'Pay $199 and start')}</div>

    <h2 class="h2-sm" id="package">Get Found Package · $499</h2>
    <p>Everything in Get Found on Google, plus a one-page website built for phones: your trade and city up top, a tap-to-call button, services, service area, 3 to 6 real photos, reviews and a contact form that sends to your email. We connect it to your Google profile, test it on a phone, give you 2 rounds of changes, then hand over every login. You buy the domain in your own name.</p>
    <div class="row">{buy('package', 'Pay $499 and start')}</div>

    <h2 class="h2-sm" id="refresh">Website Refresh or Rebrand · $799</h2>
    <p>Up to 5 pages (Home, Services, About, Reviews, Contact). We screenshot your old site, plan the new pages, colors and fonts with you, clean up your logo if needed, build it phone-first, and forward your old page addresses so no link breaks. 2 rounds of changes. Extra pages $75 each.</p>
    <div class="row">{buy('refresh', 'Pay $799 and start')}</div>

    <h2 class="h2-sm" id="fresh">Keep It Fresh · $99 a month</h2>
    <ul class="checks">
      <li>Every week: one Google post with a real photo, and a polite reply to every new review within 48 hours, good or bad.</li>
      <li>Every month: hours and info checked, 4+ new photos, and a one-page report of views, calls, direction requests, website clicks and new reviews.</li>
      <li>Every quarter: a 10-minute call about which jobs you want more of.</li>
    </ul>
    <div class="row">{buy('fresh', 'Start $99/mo')}</div>

    <h2 class="h2-sm">What we never do</h2>
    <ul class="checks">
      <li>Write, buy or post fake reviews, or trade anything for a review.</li>
      <li>Stuff keywords into your business name or use a fake address.</li>
      <li>Hold your website, domain or Google profile hostage. You own all of it.</li>
      <li>Promise rankings or a number of calls.</li>
    </ul>
  </section>
  {CTA}''', '/site/services.html')

# ---------- Referral partners ----------
page('partners.html', 'Referral partners · FlowBuilt', 'Send a business owner to FlowBuilt and earn a free month of Keep It Fresh when they buy.', '''
  <section class="section">
    <p class="eyebrow">REFERRAL PARTNERS</p>
    <h1 class="h1-sm">Know a shop owner who's hard to find on Google?</h1>
    <p class="lead">Supply houses, sign and wrap shops, bookkeepers, insurance agents and FlowBuilt clients: send us an owner who needs help. When they buy, you get a free month of Keep It Fresh ($99 value).</p>
    <p class="mini">One reward per business that buys. You must be 18 or older. If your profession limits referral rewards, it is your job to check those rules.</p>
    <h2 class="h2-sm">Become a partner</h2>
    <form id="book-form" class="card form" novalidate>
      <input type="hidden" name="want" value="partner">
      <div class="two"><label>Your name<input name="name" autocomplete="name" required></label><label>Your business<input name="business" autocomplete="organization" required></label></div>
      <div class="two"><label>Phone<input name="phone" type="tel" autocomplete="tel"></label><label>Email<input name="email" type="email" autocomplete="email"></label></div>
      <label>Who do you work with? (optional)<textarea name="about" rows="3"></textarea></label>
      <label class="hp" aria-hidden="true">Leave empty<input name="company_site" tabindex="-1" autocomplete="off"></label>
      <button class="btn" type="submit">Sign me up</button>
      <p id="book-status" class="status" role="status"></p>
    </form>
  </section>
  {CTA}'''.replace('{CTA}', CTA), '/site/partners.html')

# ---------- About ----------
page('about.html', 'About FlowBuilt · Our story', 'FlowBuilt is run by a former trade-business owner in San Antonio who fixes Google listings for service businesses.', '''
  <section class="section about">
    <p class="eyebrow">OUR STORY</p>
    <h1 class="h1-sm">Built by someone who's been on your side of the counter.</h1>
    <p class="lead">FlowBuilt didn't start in an office. It started in a service truck.</p>
    <h2 class="h2-sm">Fifteen years in the trades</h2>
    <p>I've spent about 15 years in the service industry: commercial and residential HVAC, refrigeration, ice machines and kitchen equipment. I went from technician to owner and ran my own company, Chill Pros, in San Antonio. I know the late-night calls, the quotes nobody answers and the jobs lost because a customer couldn't find you.</p>
    <h2 class="h2-sm">Why Google</h2>
    <p>Most of our calls came off Google. The months our listing was right, the phone rang. Most owners I know don't have time to keep theirs right, and the big agencies want thousands a month on a long contract. So FlowBuilt does one thing well: we fix your Google listing for a flat price, fast, and you keep every login.</p>
    <h2 class="h2-sm">How we work</h2>
    <ul class="checks">
      <li><b>Plain talk.</b> The price and the work in writing before anything starts.</li>
      <li><b>You own everything.</b> Your Google profile, website and domain stay in your name.</li>
      <li><b>No contracts.</b> Monthly plans are month to month.</li>
      <li><b>Honest about results.</b> We never promise rankings or calls. We show you what we did and what changed.</li>
      <li><b>Google's rules, every time.</b> No fake reviews, no stuffed names, no fake addresses. A suspended listing helps nobody.</li>
      <li><b>A real person.</b> You talk to the owner. In person around San Antonio, by video call anywhere else.</li>
    </ul>
    <p class="sig">B.M., Founder, FlowBuilt</p>
    <h2 class="h2-sm">The fine print</h2>
    <ul class="facts">
      <li>FlowBuilt is a dba of Chill Professionals LLC, a Texas limited liability company.</li>
      <li>Payments are handled securely by Square. We never see or store your card number.</li>
      <li>Results vary by business, market and effort. FlowBuilt does not guarantee rankings, calls, reviews, sales or revenue.</li>
      <li>Contact: <a href="mailto:chillprostx@gmail.com">chillprostx@gmail.com</a></li>
      <li>Full <a href="/site/legal.html">terms</a>, <a href="/site/legal.html#privacy">privacy policy</a> and <a href="/site/legal.html#disclaimers">disclaimers</a>.</li>
    </ul>
  </section>
  {CTA}'''.replace('{CTA}', CTA), '/site/about.html')

# ---------- Work ----------
page('work.html', 'Our work · FlowBuilt', 'A live client site and sample websites built by FlowBuilt for service businesses.', f'''
  <section class="section">
    <p class="eyebrow">OUR WORK</p>
    <h1 class="h1-sm">See it working.</h1>
    <p class="lead">A live client site, plus sample websites you can click through. The samples use made-up businesses and data.</p>
    <article class="card work-live"><div><span class="tag-inline">LIVE CLIENT</span><h2>V Performance <span class="sub2">· San Antonio auto shop</span></h2><p>Quote requests by vehicle, online estimate approval, invoices and payments.</p></div><a class="btn" href="{LIVE}" target="_blank" rel="noopener noreferrer">Visit the live site ↗</a></article>
    <h2 class="h2-sm">Sample websites</h2>
    <div class="grid three work-grid">
      <a class="card demo" href="/site/demo/hvac.html" target="_blank" rel="noopener"><img src="/site/work/hvac-site.jpg" alt="Sample HVAC company website" width="1200" height="750" loading="lazy"><b>SAMPLE · HVAC company website</b><span>What their customers see: tap to call, pick a service, ask for a price.</span><span class="go">Open the sample ↗</span></a>
      <a class="card demo" href="/site/demo/auto.html" target="_blank" rel="noopener"><img src="/site/work/auto-phone.jpg" alt="Sample auto shop website on a phone" width="390" height="844" loading="lazy" class="tall"><b>SAMPLE · Auto shop on a phone</b><span>Built for phones first: tap to call, pick a service, book a time.</span><span class="go">Open the sample ↗</span></a>
    </div>
    <p class="note">Google before-and-afters from our first clients go here, with their written OK.</p>
  </section>
  {CTA}''', '/site/work.html')

# ---------- Book ----------
page('book.html', 'Book a free call · FlowBuilt', 'Book a free 15-minute call with FlowBuilt about your Google listing or website.', '''
  <section class="section book">
    <div>
      <p class="eyebrow">BOOK A FREE 15-MINUTE CALL</p>
      <h1 class="h1-sm">Tell us when. We'll call you.</h1>
      <p>15 minutes, no pressure. We look at your Google listing and website and tell you honestly what would help.</p>
      <p class="note">We'll text or email you to confirm a time. Prefer email? <a href="mailto:chillprostx@gmail.com">chillprostx@gmail.com</a></p>
    </div>
    <form id="book-form" class="card form" novalidate>
      <div class="two"><label>Your name<input name="name" required maxlength="120" autocomplete="name"></label><label>Business name<input name="business" required maxlength="160" autocomplete="organization"></label></div>
      <div class="two"><label>Phone<input name="phone" type="tel" maxlength="40" autocomplete="tel"></label><label>Email<input name="email" type="email" maxlength="160" autocomplete="email"></label></div>
      <label>What are you interested in?<select name="want"><option value="google">Get Found on Google ($199)</option><option value="website">A website (Package $499 or Refresh $799)</option><option value="fresh">Keep It Fresh ($99/mo)</option><option value="unsure">Not sure yet</option></select></label>
      <div class="two"><label>Best day<input name="day" type="date"></label><label>Best time<select name="time"><option>Morning (8–11)</option><option>Midday (11–2)</option><option>Afternoon (2–5)</option><option>Evening (5–7)</option></select></label></div>
      <label>City, or your website if you have one<input name="website" maxlength="200" placeholder="San Antonio, or yourbusiness.com"></label>
      <label>Anything we should know?<textarea name="about" rows="3" maxlength="1500"></textarea></label>
      <label class="hp" aria-hidden="true">Company site<input name="company_site" tabindex="-1" autocomplete="off"></label>
      <button type="submit" class="btn">Request my free call</button>
      <p id="book-status" class="status" role="status" aria-live="polite"></p>
      <p class="fine">By sending this you agree we may call, text or email you about your request. Message and data rates may apply. Reply STOP to opt out of texts. We never sell your information. See our <a href="/site/legal.html#privacy">privacy policy</a>.</p>
    </form>
  </section>''', '')

# ---------- Free Google check (kept at audit.html so old links and ads still work) ----------
page('audit.html', 'Free Google check · FlowBuilt', 'Free Google check for service businesses: the 3 things on your Google listing costing you calls, within 1 business day.', f'''
  <div id="paid-banner" class="paid" hidden role="status"><b>Payment received. Thank you!</b> Square emailed your receipt. We'll text or call you within 1 business day to get started. Questions? <a href="mailto:chillprostx@gmail.com">chillprostx@gmail.com</a></div>
  <section class="section book" id="check">
    <div>
      <p class="eyebrow">FREE GOOGLE CHECK</p>
      <h1 class="h1-sm">Is your Google listing costing you calls? Find out free.</h1>
      <p class="lead">Send us your business name and city. We pull up your Google listing and send back the <b>3 things costing you calls</b>, in plain English, within 1 business day.</p>
      <ul class="checks"><li>Wrong or missing categories and services</li><li>Missing hours, phone number or website link</li><li>Few or old photos</li><li>Reviews not answered, or no easy way to ask for them</li><li>Showing up below competitors for your trade near you</li></ul>
      <p class="note">Free. No obligation. We only look at what's public; we never log in to anything.</p>
    </div>
    <form id="scan-form" class="card form" novalidate>
      <div class="two"><label>Your name<input name="name" required maxlength="120" autocomplete="name"></label><label>Business name<input name="business" required maxlength="160" autocomplete="organization"></label></div>
      <label>City<input name="city" required maxlength="80" placeholder="San Antonio" autocomplete="address-level2"></label>
      <div class="two"><label>Phone<input name="phone" type="tel" maxlength="40" autocomplete="tel"></label><label>Email<input name="email" type="email" maxlength="160" autocomplete="email"></label></div>
      <label>Website or Google Maps link (optional)<input name="website" maxlength="200" placeholder="yourbusiness.com" inputmode="url" autocomplete="url"></label>
      <input type="hidden" name="want" value="gcheck">
      <label class="hp" aria-hidden="true">Company site<input name="company_site" tabindex="-1" autocomplete="off"></label>
      <button type="submit" class="btn">Send my free Google check</button>
      <p id="scan-status" class="status" role="status" aria-live="polite"></p>
      <p class="fine">By sending this you agree we may call, text or email you about your check. Message and data rates may apply. Reply STOP to opt out of texts. We never sell your information. See our <a href="/site/legal.html#privacy">privacy policy</a>.</p>
    </form>
  </section>
  <section class="section">
    <p class="eyebrow">READY NOW?</p>
    <h2 class="h2-sm">Get Found on Google · $199, done in 48 hours</h2>
    <p>Skip the check and we fix everything Google looks at: name and location by Google's rules, categories, services, hours, 10+ real photos, a review kit and your first post, with a before-and-after report. <a href="/site/services.html#gfog">See exactly what's included</a>.</p>
    {FOUNDING}
    <div class="row">{buy('gfog', 'Pay $199 and start')}<a class="btn ghost" href="/site/pricing.html">See all pricing</a></div>
  </section>''', '/site/audit.html')

# ---------- Legal ----------
page('legal.html', 'Terms, privacy and disclaimers · FlowBuilt', 'FlowBuilt terms of service, privacy policy and disclaimers.', '''
  <section class="section legal">
    <p class="eyebrow">LEGAL</p>
    <h1 class="h1-sm">Terms, privacy and disclaimers</h1>
    <p class="note">Last updated December 7, 2026. FlowBuilt is a dba of Chill Professionals LLC, a Texas limited liability company ("FlowBuilt", "we"). These summaries are written in plain English; your signed service agreement controls if anything conflicts.</p>
    <h2 class="h2-sm" id="terms">Terms of service</h2>
    <ol>
      <li><b>Scope.</b> We provide what's in your written plan or proposal. Anything else is quoted in writing before we start.</li>
      <li><b>Payment.</b> One-time services are paid before work starts. Monthly plans bill on the same day each month and are month to month. Payments are processed by Square; we never see or store your full card number.</li>
      <li><b>Timelines.</b> Timelines depend on you sending content, logins and approvals. Delays on your side move the timeline.</li>
      <li><b>Included changes.</b> Website work includes 2 rounds of changes. Extra pages and larger work are quoted in writing first.</li>
      <li><b>Cancellation.</b> Cancel any monthly plan with notice before your next billing date. One-time fees are non-refundable once work has started. When you cancel, the monthly service and any hosting end at the end of the paid month.</li>
      <li><b>Ownership.</b> You own your Google Business Profile, domain, business name, logo, photos, written content and customer data. You add FlowBuilt as a Manager on your Google profile and can remove us any time. On request after cancellation, we export your website content and customer data within 14 days. Our software, templates and code remain ours.</li>
      <li><b>Your content.</b> You confirm you have the rights to everything you send us (logos, photos, reviews, text) and that your claims (licenses, insurance, prices) are true.</li>
      <li><b>Acceptable use.</b> You won't use FlowBuilt to send spam, mislead customers or break the law, including telemarketing and texting laws.</li>
      <li><b>Limitation of liability.</b> To the extent the law allows, our total liability is limited to the fees you paid us in the 3 months before the claim, and we're not liable for lost profits or indirect damages.</li>
      <li><b>Governing law.</b> Texas law applies.</li>
    </ol>
    <h2 class="h2-sm" id="privacy">Privacy policy</h2>
    <ul>
      <li><b>What we collect:</b> what you type into our forms (name, business, phone, email, notes), payment confirmations from Square (not card numbers), and basic site logs.</li>
      <li><b>How we use it:</b> to answer your request, deliver your service, send receipts and service messages, and improve FlowBuilt. We may call, text or email you about your request; reply STOP to opt out of texts.</li>
      <li><b>Who we share it with:</b> only the providers that run our service (hosting, database, payments, email and text delivery) and when the law requires it. We never sell your information.</li>
      <li><b>Your customers' data:</b> information your customers enter on a website we run for you belongs to you. We process it only to provide your service.</li>
      <li><b>Your choices:</b> email us to see, correct or delete your information.</li>
      <li><b>Security:</b> we use encrypted connections and access controls. No system is perfectly secure.</li>
    </ul>
    <h2 class="h2-sm" id="disclaimers">Disclaimers</h2>
    <ul>
      <li><b>No guaranteed results.</b> We don't guarantee search rankings, calls, reviews, sales or revenue. Examples and projections are illustrations, not promises.</li>
      <li><b>AI tools.</b> FlowBuilt uses AI tools to help draft content, research and designs. A person reviews the work before it's delivered, but AI can make mistakes; please check facts about your business before approving.</li>
      <li><b>Audits.</b> Audit findings describe what was publicly visible on the date checked. They are not a security certification, legal opinion or guarantee.</li>
      <li><b>Security.</b> No website or software can be guaranteed hack-proof. We take reasonable steps to keep systems updated and protected.</li>
      <li><b>Third-party services.</b> Square, Google, hosting, text and email providers have their own terms and outages. We're not responsible for their services or fees, including your ad spend.</li>
      <li><b>Samples.</b> Sample websites and screens on this site use made-up businesses and data unless labeled as a live client.</li>
      <li><b>Not professional advice.</b> Nothing on this site is legal, tax or financial advice.</li>
    </ul>
    <p class="note">Questions about these terms: <a href="mailto:chillprostx@gmail.com">chillprostx@gmail.com</a></p>
  </section>''', '/site/legal.html')
print('pages written')
