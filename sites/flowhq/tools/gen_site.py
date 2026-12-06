"""Generates the FlowBuilt public site pages (public/site/*.html). One shared header and footer.
Run: python3 tools/gen_site.py   (owner-approved copy and pricing live here, 2026-12-05)"""
import os
D = os.path.join(os.path.dirname(__file__), '..', 'public', 'site')
NAV = [('/site/', 'Home'), ('/site/pricing.html', 'Pricing'), ('/site/services.html', 'Quick services'), ('/site/work.html', 'Our work'), ('/site/about.html', 'About'), ('/site/audit.html', 'Free scan'), ('/site/legal.html', 'Terms')]
LAUNCH = 'https://square.link/u/7xkJCwa5'; ESSENTIALS = 'https://square.link/u/167ETOaG'; FIX_MO = 'https://square.link/u/E1m3YvmG'; FIX_PACK = 'https://square.link/u/VFHJnsj2'; AUDIT = 'https://square.link/u/KdDrM41t'
SVC = {'starter': 'https://square.link/u/Jh0nGDio', 'gbp': 'https://square.link/u/opbnRexo', 'competitor': 'https://square.link/u/KZPJlgfd', 'prospects5': 'https://square.link/u/IgFlPO3F', 'fix': 'https://square.link/u/bPVcHct5', 'landing': 'https://square.link/u/bEDwhKY0', 'qr': 'https://square.link/u/gKs3Ew6A', 'brand': 'https://square.link/u/CN9qqADJ'}
LIVE = 'https://sa-ppf-wrap-quotes.vercel.app/vperformance'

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
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="bar">
  <a href="/site/" class="logo" aria-label="FlowBuilt home"><img src="/brand/flowbuilt-lockup.png" alt="FlowBuilt" width="200" height="32"></a>
  <nav aria-label="Main">{nav}<a href="/site/book.html" class="btn small">Book a free call</a></nav>
</header>
<main id="main">
{body}
</main>
<footer class="foot">
  <p><b>FlowBuilt</b> · The business-building platform for service companies · Serving businesses nationwide</p>
  <p>FlowBuilt is a dba of Chill Professionals LLC, a Texas limited liability company · <a href="mailto:satxnewopenings@gmail.com">satxnewopenings@gmail.com</a></p>
  <p><a href="/site/partners.html">Referral partners</a> · <a href="/site/legal.html">Terms of service</a> · <a href="/site/legal.html#privacy">Privacy</a> · <a href="/site/legal.html#disclaimers">Disclaimers</a> · <a href="/">Team sign-in</a></p>
  <p class="fine">Results vary by business, market and effort. FlowBuilt does not guarantee a number of leads, sales, rankings or revenue. See <a href="/site/legal.html#disclaimers">disclaimers</a>.</p>
