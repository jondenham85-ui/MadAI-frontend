'use client';
import {useEffect,useState} from 'react';
import Header from '@/components/layout/Header';
import ChristmasOffer from '@/components/billing/ChristmasOffer';
import {useUser} from '@/context/UserContext';
type Health={status:string;service?:string;provider?:string;model?:string};
const features=[
 {n:'01',icon:'◉',title:'Think with MADSI',tag:'INTELLIGENCE',copy:'Get clear answers, explore decisions and turn complex questions into practical next steps.'},
 {n:'02',icon:'⌘',title:'Move work forward',tag:'TASKS & WORKFLOWS',copy:'Turn a goal into an organized task list. Recurring workflows are available on Tasks and higher plans, with approval before scheduled runs.'},
 {n:'03',icon:'◇',title:'Create real things',tag:'BUILD & CREATE',copy:'Create website, application, code and game source, then review and refine the work in your workspace. Generated source is not automatically published.'},
 {n:'04',icon:'◎',title:'Keep your momentum',tag:'CONTINUITY',copy:'Return to conversations, projects and useful context without starting from zero.'}
];

export default function HomePage(){
 const {user}=useUser();const [health,setHealth]=useState<Health|null>(null);const [checked,setChecked]=useState(false);
 useEffect(()=>{let active=true;const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),12000);fetch('/api/madsi-inference',{method:'GET',signal:controller.signal,cache:'no-store'}).then(async response=>{if(!response.ok)throw new Error('Inference health unavailable');return await response.json() as Health}).then(data=>{if(active)setHealth(data)}).catch(()=>{}).finally(()=>{clearTimeout(timer);if(active)setChecked(true)});return()=>{active=false;clearTimeout(timer);controller.abort()}},[]);
 const online=health?.status==='ready';
 const startHref=user?'/synth':'/signup';
 return <><Header/><main className="mad-main nx-home">
  <div className="nx-home-status"><span>MADSI · SYNTHETIC INTELLIGENCE</span><span>{!checked?'CHECKING SYSTEM':online?'INTELLIGENCE ONLINE':'INTELLIGENCE UNVERIFIED'}</span></div>
  <section className="nx-hero"><div className="nx-hero-copy">
   <small>MADSI · MAD SYNTHETIC INTELLIGENCE</small><p className="nx-home-kicker">One intelligence. More momentum.</p>
   {user&&<p className="nx-home-greeting">Welcome back, {user.name||'there'}. {user.role==='OWNER'&&<a href="/admin">Owner command ↗</a>}</p>}
   <h1>Stop juggling AI tools.<br/><span>Start getting work done.</span></h1>
   <p className="nx-hero-lede">MADSI brings intelligent chat, task workflows and creation tools into one workspace. Start free, give MADSI a goal, and use its Farmers to research, plan or create a useful first deliverable.</p>
   <div className="nx-hero-actions"><a className="nx-primary-cta" href={startHref}>{user?'Open your workspace':'Start free'} <b>↗</b></a><a className="nx-secondary-cta" href="/pricing">See plans & pricing ↓</a></div>
   <div className="nx-trust" aria-label="Free plan details"><span>FREE PLAN · 20 CHATS / DAY</span><i/> <span>3 TASKS / DAY</span><i/> <span>NO CARD REQUIRED</span></div>
  </div><div className="nx-visual" aria-label="MADSI synthetic intelligence visual"><div className="nx-visual-grid"/><div className="nx-ring nx-ring-one"/><div className="nx-ring nx-ring-two"/><div className="nx-ring nx-ring-three"/><div className="nx-orb"><span>M</span><small>MADSI</small><em>SYNTHETIC INTELLIGENCE</em></div><div className="nx-orbit-tag nx-tag-a">◉ THINK</div><div className="nx-orbit-tag nx-tag-b">⌘ DIRECT</div><div className="nx-orbit-tag nx-tag-c">◇ CREATE</div><div className="nx-visual-caption">CONNECTED INTELLIGENCE <b>01 / 04</b></div></div></section>
  <ChristmasOffer />
  <section className="nx-home-banner"><div><small>YOUR FIRST MADSI SESSION</small><h2>Start with one real task.</h2><p>Ask a question, outline a project, research an idea or create a first draft. Review the result, refine it, and upgrade only when you need more capacity.</p></div><a href={startHref}>{user?'Launch workspace':'Create your free account'} <b>↗</b></a></section>
  <section id="systems" className="nx-capabilities"><div className="nx-section-title"><div><small>THE MADSI SYSTEM</small><h2>From first question<br/><span>to finished work.</span></h2></div><p>One connected workspace for the thinking, planning and creating that moves your goals forward.</p></div>
   <div className="nx-feature-grid">{features.map(f=><article key={f.n}><div className="nx-feature-meta"><span>{f.n} / MODULE</span><span>{f.tag}</span></div><div className="nx-feature-icon">{f.icon}</div><h3>{f.title}</h3><p>{f.copy}</p><a href={startHref}>Explore in MADSI ↗</a></article>)}</div>
  </section>
  <section id="farmers" className="nx-capabilities nx-workforce">
   <div className="nx-section-title"><div><small>THE MADSI FARMERS</small><h2>Farmers at work.<br/><span>One intelligence in command.</span></h2></div><p>MADSI coordinates specialist Farmers to help research, plan, draft, analyze and create. You stay in control of the work and approve consequential actions.</p></div>
   <div className="nx-bot-grid">
    {[
     {n:'01',symbol:'◈',name:'MADSI Commander',role:'ORCHESTRATION',copy:'Routes goals to the right specialists, coordinates work and brings back one clear result.'},
     {n:'02',symbol:'⌁',name:'Revenue Farmer',role:'GROWTH & SALES',copy:'Researches potential opportunities and helps prepare offers, outreach drafts and a sales pipeline. It does not guarantee sales or revenue.'},
     {n:'03',symbol:'◇',name:'Product Farmer',role:'PRODUCT & SUPPLIERS',copy:'Evaluates product demand, supplier reliability, quality, shipping, costs and realistic margins before recommending products.'},
     {n:'04',symbol:'⌘',name:'Builder Farmer',role:'WEB & SOFTWARE',copy:'Helps create websites, applications, landing pages and code.'},
     {n:'05',symbol:'◎',name:'Research Farmer',role:'DISCOVERY & INSIGHT',copy:'Researches markets, competitors, trends and useful answers.'},
     {n:'06',symbol:'⛭',name:'Engineer Farmer',role:'QUALITY & REPAIR',copy:'Reviews work, investigates errors and explains proposed fixes for you to inspect before applying.'},
     {n:'07',symbol:'▦',name:'Operations Farmer',role:'WORKFLOWS',copy:'Keeps projects, tasks, handoffs and progress organized.'}
    ].map(farmer=><article className="nx-bot-card" key={farmer.n}>
     <div className="nx-bot-top"><span>{farmer.n} / FARMER</span><span> MADSI FARMERS</span></div>
     <div className="nx-bot-holo" aria-hidden="true"><i className="nx-holo-ring"/><i className="nx-holo-ring nx-holo-ring-two"/><b>{farmer.symbol}</b><em/></div>
     <small className="nx-bot-role">{farmer.role}</small><h3>{farmer.name}</h3><p>{farmer.copy}</p>
    </article>)}
   </div>
   <div className="nx-workforce-foot"><span>ONE SHARED MISSION · HUMAN REVIEW · APPROVAL BEFORE CONSEQUENT ACTIONS</span><a href={startHref}>Try the Farmers free ↗</a></div>
  </section>
  <section className="nx-home-banner"><div><small>PLANS THAT GROW WITH YOU</small><h2>Start free. Upgrade only when you need more.</h2><p>Use MADSI free for everyday chat and a few tasks. Compare paid plans only when you need more capacity, workflows or creation tools.</p></div><a href="/pricing">Compare MADSI plans <b>↗</b></a></section>
  <section className="nx-home-bottom"><div><small>YOUR NEXT CHAPTER STARTS HERE</small><h2>Bring the ambition.<br/><span>Build the next step.</span></h2></div><a href={startHref}>{user?'Enter MADSI':'Get started free'} ↗</a></section>
  <footer className="nx-home-footer"><a href="/">MADSI <small>MAD SYNTHETIC INTELLIGENCE</small></a><div><a href="/synth">Workspace</a><a href="#systems">Capabilities</a><a href="/pricing">Plans</a><a href="/developers">Developers</a><a href="/login">Sign in</a></div></footer>
 </main></>;
}
