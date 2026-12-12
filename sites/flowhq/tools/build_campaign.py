"""Prepare unsent campaign files with the exact existing logo and brand palette."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import csv,json,textwrap
from urllib.parse import urlsplit,urlunsplit,parse_qsl,urlencode

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'marketing/national-launch';OUT.mkdir(parents=True,exist_ok=True)
BASE='https://flowhq-orpin.vercel.app/site/'
ADS=[
 ('01','Hard to find on Google?','See what needs attention.','$0','Request your free Google check','audit.html#check','Free preliminary review; no ranking guarantee.'),
 ('02','Unsure what to improve first?','Get a detailed business audit.','$49','Request your business audit','business-audit.html','Documented findings and priorities. 50% upfront; 50% on approval.'),
 ('03','Have a website. Need better visibility?','Improve your Google Business Profile.','$399','Discuss Google optimization','visibility.html','50% upfront; 50% on approval. Google profile itself is free.'),
 ('04','No professional website?','Google optimization + one-page website.','$999','Discuss your website','websites.html','50% upfront; 50% on approval. Scope agreed in writing.'),
 ('05','Your website needs improvement?','Make your existing website easier to use.','$1,499','Discuss your website refresh','refresh.html','50% upfront; 50% on approval. Scope agreed in writing.'),
 ('06','Need room for all your services?','Build a five-page business website.','$1,799','Discuss your five-page website','five-page-website.html','50% upfront; 50% on approval. Extra pages $125 each.'),
 ('07','Need relevant inquiries?','Match opportunities to your service area.','From $15','Check inquiry availability','standard-inquiries.html','Availability and permission verified before sale. No sales guarantee.'),
 ('08','Need a qualified exclusive opportunity?','Ask about verified exclusive leads.','From $35','Check verified lead availability','exclusive-leads.html','Qualification, permission and one-business assignment required.'),
 ('09','Need a confirmed appointment?','Ask about premium secured appointments.','From $65','Check appointment availability','secured-appointments.html','Customer confirmation and receiving-business acceptance required.'),
 ('10','Losing track of leads and follow-ups?','Plan your owner command center.','Custom quote','Request a workflow demonstration','command-center.html','Customer-specific features and integrations require scope and testing.'),
 ('11','Know an owner who needs help?','Refer an eligible one-time service.','15% reward','See referral terms','partners.html','Eligible collected initial service fees only; paid after clearance and refund period. Exclusions apply.'),
]
def font(n,bold=False): return ImageFont.truetype('C:/Windows/Fonts/'+('arialbd.ttf' if bold else 'arial.ttf'),n)
def wrapped(draw,text,y,size,width=900,color='#F1E8D6',bold=False):
 f=font(size,bold);words=text.split();lines=[];line=''
 for word in words:
  test=(line+' '+word).strip()
  if draw.textlength(test,font=f)>width and line:lines.append(line);line=word
  else:line=test
 if line:lines.append(line)
 for line in lines:draw.text((80,y),line,font=f,fill=color);y+=size*1.22
 return y
logo=Image.open(ROOT/'public/brand/flowbuilt-lockup.png').convert('RGBA')
catalog=[];copy=['# FlowBuilt national campaign drafts','Prepared December 11, 2026. Owner review required before publishing. No messages sent; no advertising spend.','']
for number,problem,solution,price,cta,path,limits in ADS:
 url=BASE+path
 parts=urlsplit(url);params=dict(parse_qsl(parts.query));params.update(utm_source='organic',utm_medium='social',utm_campaign='AD-'+number);url=urlunsplit((parts.scheme,parts.netloc,parts.path,urlencode(params),parts.fragment))
 for label,height in [('facebook-feed',1080),('instagram-feed',1350),('story',1920)]:
  canvas=Image.new('RGB',(1080,height),'#17120F');d=ImageDraw.Draw(canvas)
  brand=logo.copy();brand.thumbnail((600,125));canvas.paste(brand,(80,90),brand)
  y=230 if height<1500 else 370
  y=wrapped(d,problem,y,62,bold=True)+35
  y=wrapped(d,solution,y,40,color='#C8BAA3')+35
  y=wrapped(d,price,y,100,color='#C2D694',bold=True)+35
  y=wrapped(d,cta,y,35,bold=True)
  wrapped(d,limits,height-235,24,color='#C8BAA3')
  d.text((80,height-100),'BUILD. IMPROVE. GROW.',font=font(23,True),fill='#C2D694')
  canvas.save(OUT/f'AD-{number}-{label}.png')
 caption=f'{problem} FlowBuilt: {solution} {price}. {limits} {cta}: {url}'
 email=f'Subject: {problem}\n\nHi [first name],\n\nFlowBuilt was built by a service technician and business owner with 15 years of experience in the trades. [One verified observation with source and date; remove this placeholder before sending.]\n\n{solution} {price}. {limits}\n\nIf this matches your priority, {cta.lower()}: {url}\n\nFlowBuilt team\nchillprostx@gmail.com\n[Insert valid business postal address before sending.]\nCommercial message. Reply “unsubscribe” to stop marketing email.\n'
 script=f'0–5 sec: show the question “{problem}”\n5–15 sec: demonstrate one relevant public or fictional example and explain “{solution}”\n15–22 sec: show {price} and the relevant scope.\n22–30 sec: say “{cta}” and show the landing page. Display: {limits} Never show real customer records or imply secured inventory without confirmation.'
 (OUT/f'AD-{number}-email.txt').write_text(email,encoding='utf-8')
 (OUT/f'AD-{number}-video-script.txt').write_text(script,encoding='utf-8')
 copy+=['## AD-'+number,caption,'','LinkedIn: use the caption with one verified industry example. Facebook groups: post only where the group permits offers; follow administrator rules. Instagram: use the matching feed or story asset and landing-page link.','']
 catalog.append({'id':'AD-'+number,'problem':problem,'solution':solution,'price':price,'cta':cta,'url':url,'status':'draft-owner-review','limits':limits})
(OUT/'captions.md').write_text('\n'.join(copy),encoding='utf-8')
(OUT/'campaigns.json').write_text(json.dumps(catalog,indent=2),encoding='utf-8')
(OUT/'preview.html').write_text('<!doctype html><html lang="en"><meta charset="utf-8"><title>FlowBuilt campaign drafts</title><style>body{background:#17120f;color:#f1e8d6;font:18px Arial;padding:24px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:24px}img{width:100%}a{color:#c2d694}</style><h1>Campaign drafts · owner review required</h1><p>33 branded PNG files. No posts published.</p><main>'+''.join(f'<article><h2>{a["id"]}</h2><img src="{a["id"]}-instagram-feed.png" alt="{a["problem"]}"><p><a href="{a["url"]}">Review landing page</a></p></article>' for a in catalog)+'</main></html>',encoding='utf-8')
print('Prepared 33 PNG graphics, 11 email templates, 11 video scripts and captions.')