</footer>
</body>
</html>'''
    open(os.path.join(D, file), 'w').write(html)

CTA = '<section class="section cta-band"><h2>Not sure where to start?</h2><p>Book a free 15-minute call. We look at what you have and tell you honestly what would help, even if that\'s nothing.</p><div class="row"><a class="btn" href="/site/book.html">Book a free call</a><a class="btn ghost" href="/site/pricing.html">See pricing</a></div></section>'

# ---------- Home ----------
page('index.html', 'FlowBuilt: websites, leads and business tools for service companies',
 'FlowBuilt builds websites with online booking and quotes, runs your jobs from one owner screen, and finds local job leads. Nationwide, targeted to your exact service area.', f'''
  <div id="paid-banner" class="paid" hidden role="status"><b>Payment received. Thank you!</b> Square emailed your receipt. We'll reach out within 1 business day to set up your kickoff call. Questions? <a href="mailto:satxnewopenings@gmail.com">satxnewopenings@gmail.com</a></div>
  <section class="hero">
    <p class="eyebrow">THE BUSINESS-BUILDING PLATFORM FOR SERVICE COMPANIES</p>
    <h1>More booked jobs.<br><span>Less phone tag.</span></h1>
    <p class="lead">A website customers can book from, an owner screen that runs your jobs, and job leads from your exact service area. Built for HVAC, auto, plumbing, electrical, towing, cleaning and other service businesses, anywhere in the U.S.</p>
    <div class="row"><a href="/site/audit.html#scan" class="btn">Start here: free website scan</a><a href="/site/pricing.html" class="btn ghost">See plans and pricing</a></div>
    <p class="note">Not sure what you need? Send us your website and we'll send back the 3 biggest problems we find, free, within 1 business day. Want everything? The full audit is $25, and the $25 comes off your setup if you sign up within 30 days.</p>
    <p class="note">Nationwide service, local focus: we target the city, ZIP codes and service area you actually work in.</p>
  </section>

  <section class="section pillars" aria-label="What FlowBuilt does">
    <div class="pillar"><h2>Get found.</h2><p>Websites, Google profile and online visibility, so the people searching for you find you first.</p><a href="/site/pricing.html#essentials">Websites from $299 →</a></div>
    <div class="pillar"><h2>Get customers.</h2><p>Researched job leads and local business opportunities in your trade and service area.</p><a href="/site/pricing.html#leads">Leads from $49 →</a></div>
    <div class="pillar"><h2>Get paid.</h2><p>Quotes, invoices and pay links from one owner screen, with a phone alert for every new request.</p><a href="/site/pricing.html#software">Software from $59/mo →</a></div>
  </section>

  <section class="section">
    <p class="eyebrow">WHICH ONE IS FOR YOU?</p>
    <h2>Pick the line that sounds like your business.</h2>
    <div class="grid three">
      <a class="card pick link" href="/site/pricing.html#launch"><span class="num">NO WEBSITE YET</span><h3>"Customers can't find me or book me online."</h3><p>A real website with a quote form and online booking, plus an owner screen that alerts your phone for every request.</p><span class="go">Websites from $299 →</span></a>
      <a class="card pick link" href="/site/pricing.html#rescue"><span class="num">SITE BROKEN OR OUTDATED</span><h3>"My site is slow, broken or hacked."</h3><p>We clean it up, fix what's broken, secure it and get it working again.</p><span class="go">Site Rescue from $299 →</span></a>
      <a class="card pick link" href="/site/pricing.html#leads"><span class="num">NEED MORE WORK</span><h3>"I have open days and need more jobs."</h3><p>Researched job opportunities from your service area. Each one goes to 3 businesses at most.</p><span class="go">Leads from $49 →</span></a>
    </div>
  </section>

  <section class="section split">
    <div>
      <p class="eyebrow">LIVE CLIENT EXAMPLE</p>
      <h2>V Performance <span class="sub2">· a San Antonio auto shop</span></h2>
      <p>Our founding client. A full shop website where customers request quotes by vehicle, approve estimates online, and pay invoices through the shop's own payment link.</p>
      <ul class="checks"><li>Service pages and quote requests by vehicle</li><li>Estimates approved online by name</li><li>Work orders, invoices and receipts</li><li>Payments through the shop's own processor</li></ul>
      <div class="row"><a class="btn" href="{LIVE}" target="_blank" rel="noopener noreferrer">Visit the live site ↗</a><a class="btn ghost" href="/site/work.html">More examples</a></div>
    </div>
    <div class="panel" aria-hidden="true">
      <div class="mock-top"><i></i><i></i><i></i></div>
      <div class="mock-line w60"></div><div class="mock-line w90"></div><div class="mock-line w40"></div>
      <div class="mock-box"><b>Estimate #1042</b><span>Approved ✓</span></div>
      <div class="mock-box"><b>Invoice</b><span>Pay online →</span></div>
      <div class="mock-box"><b>Next opening</b><span>Tue 10:00 AM</span></div>
    </div>
  </section>

  <section class="section">
    <p class="eyebrow">HOW IT WORKS</p>
    <h2>From first call to live site.</h2>
    <ol class="steps">
      <li><b>Free 15-minute call.</b> We look at how customers find and contact you today.</li>
      <li><b>Plan and price in writing.</b> You see the pages, features and full price before anything starts.</li>
      <li><b>Pick your look.</b> We show you design options in your colors, in light and dark versions.</li>
      <li><b>Preview, then launch.</b> You review it on your phone and laptop, ask for changes, then approve it to go live.</li>
      <li><b>Keep the schedule full.</b> Add job leads anytime and track everything from your owner screen.</li>
    </ol>
    <p class="note">Built by people who have run a service business: dispatch, quotes, invoices and missed calls included.</p>
  </section>

  <section class="section owner-note">
    <p class="eyebrow">FROM THE OWNER</p>
    <h2>I built FlowBuilt because I needed it first.</h2>
    <p>I spent about 15 years in the service trades, from the truck to running my own HVAC and refrigeration company, Chill Pros. When I hit a hard stretch and the next job didn't come easy, I stopped waiting and started building. With AI as my assistant, I put together the website, quoting, invoicing and lead-finding tools I wished I'd had, and used them to bring income back in and put the busywork on autopilot.</p>
    <p>FlowBuilt is those same tools, set up for your business. No jargon, no long contracts, and a real person who knows what a missed call costs.</p>
    <p class="sig">B.M., Founder · <a href="/site/about.html">Read the full story →</a></p>
  </section>
  {CTA}''', '/site/')

# ---------- Pricing ----------
def plan(id_, name, tag, price, per, reg, blurb, items, btn, href, extra=''):
    li = ''.join(f'<li>{i}</li>' for i in items)
    return f'''<article class="card plan" id="{id_}"><div class="plan-top"><span class="tag">{tag}</span>{f'<span class="reg">Regular {reg}</span>' if reg else ''}</div>
