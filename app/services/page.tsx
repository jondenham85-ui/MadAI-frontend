import type { Metadata } from 'next';
import Header from '@/components/layout/Header';

export const metadata: Metadata = {
  title: 'MADSI Business Services | Website Checkup, Quick Start & Growth',
  description: 'Practical, owner-reviewed business services from MADSI: website and lead checkups, business quick starts, and growth planning.',
  alternates: { canonical: '/services' },
};

const offers = [
  {
    name: 'Website & Lead Checkup',
    price: '$49',
    detail: 'A focused review of your public website and customer journey.',
    deliverables: [
      'Review of your homepage message and primary offer',
      'Check of calls to action and contact or lead-capture path',
      'A prioritized list of practical improvements',
      'A concise written report with the next steps',
    ],
    href: 'https://buy.stripe.com/dRm3cxam47xe1TTds51oI0e',
    featured: false,
  },
  {
    name: 'MADSI Quick Start',
    price: '$99',
    detail: 'A practical starting plan for turning a business idea or current offer into an organized next move.',
    deliverables: [
      'Clarify the target customer and the problem being solved',
      'Shape one clear starter offer and value proposition',
      'Outline a simple customer journey and first actions',
      'A prioritized 7-day action plan',
    ],
    href: 'https://buy.stripe.com/cNi14peCkg3KdCB3Rv1oI0c',
    featured: true,
  },
  {
    name: 'Business Growth Starter',
    price: '$299',
    detail: 'A deeper review and 30-day growth plan for a business ready to improve its offer and sales process.',
    deliverables: [
      'Review of the current offer, audience and sales journey',
      'A practical lead-generation and follow-up plan',
      'A 30-day action roadmap with measurable checkpoints',
      'Recommended improvements to the website and conversion path',
    ],
    href: 'https://buy.stripe.com/aFafZjbq83gY6a9fAd1oI0d',
    featured: false,
  },
];

export default function ServicesPage() {
  return <><Header/><main className="mad-main" style={{maxWidth:1120,paddingTop:42,paddingBottom:90}}>
    <header style={{maxWidth:820,margin:'0 auto 42px',textAlign:'center'}}>
      <p className="eyebrow">MADSI / BUSINESS SERVICES</p>
      <h1 style={{fontSize:'clamp(38px,7vw,66px)',lineHeight:1.05,letterSpacing:'-.045em',margin:'14px 0'}}>Practical help. <span style={{color:'#159d91'}}>Clear next steps.</span></h1>
      <p style={{fontSize:18,lineHeight:1.7,color:'var(--muted)'}}>Choose a focused service to improve your website, organize your launch, or build a more intentional path to growth. Every package is a one-time purchase—not a subscription.</p>
    </header>
    <section style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,290px),1fr))',gap:18}}>
      {offers.map((offer) => <article key={offer.name} style={{display:'flex',flexDirection:'column',border:offer.featured?'1px solid #18b9a9':'1px solid var(--line)',borderRadius:22,padding:26,background:offer.featured?'linear-gradient(155deg,#e8faf6,#fff 65%)':'var(--surface,#fff)',boxShadow:offer.featured?'0 16px 40px #0b777015':'none'}}>
        <p className="eyebrow">{offer.featured?'MOST POPULAR STARTING POINT':'ONE-TIME SERVICE'}</p>
        <h2 style={{fontSize:25,margin:'10px 0 4px'}}>{offer.name}</h2>
        <p style={{fontSize:42,fontWeight:850,letterSpacing:'-.04em',margin:'10px 0'}}>{offer.price}<span style={{fontSize:13,fontWeight:500,color:'var(--muted)'}}> USD · one time</span></p>
        <p style={{color:'var(--muted)',lineHeight:1.65,minHeight:54}}>{offer.detail}</p>
        <h3 style={{fontSize:14,margin:'18px 0 10px'}}>What you'll receive</h3>
        <ul style={{paddingLeft:20,margin:'0 0 24px',lineHeight:1.8,flex:1}}>
          {offer.deliverables.map((item)=><li key={item}>{item}</li>)}
        </ul>
        <a href={offer.href} style={{display:'block',textAlign:'center',padding:'14px 18px',borderRadius:999,background:offer.featured?'#28d9c3':'#06272a',color:offer.featured?'#042629':'#fff',fontWeight:800,textDecoration:'none'}}>Get started · {offer.price} ↗</a>
        <p style={{fontSize:12,lineHeight:1.55,color:'var(--muted)',margin:'12px 0 0'}}>Secure Stripe checkout. Applicable tax is calculated where MADSI is registered to collect it.</p>
      </article>)}
    </section>
    <section style={{marginTop:30,border:'1px solid var(--line)',borderRadius:20,padding:26,background:'var(--surface,#fff)'}}>
      <h2 style={{fontSize:22,margin:'0 0 10px'}}>What happens after checkout?</h2>
      <ol style={{paddingLeft:22,lineHeight:1.85,color:'var(--muted)'}}>
        <li>Stripe confirms your one-time payment securely.</li>
        <li>Your order is recorded for MADSI owner review.</li>
        <li>The MADSI team reviews the package and any information supplied, then organizes the work and next steps.</li>
      </ol>
      <p style={{fontSize:13,lineHeight:1.6,color:'var(--muted)',marginTop:14}}>These are defined service packages, not guarantees of leads, sales, rankings, or revenue. Delivery timing and any additional information needed will be confirmed after order review. Customer email and SMS automation is not enabled yet.</p>
    </section>
    <p style={{textAlign:'center',marginTop:28,color:'var(--muted)',fontSize:14}}>Looking for the self-guided workbook instead? <a href="/starter-kit" style={{color:'#087f78',fontWeight:700}}>Explore the $19 MADSI Business Starter Kit ↗</a></p>
  </main></>;
}
