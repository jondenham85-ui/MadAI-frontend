'use client';
import {useEffect,useState} from 'react';
import Header from '@/components/layout/Header';
import {useUser} from '@/context/UserContext';
type Health={status:string;service?:string;provider?:string;model?:string};
const features=[
 {n:'01',icon:'◉',title:'Think clearly',tag:'CHAT & RESEARCH',copy:'Ask questions, explore ideas, compare options and turn uncertainty into practical next steps.'},
 {n:'02',icon:'⌘',title:'Get work done',tag:'TASKS & FARMERS',copy:'Give MADSI a goal. It can plan the work and coordinate specialist Farmers behind the scenes.'},
 {n:'03',icon:'◇',title:'Make something real',tag:'CREATE & BUILD',copy:'Draft content, explore ideas and create websites, applications and other digital projects.'}
];
const farmerGroups=[
 {icon:'◈',title:'Plan & coordinate',copy:'MADSI Commander organizes the request and brings the work together.'},
 {icon:'⌁',title:'Research & grow',copy:'Research and Revenue Farmers find useful information and help prepare next steps.'},
 {icon:'◇',title:'Build & create',copy:'Builder Farmers help turn ideas into websites, apps, content and code.'},
 {icon:'◎',title:'Run & improve',copy:'Operations and Engineer Farmers help track progress and investigate problems.'}
];
export default function HomePage(){
 const {user}=useUser();const [health,setHealth]=useState<Health|null>(null);const [checked,setChecked]=useState(false);
 useEffect(()=>{let active=true;const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),12000);fetch('/api/madsi-inference',{method:'GET',signal:controller.signal,cache:'no-store'}).then(async response=>{if(!response.ok)throw new Error('Inference health unavailable');return await response.json() as Health}).then(data=>{if(active)setHealth(data)}).catch(()=>{}).finally(()=>{clearTimeout(timer);if(active)setChecked(true)});return()=>{active=false;clearTimeout(timer);controller.abort()}},[]);
 const online=health?.status==='ready';const startHref=user?'/synth':'/signup';
 return <><Header/><main className="mad-main nx-home">
  <div className="nx-home-status"><span>MADSI · MAD SYNTHETIC INTELLIGENCE</span><span>{!checked?'CHECKING INTELLIGENCE':online?'INTELLIGENCE ONLINE':'STATUS NOT VERIFIED'}</span></div>
  <section className="nx-hero"><div className="nx-hero-copy">
   <small>ONE AI. A TEAM OF FARMERS.</small>
   <p className="nx-home-kicker">A simpler way to think, create and get things done.</p>
   {user&&<p className="nx-home-greeting">Welcome back, {user.name||'there'}. {user.role==='OWNER'&&<a href="/admin">Owner dashboard ↗</a>}</p>}
   <h1>Your ideas.<br/><span>Made into progress.</span></h1>
   <p className="nx-hero-lede">Talk to MADSI like you would a helpful teammate. Ask a question, bring a project, or describe a goal. MADSI can bring the right Farmers and tools together to help.</p>
   <div className="nx-hero-actions"><a className="nx-primary-cta" href={startHref}>{user?'Open MADSI chat':'Start free'} <b>↗</b></a><a className="nx-secondary-cta" href="/business">Explore business tools ↓</a></div>
   <div className="nx-trust"><span>FREE PLAN AVAILABLE</span><i/><span>NO CARD REQUIRED</span><i/><span>UPGRADE WHEN READY</span></div>
  </div><div className="nx-visual" aria-label="MADSI intelligence visual"><div className="nx-visual-grid"/><div className="nx-ring nx-ring-one"/><div className="nx-ring nx-ring-two"/><div className="nx-ring nx-ring-three"/><div className="nx-orb"><span>M</span><small>MADSI</small><em>ONE CONNECTED INTELLIGENCE</em></div><div className="nx-orbit-tag nx-tag-a">◉ THINK</div><div className="nx-orbit-tag nx-tag-b">⌘ PLAN</div><div className="nx-orbit-tag nx-tag-c">◇ CREATE</div><div className="nx-visual-caption">YOUR AI WORKSPACE <b>01 / 01</b></div></div></section>
  <section className="nx-home-banner nx-christmas-banner"><div><small>LIMITED CHRISTMAS FOUNDERS OFFER</small><h2>Try MADSI Premium Chat free for 7 days.</h2><p>Then $6.99/month for your first 3 paid months with code MADSI5FREE for eligible first-time subscribers. $9.99/month after that. Your regular Free plan stays free.</p></div><a href={user?"/pricing?christmas=1":"/signup?christmas=1"}>Claim your 7-day trial <b>↗</b></a></section>
  <section className="nx-capabilities" id="how-it-works"><div className="nx-section-title"><div><small>HOW MADSI HELPS</small><h2>Just tell it<br/><span>what you need.</span></h2></div><p>No need to learn a pile of tools. Start with a conversation and let MADSI help you find the next step.</p></div>
   <div className="nx-feature-grid">{features.map(f=><article key={f.n}><div className="nx-feature-meta"><span>{f.n} / CAPABILITY</span><span>{f.tag}</span></div><div className="nx-feature-icon">{f.icon}</div><h3>{f.title}</h3><p>{f.copy}</p><a href={startHref}>Try it in MADSI ↗</a></article>)}</div>
  </section>
  <section className="nx-home-banner" id="farmers"><div><small>YOUR TEAM OF SPECIALISTS</small><h2>Meet the MADSI Farmers.</h2><p>Research, planning, building, operations and quality support—all coordinated through one assistant. You stay in control and approve important actions.</p></div><a href={user?"/agents":"/#farmers"}>Explore the Farmers <b>↗</b></a></section>
  <section className="nx-capabilities"><div className="nx-section-title"><div><small>WORKING TOGETHER</small><h2>One request.<br/><span>The right support.</span></h2></div><p>MADSI can coordinate specialist capabilities in the background and bring the useful result back into one conversation.</p></div>
   <div className="nx-feature-grid">{farmerGroups.map((f,i)=><article key={f.title}><div className="nx-feature-meta"><span>0{i+1} / FARMER GROUP</span><span>MADSI TEAM</span></div><div className="nx-feature-icon">{f.icon}</div><h3>{f.title}</h3><p>{f.copy}</p></article>)}</div>
  </section>
  <section className="nx-home-banner"><div><small>FOR PEOPLE AND BUSINESSES</small><h2>Useful for everyday life. Powerful for work.</h2><p>Use MADSI for personal projects, research and creativity—or explore ways it can help organize and grow a business.</p></div><a href="/business">Explore MADSI for business <b>↗</b></a></section>
  <section className="nx-home-bottom"><div><small>START WITH WHAT YOU NEED TODAY</small><h2>Start free.<br/><span>Grow when you're ready.</span></h2><p className="mad-muted">Keep using the free plan for everyday needs. Explore paid plans when you want more capacity and advanced features.</p></div><div className="nx-hero-actions"><a className="nx-primary-cta" href={startHref}>{user?'Open chat':'Create your free account'} <b>↗</b></a><a className="nx-secondary-cta" href="/pricing">Compare plans</a></div></section>
  <footer className="nx-home-footer"><a href="/">MADSI <small>MAD SYNTHETIC INTELLIGENCE</small></a><div><a href="/synth">Chat</a><a href={user?"/agents":"/#farmers"}>Farmers</a><a href="/business">Business</a><a href="/pricing">Plans</a><a href="/developers">Developers</a><a href="/login">Sign in</a></div></footer>
 </main></>;
}
