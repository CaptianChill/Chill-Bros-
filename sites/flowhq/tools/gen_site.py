"""Generates the FlowBuilt public site pages (public/site/*.html). One shared header and footer.
Run: python3 tools/gen_site.py
Offer (owner-approved 2026-12-07, business plan "Get Found on Google"): free Google check -> $249 Get Found on Google
(first 5 at $149 for case-study permission, never for a review) -> $750 Get Found Package -> $1,200 Website Refresh,
plus $149/mo Keep It Fresh and $59/mo Site Care. Lead sales and the older one-time services are off the public site."""
import os
D = os.path.join(os.path.dirname(__file__), '..', 'public', 'site')
NAV = [('/site/', 'Home'), ('/site/pricing.html', 'Pricing'), ('/site/services.html', "What's included"), ('/site/work.html', 'Our work'), ('/site/about.html', 'About')]
LIVE = 'https://sa-ppf-wrap-quotes.vercel.app/vperformance'
PHONE, TEL = '(210) 904-9306', 'tel:+12109049306'

# Square checkout links, one per offer. A blank link turns that offer's button into "Book it" (the booking form).
PAY = {
    'gfog': 'https://square.link/u/p7UBTpgC',       # Get Found on Google, $249
    'founding': 'https://square.link/u/md4dA0QF',   # Get Found on Google, founding $149 (first 5)
    'package': 'https://square.link/u/v8pNn2ds',    # Get Found Package, $750
    'refresh': 'https://square.link/u/piKCrmxZ',    # Website Refresh, $1,200
    'fresh': 'https://square.link/u/IGpqgTpr',      # Keep It Fresh, $149/mo
    'care': 'https://square.link/u/mJusIPM6',       # Site Care, $59/mo (website clients)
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
  <nav aria-label="Main" class="desk">{nav}</nav>
  <div class="hdr-cta"><a href="{TEL}" class="call">{PHONE}</a><a href="/site/audit.html#check" class="btn small">Free Google check</a></div>
  <details class="menu"><summary aria-label="Menu">Menu</summary><nav aria-label="Mobile">{nav}<a href="{TEL}">Call {PHONE}</a></nav></details>
</header>
<main id="main">
{body}
</main>
<div class="callbar" aria-label="Quick contact"><a href="{TEL}" class="btn ghost">Call</a><a href="/site/audit.html#check" class="btn">Free Google check</a></div>
<footer class="foot">
  <p><b>FlowBuilt</b> · Get Found on Google, for service businesses · Based in San Antonio, Texas</p>
  <p>FlowBuilt is a dba of Chill Professionals LLC, a Texas limited liability company · <a href="{TEL}">{PHONE}</a> · <a href="mailto:chillprostx@gmail.com">chillprostx@gmail.com</a></p>
  <p><a href="/site/partners.html">Referral partners</a> · <a href="/site/legal.html">Terms of service</a> · <a href="/site/legal.html#privacy">Privacy</a> · <a href="/site/legal.html#disclaimers">Disclaimers</a> · <a href="/">Team sign-in</a></p>
  <p class="fine">Google Business Profile is a free service from Google. FlowBuilt charges only for the work we do on it, and is not affiliated with or endorsed by Google. Read Google's notice on <a href="https://support.google.com/business/answer/7163406" rel="noopener">working with a third party</a>.</p>
  <p class="fine">Results vary by business, market and effort. FlowBuilt does not guarantee rankings, calls, reviews, sales or revenue. See <a href="/site/legal.html#disclaimers">disclaimers</a>.</p>
</footer>
</body>
</html>'''
    open(os.path.join(D, file), 'w').write('\n'.join(line.rstrip() for line in html.splitlines())+'\n')

CTA = '<section class="section cta-band"><h2>Not sure where you stand on Google?</h2><p>Send us your business name. We pull up your Google listing and send back the 3 things costing you calls, free, within 1 business day.</p><div class="row"><a class="btn" href="/site/audit.html#check">Get my free Google check</a><a class="btn ghost" href="/site/book.html">Book a free call</a></div></section>'

FOUNDING = ''  # Keep special discounts in the private team menu, not the public pitch.

# The offers. Shared by Home and Pricing: edit here to change both.
# Layout: one featured $249 card (where everyone starts), then website upgrades and monthly add-ons as slim rows.
def offers():
    return f'''<article class="card plan featured" id="gfog">
      <div><div class="plan-top"><span class="tag">START HERE</span><span class="when">done in 2 to 3 business days</span></div><h3>Get Found on Google</h3><p class="amt">$249 <small>one time</small></p><p><b>For:</b> any shop that's hard to find on Google, or shows up with wrong info.</p><p><b>You get:</b> a complete, correct, active Google listing, a simple way to collect reviews every week, and a before-and-after report.</p><div class="buy">{buy('gfog', 'Pay $249 and start')}</div></div>
      <ul class="checks"><li><b>The right category</b> for the job that pays you most, so you match what people search</li><li><b>Services, hours, area and phone</b> filled in, so you show up in "open now" and the call button works</li><li><b>10+ real photos</b> of your truck, crew and jobs, so a stranger trusts you enough to call</li><li><b>Review replies and a review kit</b> (QR card and a text to send after every job)</li><li><b>Your first Google post</b> and a before-and-after report</li></ul>
    </article>
    {FOUNDING}
    <h3 class="row-head">Need a website too?</h3>
    <div class="slim" id="package"><div><b>Get Found Package · $750 <em>about 1 week</em></b><span>Everything in the $249 fix, plus a one-page website built for phones: tap-to-call, services, area, real photos, reviews and a quote form. People tap "Website" before they call; now they find one. 2 rounds of changes, and you own the domain.</span></div>{buy('package', 'Pay $750')}</div>
    <div class="slim" id="refresh"><div><b>Website Refresh · $1,200 <em>about 2 weeks</em></b><span>Your old site rebuilt, up to 5 pages, with a page for each main service, a call button and a quote form. Old links keep working, so you keep what you've earned on Google. Need more pages? We quote the scope before starting.</span></div>{buy('refresh', 'Pay $1,200')}</div>
    <p class="note">Want help keeping it updated? Optional ongoing support is available after setup. <a href="/site/book.html">Ask us what fits your business.</a></p>'''

# ---------- Home ----------
page('index.html', 'FlowBuilt: more calls from Google, for service businesses',
 'FlowBuilt fixes Google listings for HVAC, plumbing, roofing, auto, towing and other service businesses. $249 flat, done in 2 to 3 business days, you keep every login. Free Google check.', f'''
  <div id="paid-banner" class="paid" hidden role="status"><b>Payment received. Thank you!</b> Square emailed your receipt. We'll text or call you within 1 business day to get started. Questions? <a href="{TEL}">{PHONE}</a></div>
  <section class="hero">
    <p class="eyebrow">FOR HVAC, PLUMBING, ROOFING, AUTO, TOWING AND OTHER SERVICE BUSINESSES</p>
    <h1>Get found on Google.<br><span>Get the call.</span></h1>
    <p class="lead">When someone near you searches "plumber near me", Google shows 3 shops on a map, and those 3 get most of the calls. We fix your Google listing so you're in the running. <b>$249 flat, done in 2 to 3 business days, and you keep every login.</b></p>
    <div class="row"><a href="/site/audit.html#check" class="btn">Get my free Google check</a><a href="{TEL}" class="btn ghost">Call {PHONE}</a></div>
    <ul class="trust"><li>San Antonio, TX</li><li>Texas LLC</li><li>15 years in the trades</li><li>Secure Square checkout</li><li>You keep every login</li></ul>
  </section>

  <section class="section">
    <p class="eyebrow">WHY YOUR PHONE ISN'T RINGING</p>
    <h2>Customers find you on Google. Then they decide in seconds.</h2>
    <div class="grid three">
      <div class="card"><span class="num">1 · THEY SEARCH</span><h3>"AC repair near me"</h3><p>Most people looking for a trade grab their phone and search Google. They rarely scroll past the map.</p></div>
      <div class="card"><span class="num">2 · GOOGLE PICKS 3</span><h3>The map shows 3 shops</h3><p>Google says it picks them by how well the listing matches the search, how close you are, and how well known you are.</p></div>
      <div class="card"><span class="num">3 · THEY CALL ONE</span><h3>The best-looking listing wins</h3><p>Wrong category, missing hours, few photos, unanswered reviews: the call goes to the next guy, even when you show up.</p></div>
    </div>
    <p class="note">Google itself says complete, accurate listings are more likely to show up, and that nobody can pay for a better local ranking. So we fix the parts you control, by Google's rules.</p>
  </section>

  <section class="section cream">
    <p class="eyebrow">HOW IT WORKS</p>
    <h2>Four steps. You do about 10 minutes of it.</h2>
    <ol class="steps">
      <li><b>Free Google check.</b> Send your business name and city. Within 1 business day you get the 3 things on your listing most likely costing you calls.</li>
      <li><b>Pay one flat price.</b> $249, in writing, before any work starts. Secure checkout by Square.</li>
      <li><b>Add us as a Manager.</b> Two taps in your Google profile. You stay the owner, and we never ask for your password.</li>
      <li><b>We fix it, you see the proof.</b> Done in 2 to 3 business days, with a before-and-after report of every change.</li>
    </ol>
    <p class="note">Optional ongoing support is available after setup. Ask us what fits your business.</p>
  </section>

  <section class="section cream">
    <p class="eyebrow">PRICES</p>
    <h2>One flat price to start. Add more only if it helps.</h2>
    {offers()}
  </section>


  <section class="section cream" id="custom-tools">
    <p class="eyebrow">BUILT AROUND YOUR BUSINESS</p>
    <h2>Your workflow. Your own tool.</h2>
    <p class="lead">Tell us what you want to make easier. We can customize a business tool around the way you work, from taking inquiries and tracking leads to booking jobs and following up with customers.</p>
    <div class="grid three">
      <div class="card"><h3>Make it yours</h3><p>Your branding, services and day-to-day process, with the features you actually need.</p></div>
      <div class="card"><h3>Add leads if you need them</h3><p>Ask about business leads for your trade and service area. We confirm availability and fit before including them in your proposal.</p></div>
      <div class="card"><h3>Agree on the plan first</h3><p>We confirm what can be built, what is included and the price before work starts.</p></div>
    </div>
    <div class="row"><a class="btn" href="/site/book.html?plan=custom">Tell us what you need</a><a class="btn ghost" href="/site/book.html?plan=leads">Ask about lead availability</a></div>
  </section>

  <section class="section">
    <p class="eyebrow">WHY FLOWBUILT</p>
    <h2>Big agencies sell contracts. We sell a fix.</h2>
    <div class="grid three">
      <div class="card"><h3>Flat price, no contract</h3><p>$249 one time. Monthly plans are month to month. No setup fees, no surprises.</p></div>
      <div class="card"><h3>You keep every login</h3><p>Your Google profile, website and domain stay in your name. We work as a Manager, never with your password.</p></div>
      <div class="card"><h3>Run by a trade owner</h3><p>15 years in the trades, from the truck to running a San Antonio HVAC company. In person around Bexar County.</p></div>
    </div>
  </section>

  <section class="section split">
    <div>
      <p class="eyebrow">WHAT CHANGES</p>
      <h2>Proof, not promises.</h2>
      <p>Every job ends with a before-and-after report, so you see exactly what we did. Nobody honest can promise #1 on Google, and we won't. We promise the work, in writing.</p>
      <div class="row"><a class="btn ghost" href="/site/services.html">See everything we do</a></div>
    </div>
    <div class="panel ba">
      <p class="tag-inline">SAMPLE · what the $249 fix changes</p>
      <div class="ba-grid"><div><b>Before</b><ul><li>1 generic category</li><li>No hours or services listed</li><li>2 old photos</li><li>Reviews never answered</li></ul></div><div><b>After</b><ul><li>Right main + extra categories</li><li>Hours, services and area filled in</li><li>10+ real job photos</li><li>Review kit and first post live</li></ul></div></div>
    </div>
  </section>

  <section class="section">
    <p class="eyebrow">QUESTIONS OWNERS ASK</p>
    <h2>Straight answers.</h2>
    <div class="faq">
      <details><summary>Can you get me to #1 on Google?</summary><p>Nobody honest can promise that. Google says there's no way to pay for a better local ranking, and distance is out of anyone's hands. We fix everything you control and show you the before and after.</p></details>
      <details><summary>Do I have to give you my password?</summary><p>No. You add FlowBuilt as a Manager on your Google profile, which takes two taps. You stay the owner and can remove us any time.</p></details>
      <details><summary>What do I need to do?</summary><p>About 10 minutes: add us as a Manager, and text us your services, hours, service area and 10+ photos of your truck, crew and jobs. We do the rest.</p></details>
      <details><summary>I don't have a Google listing at all.</summary><p>We set one up with you. Google verifies the owner, so you'll do that step yourself, and we walk you through it.</p></details>
      <details><summary>Do I need a website?</summary><p>Not to start. Many people tap "Website" before they call, though, so if you don't have one, the $750 package adds a one-page site you own.</p></details>
      <details><summary>How fast will I see more calls?</summary><p>Changes show on Google within days. More calls usually build over weeks, and it depends on your market, your reviews and how close customers are.</p></details>
    </div>
  </section>

  <section class="section owner-note">
    <p class="eyebrow">FROM THE OWNER</p>
    <h2>I ran a trade business. Most of our calls came off Google.</h2>
    <p>I spent about 15 years in the service trades, from the truck to running my own HVAC company in San Antonio. The months the phone rang were the months our Google listing was right. Now I fix that for other owners: a flat price, done fast, and you keep every login.</p>
    <p class="sig">Brae, Founder · <a href="/site/about.html">Read the full story →</a></p>
  </section>
  {CTA}''', '/site/')

# ---------- Pricing ----------
page('pricing.html', 'Pricing · FlowBuilt', 'Three simple FlowBuilt services: Google profile help $249, new website package $750, website refresh $1,200. Start with a free Google check.', f'''
  <div id="paid-banner" class="paid" hidden role="status"><b>Payment received. Thank you!</b> Square emailed your receipt. We'll text or call you within 1 business day to get started. Questions? <a href="mailto:chillprostx@gmail.com">chillprostx@gmail.com</a></div>
  <section class="section cream">
    <p class="eyebrow">PRICING</p>
    <h1 class="h1-sm">Flat prices. Full scope in writing.</h1>
    <p class="lead">Three simple ways to improve your business online. Start with a free Google check, then choose the service you need.</p>
    {offers()}
    <h2 class="h2-sm">The fine print, in plain English</h2>
    <ul class="checks">
      <li>Payment comes before work starts. Secure checkout by Square: card, Apple Pay or Google Pay.</li>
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

    <h2 class="h2-sm" id="gfog">Get Found on Google · $249, done in 2 to 3 business days</h2>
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
    <p class="note">What we need from you: add FlowBuilt as a Manager on your profile (you stay the owner), plus your services, service area, hours and 10+ photos. The clock starts when we have them.</p>
    <div class="row">{buy('gfog', 'Pay $249 and start')}</div>

    <h2 class="h2-sm" id="package">Get Found Package · $750, about 1 week</h2>
    <p>Everything in Get Found on Google, plus a one-page website built for phones: your trade and city up top, a tap-to-call button, services, service area, 3 to 6 real photos, reviews and a contact form that sends to your email. We connect it to your Google profile, test it on a phone, give you 2 rounds of changes, then hand over every login. You buy the domain in your own name.</p>
    <div class="row">{buy('package', 'Pay $750 and start')}</div>

    <h2 class="h2-sm" id="refresh">Website Refresh or Rebrand · $1,200, about 2 weeks</h2>
    <p>Up to 5 pages (Home, Services, About, Reviews, Contact). We screenshot your old site, plan the new pages, colors and fonts with you, clean up your logo if needed, build it phone-first, and forward your old page addresses so no link breaks. 2 rounds of changes. Extra pages $75 each.</p>
    <div class="row">{buy('refresh', 'Pay $1,200 and start')}</div>

    <details class="card"><summary>Optional ongoing support after setup</summary><h2 class="h2-sm" id="fresh">Keep It Fresh</h2>
    <ul class="checks">
      <li>Every week: one Google post with a real photo, and a polite reply to every new review within 2 business days, good or bad. Holiday hours set before every holiday.</li>
      <li>Every month: hours and info checked, 4+ new photos, and a one-page report of views, calls, direction requests, website clicks and new reviews.</li>
      <li>Every quarter: a 10-minute call about which jobs you want more of.</li>
    </ul>
    <div class="row"><a class="btn" href="/site/book.html">Ask about ongoing support</a></div>

    <h2 class="h2-sm" id="care">Site Care, for websites we built</h2>
    <ul class="checks">
      <li>Every month: we check your site is up and test the call button and quote form on a phone.</li>
      <li>Up to 30 minutes of small edits: prices, hours, a new photo or a new service.</li>
      <li>We watch your domain renewal and remind you 30 days ahead, so your site never goes dark.</li>
    </ul>
    <div class="row"><a class="btn" href="/site/book.html">Ask about site care</a></div></details>

    <h2 class="h2-sm">Need a custom business tool?</h2><p>We can tailor a tool to your branding, workflow and customer needs. Optional business leads depend on your trade, service area and availability. <a href="/site/book.html?plan=custom">Tell us what you need</a>, and we will confirm the features, scope and quote with you.</p>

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
    <p class="lead">Supply houses, sign and wrap shops, bookkeepers, insurance agents and FlowBuilt clients: send us an owner who needs help. When they buy, you get a free month of Keep It Fresh ($149 value).</p>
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
    <p class="sig">Brae, Founder, FlowBuilt</p>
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
      <p>15 minutes, no pressure. Tell us about your Google listing, website or custom business tool. Need leads too? We can check what fits your trade and area.</p>
      <p class="note">We'll text or email you to confirm a time. Prefer email? <a href="mailto:chillprostx@gmail.com">chillprostx@gmail.com</a></p>
    </div>
    <form id="book-form" class="card form" novalidate>
      <div class="two"><label>Your name<input name="name" required maxlength="120" autocomplete="name"></label><label>Business name<input name="business" required maxlength="160" autocomplete="organization"></label></div>
      <div class="two"><label>Phone<input name="phone" type="tel" maxlength="40" autocomplete="tel"></label><label>Email<input name="email" type="email" maxlength="160" autocomplete="email"></label></div>
      <label>What are you interested in?<select name="want"><option value="google">Google profile help</option><option value="website">A new website or website refresh</option><option value="custom">A custom business tool</option><option value="leads">Business lead availability</option><option value="fresh">Ongoing support</option><option value="unsure">Not sure yet</option></select></label>
      <div class="two"><label>Best day<input name="day" type="date"></label><label>Best time<select name="time"><option>Morning (8–11)</option><option>Midday (11–2)</option><option>Afternoon (2–5)</option><option>Evening (5–7)</option></select></label></div>
      <label>City, or your website if you have one<input name="website" maxlength="200" placeholder="San Antonio, or yourbusiness.com"></label>
      <label>Trade and service area<input name="trade_area" maxlength="200" placeholder="For example: plumbing in San Antonio"></label>
      <label>What would you like your website or tool to help you do?<textarea name="about" rows="3" maxlength="1100" placeholder="Tell us about the features, workflow or leads you need."></textarea></label>
      <label class="lead-option"><input name="leads_requested" type="checkbox" value="yes"> Please check lead availability for my business too.</label>
      <p class="fine">Lead availability, tool features, scope and pricing are confirmed before you commit.</p>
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
    <h2 class="h2-sm">Get Found on Google · $249, done in 2 to 3 business days</h2>
    <p>Skip the check and we fix everything Google looks at: name and location by Google's rules, categories, services, hours, 10+ real photos, a review kit and your first post, with a before-and-after report. <a href="/site/services.html#gfog">See exactly what's included</a>.</p>
    {FOUNDING}
    <div class="row">{buy('gfog', 'Pay $249 and start')}<a class="btn ghost" href="/site/pricing.html">See all pricing</a></div>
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
