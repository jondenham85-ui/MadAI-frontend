import type { Metadata } from 'next';
import Header from '@/components/layout/Header';

export const metadata: Metadata = {
  title: 'AI Business Starter Kit',
  description: 'A practical 30-day business launch workbook with customer discovery tools, pricing worksheets, and ready-to-use AI prompts.',
  alternates: { canonical: '/starter-kit' },
  openGraph: {
    title: 'MADSI AI Business Starter Kit',
    description: 'A practical 30-day launch workbook to move from idea to first sale.',
    url: 'https://www.madmadisonai.com/starter-kit',
    siteName: 'MADSI',
    type: 'website',
  },
};

const items = [
  ['30-day launch roadmap', 'A focused four-week plan to choose a customer, validate demand, build a minimum useful offer, and start selling.'],
  ['Customer discovery workbook', 'Questions and trackers to uncover urgent problems, current alternatives, and real buying signals.'],
  ['Revenue and pricing worksheets', 'Simple unit-economics and sales-target worksheets to understand contribution, break-even, and revenue scenarios.'],
  ['Customer funnel checklist', 'A practical path from first attention to checkout, delivery, and follow-up.'],
  ['Ready-to-use AI prompts', 'Prompts for niche research, offer design, outreach, content planning, and reviewing the numbers.'],
];

export default function StarterKitPage() {
  return <><Header/><main className="mad-main" style={{maxWidth:1040,paddingTop:36,paddingBottom:80}}>
    <p className="eyebrow">MADSI / DIGITAL PRODUCTS / EDITION 01</p>
    <section style={{background:'linear-gradient(135deg,#031b1e,#0b5552)',border:'1px solid #1a7770',borderRadius:24,padding:'clamp(28px,6vw,64px)',color:'#f4fffd',boxShadow:'0 24px 70px #001b1b22'}}>
      <p style={{color:'#70e5d3',fontSize:12,fontWeight:800,letterSpacing:'.2em'}}>THE PRACTICAL LAUNCH WORKBOOK</p>
      <h1 style={{fontSize:'clamp(40px,7vw,68px)',lineHeight:1.02,letterSpacing:'-.045em',maxWidth:760,margin:'22px 0'}}>Turn a good idea into a real business.</h1>
      <p style={{fontSize:19,lineHeight:1.65,color:'#d5eeea',maxWidth:700}}>A focused 30-day plan, clear revenue math, customer discovery tools, and ready-to-use AI prompts to help you move from planning to your first sale.</p>
      <div style={{display:'flex',flexWrap:'wrap',gap:14,alignItems:'center',marginTop:30}}>
        <a href="https://buy.stripe.com/cNieVfbq804M5654Vz1oI0b" style={{display:'inline-flex',alignItems:'center',gap:12,padding:'15px 23px',borderRadius:999,background:'#28d9c3',color:'#042629',fontWeight:850,textDecoration:'none'}}>Get the digital kit · $19 <span aria-hidden="true">↗</span></a>
        <span style={{fontSize:13,color:'#c3e4de'}}>One-time payment · Applicable tax added at checkout</span>
      </div>
      <p style={{fontSize:12,color:'#a8d6ce',marginTop:18}}>Secure checkout by Stripe · Instant digital access after payment verification · No subscription</p>
    </section>
    <section style={{marginTop:30,border:'1px solid #d6e5e1',borderRadius:20,padding:'30px clamp(20px,4vw,40px)',background:'#fff'}}>
      <p className="eyebrow">WHAT'S INSIDE</p><h2 style={{fontSize:32,margin:'8px 0 22px',letterSpacing:'-.03em'}}>A practical toolkit—not another motivational ebook.</h2>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(230px,1fr))',gap:16}}>
        {items.map(([title,description],i)=><article key={title} style={{padding:18,border:'1px solid #dce9e5',borderRadius:14,background:'#f7fbf9'}}>
          <p style={{fontSize:12,color:'#087f78',fontWeight:850,letterSpacing:'.14em'}}>0{i+1} / INCLUDED</p><h3 style={{fontSize:19,margin:'8px 0'}}>{title}</h3><p style={{color:'#53686a',lineHeight:1.6,margin:0}}>{description}</p>
        </article>)}
      </div>
    </section>
    <section style={{marginTop:24,border:'1px solid #d6e5e1',borderRadius:20,padding:'28px clamp(20px,4vw,40px)',background:'#f0f8f5'}}>
      <h2 style={{fontSize:26,margin:'0 0 12px'}}>Who it's for</h2><p style={{color:'#425b5a',lineHeight:1.7}}>People with a business idea, solo operators, creators, and small teams who want a structured way to test an offer and take practical steps toward their first or next customer.</p>
      <p style={{color:'#425b5a',lineHeight:1.7,marginTop:12}}><b>What it is not:</b> a promise of guaranteed income, a done-for-you business, or a substitute for legal, tax, or financial advice. Results depend on your market, offer, execution, and customer demand.</p>
    </section>
    <section style={{marginTop:24,border:'1px solid #d6e5e1',borderRadius:20,padding:'28px clamp(20px,4vw,40px)',background:'#fff',display:'flex',flexWrap:'wrap',justifyContent:'space-between',alignItems:'center',gap:20}}>
      <div><p className="eyebrow">ONE-TIME DIGITAL PURCHASE</p><h2 style={{fontSize:36,margin:'6px 0'}}>$19 <span style={{fontSize:15,color:'#53686a',fontWeight:500}}>USD + applicable tax</span></h2><p style={{color:'#53686a',margin:0}}>Secure Stripe checkout. Digital workbook delivered after payment is confirmed.</p></div>
      <a href="https://buy.stripe.com/cNieVfbq804M5654Vz1oI0b" style={{display:'inline-flex',padding:'15px 23px',borderRadius:999,background:'#06272a',color:'#fff',fontWeight:800,textDecoration:'none'}}>Buy the starter kit ↗</a>
    </section>
  </main></>;
}