<h3>{name}</h3><p class="amt">{price}</p><p class="amt2">{per}</p><p>{blurb}</p><ul class="checks">{li}</ul>{extra}
<div class="buy"><a class="btn" href="{href}">{btn}</a></div></article>'''
plans = ''.join([
 plan('essentials', 'Website Essentials', 'FOUNDING PRICE', '$299 setup', '+ $99/mo once you\'re live', '$499 + $129/mo', 'A professional website and nothing you don\'t need.',
  ['Custom website for your trade, up to 5 pages, phone and laptop friendly', 'Contact and quote request form', 'An instant phone alert for every new request', 'Hosting, security updates and SSL included', 'Up to 30 minutes of small changes every month', 'Upgrade to Launch any time; your setup counts toward it'],
  'Pay $299 and start', ESSENTIALS),
 plan('launch', 'Launch', 'FOUNDING PRICE', '$399 setup', '+ $199/mo once you\'re live', '$699 + $249/mo', 'Best if you don\'t have a real website yet and want the owner screen too.',
  ['Custom website for your trade, up to 5 pages, phone and laptop friendly', 'Quote request form and online booking', 'Owner screen: requests, quotes, jobs, invoices and pay links', 'An instant phone alert for every new request', 'Hosting, security updates and SSL included', 'Up to 1 hour of small changes every month', 'Help setting up your Google Business Profile'],
  'Pay $399 and start', LAUNCH),
 plan('growth', 'Growth', 'FOUNDING PRICE', '$799 setup', '+ $397/mo', '$1,499 + $597/mo', 'For businesses ready to turn more inquiries into booked jobs.',
  ['Everything in Launch', 'We follow up on quotes that haven\'t been approved, for you', 'We ask happy customers for Google reviews, for you', '10 job leads a month included', 'Monthly performance report: requests, quotes, jobs and reviews', 'Up to 2 hours of changes every month', 'Quarterly check-in call'],
  'Book a call to start', '/site/book.html?plan=growth'),
 plan('dominate', 'Dominate', 'FOUNDING PRICE', '$1,499 setup', '+ $997/mo, plus ad spend', '$2,499 + $1,497/mo', 'The full system, built, connected and managed for you.',
  ['Everything in Growth', 'Premium custom website with more pages and custom features', 'Brand kit: logo cleanup, colors and fonts used everywhere', 'Google Ads and Local Services Ads set up and managed (ad spend is paid by you to Google; management included)', '40 job leads a month included (10 every Monday)', 'Monthly strategy call and performance review', 'Priority support: same-business-day replies', 'Up to 4 hours of changes every month'],
  'Book a call to start', '/site/book.html?plan=dominate'),
])
small = ''.join([
 plan('software', 'Software only', 'FOUNDING PRICE', '$59/mo', 'no setup fee', '$79/mo', 'Already have a website you like? Keep it.',
  ['Owner screen: requests, quotes, jobs, invoices, pay links', 'A quote form you can add to your current site', 'Phone alerts for new requests'], 'Book a call to start', '/site/book.html?plan=software'),
 plan('leads', 'Job leads', 'FOUNDING PRICE', '$89/mo', 'or try 10 leads for $49', '$129/mo · 10 for $79', 'Researched job opportunities: homes and businesses near you with a recent sign they need your kind of work.',
  ['20 leads a month, 5 every Monday, for your trade and service area', 'Bad phone numbers or addresses replaced free', 'Each lead goes to 3 businesses at most', 'Name, contact, what they need and a line to open the call', '30-day money-back guarantee on your first month'],
  'Start $89/mo', FIX_MO, '<p class="mini"><a href="' + FIX_PACK + '">Or buy a one-time 10-lead pack for $49</a> · Need more? Leads Pro: 40 a month for $149/mo (regular $199). <a href="/site/book.html?plan=leads_pro">Book a call</a></p>'),
 plan('rescue', 'Site Rescue', 'FOUNDING PRICE', '$299', 'one time', '$499', 'Your site is broken, slow or hacked, and you want it fixed, not rebuilt.',
  ['Malware and spam pages removed, logins locked down', 'Broken pages, images and forms fixed', 'Plugins and themes updated, backups set up', 'Before-and-after report with screenshots'], 'Book a call to start', '/site/book.html?plan=rescue'),
])
page('pricing.html', 'Pricing · FlowBuilt', 'FlowBuilt plans: Launch, Growth, Dominate, software, job leads, Site Rescue and the Business Audit. Founding prices for the first 10 businesses.', f'''
  <section class="section">
    <p class="eyebrow">PRICING</p>
    <h1 class="h1-sm">Simple plans. Full price in writing.</h1>
    <div class="founding"><b>Founding prices:</b> the first 10 businesses on each plan get the prices below and keep them for as long as their plan stays active (grandfathered). After the first 10, new customers pay the regular price shown in each card's corner.</div>
    <h2 class="h2-sm">Website plans</h2>
    <div class="grid three plans plans-four">{plans}</div>
    <h2 class="h2-sm">Add-ons and smaller jobs</h2>
    <div class="grid three plans">{small}</div>
    <div class="card check"><div><span class="tag-inline">START FREE</span><h3>Free website scan, then the Business Audit · $25 introductory (regular $49)</h3><p><b>Free scan:</b> send your website and we send back the 3 biggest problems we find, within 1 business day. No cost, no obligation. <b>Full audit ($25):</b> A written report on your website, Google listing and reviews, with screenshots and plain-English notes, plus your top fixes in order. Back to you within 2 business hours (order after 5 PM, it's ready the next morning). Buy a plan within 30 days and the $25 counts toward your setup.</p><p class="mini">Want a deeper plan? The <b>Strategy Audit</b> ($149 introductory, regular $199) adds competitor research, a call and a 90-day action plan. <a href="/site/book.html?plan=strategy">Book it</a>.</p></div><div class="buy"><a class="btn" href="/site/audit.html#scan">Get my free scan</a><a class="mini" href="{AUDIT}">Or the full audit · $25</a></div></div>
    <section class="card roi" id="roi" aria-labelledby="roi-h">
      <h2 class="h2-sm" id="roi-h">Will it pay for itself? Do the math.</h2>
      <div class="roi-grid">
        <label>Your FlowBuilt monthly cost ($)<input id="roi-cost" type="number" inputmode="decimal" min="0" value="288"></label>
        <label>Your average job ($)<input id="roi-job" type="number" inputmode="decimal" min="0" value="350"></label>
        <label>What you keep from each job (%)<input id="roi-margin" type="number" inputmode="decimal" min="1" max="100" value="50"></label>
        <label>Extra jobs a month you think you could add<input id="roi-extra" type="number" inputmode="numeric" min="0" value="5"></label>
      </div>
      <p class="roi-out" id="roi-out" aria-live="polite"></p>
      <p class="mini">Example numbers. Put in your own. FlowBuilt does not guarantee extra jobs; this only shows how many it would take to cover the cost. Setup fees and taxes not included.</p>
    </section>
    <h2 class="h2-sm">Why the prices are different</h2>
    <table class="compare"><tr><th></th><th>Software</th><th>Essentials</th><th>Launch</th><th>Growth</th><th>Dominate</th></tr>
      <tr><td>Website built for you</td><td>—</td><td>✓</td><td>✓</td><td>✓</td><td>✓ premium</td></tr>
      <tr><td>Owner screen, quotes, invoices, pay links</td><td>✓</td><td>—</td><td>✓</td><td>✓</td><td>✓</td></tr>
      <tr><td>Quote follow-up and review requests (done for you)</td><td>—</td><td>—</td><td>—</td><td>✓</td><td>✓</td></tr>
      <tr><td>Monthly report</td><td>—</td><td>—</td><td>—</td><td>✓</td><td>✓ plus strategy call</td></tr>
      <tr><td>Brand kit</td><td>—</td><td>—</td><td>—</td><td>—</td><td>✓</td></tr>
      <tr><td>Google Ads managed</td><td>—</td><td>—</td><td>—</td><td>—</td><td>✓</td></tr>
      <tr><td>Weekly job leads</td><td>add-on</td><td>add-on</td><td>add-on</td><td>add-on</td><td>✓ included</td></tr>
      <tr><td>Changes each month</td><td>—</td><td>30 min</td><td>1 hr</td><td>2 hrs</td><td>4 hrs</td></tr></table>
    <p class="secure">Secure checkout by Square: card, Apple Pay, Google Pay or bank transfer. Setup is paid before work starts; monthly plans start on launch day and are month to month. Bigger changes beyond your monthly hours are quoted before we start. Prices exclude sales tax where it applies.</p>
  </section>
  {CTA}''', '/site/pricing.html')


# ---------- Quick services ----------
def svc(id_, name, price, turn, blurb, items, href, tag=''):
    li = ''.join(f'<li>{i}</li>' for i in items)
    return f'<article class="card plan" id="{id_}"><div class="plan-top"><span class="tag">{tag or "ONE-TIME"}</span><span class="reg">{turn}</span></div><h3>{name}</h3><p class="amt">{price}</p><p>{blurb}</p><ul class="checks">{li}</ul><div class="buy"><a class="btn" href="{href}">{"Book a call to start" if href.startswith("/site/") else "Pay " + price + " and start"}</a></div></article>'
menu = ''.join([
 svc('gbp', 'Google profile tune-up', '$99', '3 business days', 'Your Google Business Profile set up the way Google rewards.', ['Categories, services and service area', 'Hours, photos and description', 'Booking or quote link added'], SVC['gbp']),
 svc('competitor', 'Competitor report', '$99', '3 business days', 'See what your top 3 local competitors do better, and how to beat them.', ['Websites, Google profiles and reviews compared', 'What to copy and what to avoid', 'Top 5 moves, in order'], SVC['competitor']),
 svc('prospects5', '5 commercial account prospects', '$75', '3 business days', 'Local businesses that could send you repeat work.', ['Five researched businesses that fit your trade', 'Decision-maker or main line for each', 'Why they fit and an opening line'], SVC['prospects5']),
 svc('fix', 'Website small fix', '$149', '2 business days', 'Up to 1 hour of fixes on the site you already have.', ['Broken links, forms and phone numbers', 'Text and photo updates', 'Bigger jobs quoted before we start'], SVC['fix']),
 svc('landing', 'Landing page', '$199', '5 business days', 'One page for one offer, with a quote form.', ['Built for phones first', 'Quote form with phone alerts', '12 months of hosting included'], SVC['landing']),
 svc('qr', 'Digital business card + QR code', '$49', '2 business days', 'A card customers keep on their phone.', ['Tap to call, text and get directions', 'Your links and reviews', 'Printable QR code for trucks and invoices'], SVC['qr']),
 svc('brand', 'Branding starter kit', '$149', '5 business days', 'Look the same everywhere: truck, shirts, site and invoices.', ['Logo cleanup in all sizes', 'Colors and fonts picked for you', 'One-page brand sheet for sign and wrap shops'], SVC['brand']),
 svc('rescue', 'Site Rescue', '$299', '5 business days', 'Your site is broken, slow or hacked and needs fixing, not rebuilding.', ['Malware and spam removed', 'Broken pages and forms fixed', 'Before-and-after report'], '/site/book.html?plan=rescue'),
])
page('services.html', 'Quick services · FlowBuilt', 'One-time FlowBuilt services with fixed prices: Google profile tune-up, competitor report, commercial prospects, website fixes, landing pages, digital business cards and branding.', f'''
  <div id="paid-banner" class="paid" hidden role="status"><b>Payment received. Thank you!</b> Square emailed your receipt. We'll reach out within 1 business day to get started. Questions? <a href="mailto:satxnewopenings@gmail.com">satxnewopenings@gmail.com</a></div>
  <section class="section">
    <p class="eyebrow">QUICK SERVICES</p>
    <h1 class="h1-sm">Need one thing fixed? Pay once, no subscription.</h1>
    <p class="lead">Fixed prices, fixed delivery times, and what you get in writing. Anything you spend here counts toward a website plan setup if you upgrade within 30 days.</p>
    <article class="card check starter" id="starter"><div><span class="tag-inline">BEST PLACE TO START</span><h2 class="h2-sm">Growth Starter Pack · $99</h2><p>Everything you need to see where your business stands and where it can grow. Bought separately: $25 + $99 + $75 = $199.</p>
      <ul class="checks"><li>Business Health Audit: website, Google listing and reviews</li><li>Competitor report on your top 3 local competitors</li><li>5 researched commercial account prospects</li><li>A written growth plan: what to fix first and what it costs</li></ul><p class="mini">Your audit within 2 business hours; the full pack in 3 business days. One-time payment.</p></div>
      <div class="buy"><a class="btn" href="{SVC['starter']}">Start growing · $99</a><a class="mini" href="{AUDIT}">Or just the audit · $25</a></div></article>
    <h2 class="h2-sm">One-time services</h2>
    <div class="grid three plans">{menu}</div>
    <h2 class="h2-sm">Start wherever you are</h2>
    <ol class="ladder">
      <li><b>Free</b><span>15-minute call and a quick look at your business</span></li>
      <li><b>$25</b><span>Business Audit</span></li>
      <li><b>$99</b><span>Growth Starter Pack</span></li>
      <li><b>$299 to $1,499</b><span>Website plan setup</span></li>
      <li><b>$59 to $997/mo</b><span>Managed monthly plans</span></li>
    </ol>
    <p class="note">You don't have to climb every step. Ready for a full website? <a href="/site/pricing.html">Go straight to plans</a>.</p>
  </section>
  {CTA}''', '/site/services.html')

# ---------- Referral partners ----------
page('partners.html', 'Referral partners · FlowBuilt', 'Earn a reward for every business you send to FlowBuilt that becomes a paying customer.', '''
  <section class="section">
    <p class="eyebrow">REFERRAL PARTNERS</p>
    <h1 class="h1-sm">Know business owners? Get paid for good introductions.</h1>
    <p class="lead">Accountants, insurance agents, sign and wrap shops, commercial real estate agents, consultants, equipment suppliers and FlowBuilt customers: send us a business that needs help, and earn a reward when they become a paying customer.</p>
    <table class="compare"><tr><th>They sign up for</th><th>Your reward</th></tr>
      <tr><td>Website Essentials</td><td>$50</td></tr><tr><td>Launch</td><td>$100</td></tr><tr><td>Growth</td><td>$150</td></tr><tr><td>Dominate</td><td>$200</td></tr></table>
    <p class="mini"><b>FlowBuilt customers:</b> every customer is a referral partner from day one, and can take the reward as credit on their monthly bill instead of cash.</p><p class="mini">Paid by the 15th of the month after your referral's first monthly payment clears and 30 days have passed with no refund. One reward per business. You must be 18 or older. If your profession limits referral fees, it is your job to check those rules; we can send the reward to a charity instead.</p>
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
page('about.html', 'About FlowBuilt · Our story', 'FlowBuilt was built by a service-business owner with about 15 years in the trades. Why it exists and how we work.', '''
  <section class="section about">
    <p class="eyebrow">OUR STORY</p>
    <h1 class="h1-sm">Built by someone who's been on your side of the counter.</h1>
    <p class="lead">FlowBuilt didn't start in an office. It started in a service truck.</p>
    <h2 class="h2-sm">Fifteen years in the trades</h2>
    <p>I've spent about 15 years in the service industry: commercial and residential HVAC, refrigeration, ice machines and kitchen equipment. I went from technician to owner and ran my own company, Chill Pros. I know the work from both ends: the late-night emergency calls, the quotes nobody answers, the invoices that sit unpaid and the jobs lost because nobody picked up the phone.</p>
    <h2 class="h2-sm">When things got hard, I built a way forward</h2>
    <p>Like a lot of owners, I hit a rough stretch. Work slowed down and finding the next opportunity was harder than it should have been. Instead of waiting, I started building. With AI as my assistant every step of the way, I created the tools I wished I'd always had: a website customers could book from, a simple way to send quotes and get paid, and bots that find local businesses that need help right now.</p>
    <p>Those tools brought income back in and automated a lot of the work I used to do by hand. FlowBuilt is that same system, set up for other service businesses.</p>
    <h2 class="h2-sm">How we work</h2>
    <ul class="checks">
      <li><b>Plain talk.</b> No tech jargon. You get the price and what's included in writing before anything starts.</li>
      <li><b>Month to month.</b> No long contracts. You stay because it's working.</li>
      <li><b>Honest about results.</b> We don't promise rankings, leads or revenue we can't control. We show you what we did and what changed.</li>
      <li><b>A real person.</b> You talk to the owner, not a call center.</li>
      <li><b>Your business, your brand.</b> Your website and owner screen carry your name and colors, not ours.</li>
    </ul>
    <p class="sig">B.M., Founder, FlowBuilt</p>
  </section>

  <section class="section pillars" aria-label="Three promises">
    <div class="pillar"><h2>Get found.</h2><p>Websites and online visibility: a site customers can book from, a Google profile that shows up, and a look that matches your trucks and invoices.</p></div>
    <div class="pillar"><h2>Get customers.</h2><p>Research and business opportunities: job leads, commercial accounts and local businesses that need your kind of work, with a line to open the call.</p></div>
    <div class="pillar"><h2>Get paid.</h2><p>Business management and payment tools: quotes, invoices and pay links from one owner screen, and a phone alert for every new request.</p></div>
  </section>

  <section class="section about">
    <p class="eyebrow">BUSINESS. SIMPLIFIED.</p>
    <h2 class="h2-sm">What working with us looks like</h2>
    <ol class="steps">
      <li><b>We look first.</b> A free website scan, a free 15-minute call or a $25 Business Audit. We check your website, Google listing, reviews and how customers reach you today, and tell you what's costing you calls.</li>
      <li><b>You get one clear recommendation.</b> Not a menu of everything we do: the one or two things that would help your business most, with the full price in writing.</li>
      <li><b>We build it with you.</b> You pick a design in your colors, see it on your phone and laptop, ask for changes, and approve it before it goes live.</li>
      <li><b>You run it from one screen.</b> Requests, quotes, jobs, invoices and payments in one place, with your name and logo on it.</li>
      <li><b>We keep it working.</b> Hosting, updates and monthly changes are handled. Want more work? Add researched leads any time. Cancel any month.</li>
    </ol>

    <h2 class="h2-sm">What we can do for you</h2>
    <table class="compare stack-sm">
      <tr><th>If this sounds like you</th><th>What we do</th><th>Starts at</th></tr>
      <tr><td>No website, or only a Facebook page</td><td>A professional website with a quote form and phone alerts</td><td>$299 + $99/mo</td></tr>
      <tr><td>Website is broken, slow, hacked or outdated</td><td>Fix it (small fix or Site Rescue) or rebuild it</td><td>$149 one time</td></tr>
      <tr><td>Quotes and invoices live on paper or in your head</td><td>Owner screen: quotes, booking, invoices and pay links</td><td>$59/mo</td></tr>
      <tr><td>Phone isn't ringing enough</td><td>Researched job leads and commercial account prospects</td><td>$49 for 10</td></tr>
      <tr><td>Not showing up on Google</td><td>Google profile tune-up and a competitor report</td><td>$99 one time</td></tr>
      <tr><td>Ready for the whole system</td><td>Website, owner screen, leads, follow-up and ads, managed for you</td><td>$399 + $199/mo</td></tr>
    </table>

    <h2 class="h2-sm">Our capabilities</h2>
    <ul class="checks">
      <li>Custom websites for service trades, built phone-first, with quote requests and online booking</li>
      <li>Owner screens in your own brand: requests, quotes, jobs, invoices and Square pay links</li>
      <li>Instant phone alerts when a customer reaches out</li>
      <li>Lead research bots that find local businesses with broken or missing websites, new licenses and repair needs</li>
      <li>Website and Google profile audits with screenshots and fixes in priority order</li>
      <li>Branding: logo cleanup, colors, fonts and digital business cards</li>
      <li>Google Ads and Local Services Ads setup and management (Dominate plan)</li>
      <li>Nationwide service, targeted to your own city, ZIP codes and service area</li>
    </ul>
    <p class="note">What we don't do yet, so you're never surprised: we don't send automatic text messages or automatic review requests. Follow-ups and review requests on our Growth plan are done by a person, for you.</p>

    <h2 class="h2-sm">The fine print</h2>
    <ul class="facts">
      <li>FlowBuilt is a dba of Chill Professionals LLC, a Texas limited liability company.</li>
      <li>We serve businesses nationwide and target each customer's own service area.</li>
      <li>Payments are handled securely by Square. We never see or store your card number.</li>
      <li>Results vary by business, market and effort. FlowBuilt does not guarantee a number of leads, sales, rankings or revenue.</li>
      <li>Leads and prospects are researched opportunities, not guaranteed customers.</li>
      <li>Sample designs on this site use made-up businesses and data.</li>
      <li>Contact: <a href="mailto:satxnewopenings@gmail.com">satxnewopenings@gmail.com</a></li>
      <li>Full <a href="/site/legal.html">terms</a>, <a href="/site/legal.html#privacy">privacy policy</a> and <a href="/site/legal.html#disclaimers">disclaimers</a>.</li>
    </ul>
  </section>
  {CTA}'''.replace('{CTA}', CTA), '/site/about.html')

# ---------- Work ----------
page('work.html', 'Our work · FlowBuilt', 'Live client example and interactive sample builds: an HVAC company website and owner screen, and an auto shop on a phone.', f'''
  <section class="section">
    <p class="eyebrow">OUR WORK</p>
    <h1 class="h1-sm">See it working.</h1>
    <p class="lead">A live client site, plus sample builds you can click through. The samples use made-up businesses and data so you can see the features without anyone's private information.</p>
    <article class="card work-live"><div><span class="tag-inline">LIVE CLIENT</span><h2>V Performance <span class="sub2">· San Antonio auto shop</span></h2><p>Quote requests by vehicle, online estimate approval, work orders, invoices and payments, all in one system.</p></div><a class="btn" href="{LIVE}" target="_blank" rel="noopener noreferrer">Visit the live site ↗</a></article>
    <h2 class="h2-sm">Interactive samples</h2>
    <div class="grid three work-grid">
      <a class="card demo" href="/site/demo/hvac.html" target="_blank" rel="noopener"><img src="/site/work/hvac-site.jpg" alt="Sample HVAC company website" width="1200" height="750" loading="lazy"><b>HVAC company · website</b><span>What their customers see: book a repair, pick a time, get a price first.</span><span class="go">Open the sample ↗</span></a>
      <a class="card demo" href="/site/demo/hvac-owner.html" target="_blank" rel="noopener"><img src="/site/work/hvac-owner.jpg" alt="Sample HVAC company owner screen in their own brand colors" width="1200" height="883" loading="lazy"><b>Same company · owner screen</b><span>What the owner sees, in their own colors: requests, quotes, invoices and leads.</span><span class="go">Open the sample ↗</span></a>
      <a class="card demo" href="/site/demo/auto.html" target="_blank" rel="noopener"><img src="/site/work/auto-phone.jpg" alt="Sample auto shop website on a phone" width="390" height="844" loading="lazy" class="tall"><b>Auto shop · on a phone</b><span>Built for phones first: tap to call, pick a service, book a time.</span><span class="go">Open the sample ↗</span></a>
    </div>
    <h2 class="h2-sm" id="rescue-process">Site Rescue: what we actually do</h2>
    <ol class="steps">
      <li><b>Snapshot.</b> We screenshot every page as it is today, with the date, so you can see the before.</li>
      <li><b>Lock it down.</b> New passwords for the website, hosting and email; unknown admin accounts removed.</li>
      <li><b>Clean it.</b> Spam pages, malware and broken redirects removed; plugins and themes updated.</li>
      <li><b>Fix it.</b> Missing images, styles and forms restored; contact and quote forms tested.</li>
      <li><b>Report.</b> A before-and-after report with screenshots and what we changed, in plain English.</li>
    </ol>
    <p class="note">No website can be guaranteed hack-proof. We reduce the risk and keep your site updated while you're on a monthly plan.</p>
  </section>
  {CTA}''', '/site/work.html')

# ---------- Book ----------
page('book.html', 'Book a free call · FlowBuilt', 'Book a free 15-minute call with FlowBuilt.', '''
  <section class="section book">
    <div>
      <p class="eyebrow">BOOK A FREE 15-MINUTE CALL</p>
      <h1 class="h1-sm">Pick a time. We'll call you.</h1>
      <p>15 minutes, no pressure. We look at what you have now and tell you honestly whether a new site, the software or more leads would help.</p>
      <p class="note">This call is free. The written Business Audit ($25 introductory) is a separate, optional report.</p>
      <p class="note">Prefer email? <a href="mailto:satxnewopenings@gmail.com">satxnewopenings@gmail.com</a></p>
    </div>
    <form id="book-form" class="card form" novalidate>
      <div class="two"><label>Your name<input name="name" required maxlength="120" autocomplete="name"></label><label>Business name<input name="business" required maxlength="160" autocomplete="organization"></label></div>
      <div class="two"><label>Phone<input name="phone" type="tel" maxlength="40" autocomplete="tel"></label><label>Email<input name="email" type="email" maxlength="160" autocomplete="email"></label></div>
      <label>What do you need?<select name="want"><option value="website">A new website</option><option value="leads">More jobs (leads)</option><option value="both">Both</option></select></label>
      <div class="two"><label>Best day<input name="day" type="date"></label><label>Best time<select name="time"><option>Morning (8–11)</option><option>Midday (11–2)</option><option>Afternoon (2–5)</option><option>Evening (5–7)</option></select></label></div>
      <label>City and service area<input name="website" maxlength="200" placeholder="Your city, or your website if you have one"></label>
      <label>Anything we should know?<textarea name="about" rows="3" maxlength="1500"></textarea></label>
      <label class="hp" aria-hidden="true">Company site<input name="company_site" tabindex="-1" autocomplete="off"></label>
      <button type="submit" class="btn">Book my free call</button>
      <p id="book-status" class="status" role="status" aria-live="polite"></p>
      <p class="fine">By sending this you agree we may call, text or email you about your request. Message and data rates may apply. Reply STOP to opt out of texts. We never sell your information. See our <a href="/site/legal.html#privacy">privacy policy</a>.</p>
    </form>
  </section>''', '')

# ---------- Audit ----------
page('audit.html', 'Free website scan and Business Audit · FlowBuilt', 'Get a free scan of your website: the 3 biggest problems costing you calls, within 1 business day. Want everything? The full Business Audit is $25 introductory.', '''
  <div id="paid-banner" class="paid" hidden role="status"><b>Payment received. Thank you!</b> Reply to your Square receipt with your website and business name, and your report arrives within 2 business hours (next morning if you ordered after 5 PM).</div>
  <section class="section book" id="scan">
    <div>
      <p class="eyebrow">FREE WEBSITE SCAN</p>
      <h1 class="h1-sm">Is your website losing you jobs? Find out free.</h1>
      <p class="lead">Send us your website. We check it and your Google listing and send back the <b>3 biggest problems</b> we find, in plain English, within 1 business day.</p>
      <ul class="checks"><li>Quote or contact form not working</li><li>"Not secure" warnings or an expired certificate</li><li>Broken or hard to use on phones</li><li>Wrong phone number or hours on Google</li><li>Old software or a domain about to expire</li></ul>
      <p class="note">Free. No obligation. We only look at what's public; we never log in to or test your systems.</p>
      <details class="sample"><summary>See a sample scan report</summary><img src="/site/sample-scan.jpg" alt="Sample free website scan report for an example HVAC company, showing 3 problems with fixes" width="864" height="1080" loading="lazy" class="sample-img"></details>
    </div>
    <form id="scan-form" class="card form" novalidate>
      <label>Your website<input name="website" required maxlength="200" placeholder="yourbusiness.com" inputmode="url" autocomplete="url"></label>
      <div class="two"><label>Your name<input name="name" required maxlength="120" autocomplete="name"></label><label>Business name<input name="business" required maxlength="160" autocomplete="organization"></label></div>
      <div class="two"><label>Phone<input name="phone" type="tel" maxlength="40" autocomplete="tel"></label><label>Email<input name="email" type="email" maxlength="160" autocomplete="email"></label></div>
      <input type="hidden" name="want" value="scan">
      <label class="hp" aria-hidden="true">Company site<input name="company_site" tabindex="-1" autocomplete="off"></label>
      <button type="submit" class="btn">Send my free scan</button>
      <p id="scan-status" class="status" role="status" aria-live="polite"></p>
      <p class="fine">By sending this you agree we may call, text or email you about your scan. Message and data rates may apply. Reply STOP to opt out of texts. We never sell your information. See our <a href="/site/legal.html#privacy">privacy policy</a>.</p>
    </form>
  </section>
  <section class="section">
    <p class="eyebrow">WANT EVERYTHING? BUSINESS AUDIT · $25</p>
    <h2 class="h2-sm">See your business the way customers do.</h2>
    <p>A written report on your website, Google listing and reviews. Every finding has a screenshot and a plain-English note underneath explaining what it means and how to fix it.</p>
    <div class="founding"><b>$25 introductory price</b> (regular $49). Buy any FlowBuilt plan within 30 days and the $25 counts toward your setup fee.</div>
    <ol class="steps">
      <li><b>Your website on a phone and a laptop.</b> Screenshots of what customers see, with notes on what's broken, slow or confusing.</li>
      <li><b>Your Google listing.</b> Hours, photos, categories and reviews, and what's missing.</li>
      <li><b>How easy you are to hire.</b> Can a customer call, request a quote or book in under a minute?</li>
      <li><b>Your top 5 fixes, in order.</b> What to fix first. Many you can do yourself for free.</li>
      <li><b>Back to you within 2 business hours</b> as a branded PDF, by email. Order after 5 PM or on a weekend and it's ready by 10 AM the next business day.</li>
    </ol>
    <p class="note">We only review what's publicly visible. We never log in to or test the security of your systems without your written permission. Findings describe what we observed on the date checked.</p>
    <div class="row"><a class="btn" href="https://square.link/u/KdDrM41t">Get my full audit · $25</a><a class="btn ghost" href="/site/pricing.html">See all pricing</a></div>
  </section>''', '/site/audit.html')

# ---------- Legal ----------
page('legal.html', 'Terms, privacy and disclaimers · FlowBuilt', 'FlowBuilt terms of service, privacy policy and disclaimers.', '''
  <section class="section legal">
    <p class="eyebrow">LEGAL</p>
    <h1 class="h1-sm">Terms, privacy and disclaimers</h1>
    <p class="note">Last updated December 5, 2026. FlowBuilt is a dba of Chill Professionals LLC, a Texas limited liability company ("FlowBuilt", "we"). These summaries are written in plain English; your signed service agreement controls if anything conflicts.</p>
    <h2 class="h2-sm" id="terms">Terms of service</h2>
    <ol>
      <li><b>Scope.</b> We provide what's in your written plan or proposal. Anything else is quoted in writing before we start.</li>
      <li><b>Payment.</b> Setup fees are paid before work starts. Monthly plans bill on the same day each month, starting on launch day, and are month to month. Payments are processed by Square; we never see or store your full card number.</li>
      <li><b>Timelines.</b> Timelines depend on you sending content, logins and approvals. Delays on your side move the timeline.</li>
      <li><b>Included changes.</b> Each plan includes the monthly change hours listed on the pricing page. Unused hours don't roll over. Larger work is quoted first.</li>
      <li><b>Cancellation.</b> Cancel any monthly plan with notice before your next billing date. Setup fees are non-refundable once work has started. When you cancel, hosting and software access end at the end of the paid month.</li>
      <li><b>Ownership.</b> You own your domain, business name, logo, photos, written content and customer data. On request after cancellation, we export your website content and customer data within 14 days. Our software, templates and code remain ours.</li>
      <li><b>Your content.</b> You confirm you have the rights to everything you send us (logos, photos, reviews, text) and that your claims (licenses, insurance, prices) are true.</li>
      <li><b>Acceptable use.</b> You won't use FlowBuilt to send spam, mislead customers or break the law, including telemarketing and texting laws.</li>
      <li><b>Limitation of liability.</b> To the extent the law allows, our total liability is limited to the fees you paid us in the 3 months before the claim, and we're not liable for lost profits or indirect damages.</li>
      <li><b>Governing law.</b> Texas law applies.</li>
    </ol>
    <h2 class="h2-sm" id="leads">Job leads and FlowFix List</h2>
    <ul>
      <li>Leads are business opportunities found from public sources and requests. They are not confirmed sales or guaranteed jobs, and buying intent must be confirmed by you.</li>
      <li>Each lead is shared with up to 3 businesses. Leads are not exclusive unless your written plan says so.</li>
      <li>If a lead has a wrong or disconnected number, tell us within 7 days and we replace it.</li>
      <li>You are responsible for following the law when you contact a lead, including do-not-call rules, the Telephone Consumer Protection Act (TCPA) and CAN-SPAM. Don't text or robocall a consumer without their consent.</li>
    </ul>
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
      <li><b>No guaranteed results.</b> We don't guarantee a number of leads, calls, sales, search rankings, reviews or revenue. Examples and projections are illustrations, not promises.</li>
      <li><b>AI tools.</b> FlowBuilt uses AI tools to help draft content, research and designs. A person reviews the work before it's delivered, but AI can make mistakes; please check facts about your business before approving.</li>
      <li><b>Audits.</b> Audit findings describe what was publicly visible on the date checked. They are not a security certification, legal opinion or guarantee.</li>
      <li><b>Security.</b> No website or software can be guaranteed hack-proof. We take reasonable steps to keep systems updated and protected.</li>
      <li><b>Third-party services.</b> Square, Google, hosting, text and email providers have their own terms and outages. We're not responsible for their services or fees, including your ad spend.</li>
      <li><b>Samples.</b> Sample websites and screens on this site use made-up businesses and data unless labeled as a live client.</li>
      <li><b>Not professional advice.</b> Nothing on this site is legal, tax or financial advice.</li>
    </ul>
    <p class="note">Questions about these terms: <a href="mailto:satxnewopenings@gmail.com">satxnewopenings@gmail.com</a></p>
  </section>''', '/site/legal.html')
print('pages written')
