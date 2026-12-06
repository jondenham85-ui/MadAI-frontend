'use client';
import {useState} from 'react';
import {usePathname} from 'next/navigation';
import {useUser} from '@/context/UserContext';

const nav=[
 {label:'Chat',href:'/synth',icon:'◫'},
 {label:'Farmers',href:'/agents',icon:'⌘'},
 {label:'Workspace',href:'/workspace',icon:'▤'},
 {label:'Create',href:'/synth#madsi-composer',icon:'＋'},
 {label:'Intelligence',href:'/intelligence',icon:'✳'},
 {label:'Business',href:'/business',icon:'↗'},
 {label:'Settings',href:'/settings',icon:'⚙'}
];

export default function NexusWorkspace({children}:{children:React.ReactNode}){
 const {user}=useUser();
 const [more,setMore]=useState(false);
 const owner=user?.role==='OWNER';
 const pathname=usePathname();
 const chat=pathname==='/synth';
 const primary=nav.slice(0,4);
 const manage=nav.slice(4);
 const active=(href:string)=>href==='/synth'?chat:href==='/synth#madsi-composer'?false:pathname===href;
 return <div className="nx-shell">
  <aside className="nx-rail">
   <a className="nx-brand" href="/synth"><span>M</span><b>MADSI<small>NEXUS WORKSPACE</small></b></a>
   <p className="nx-label">WORKSPACE</p>
   <nav aria-label="Workspace navigation">{primary.map(n=><a key={n.label} href={n.href} className={active(n.href)?'active':''}><i>{n.icon}</i>{n.label}</a>)}</nav>
   <p className="nx-label nx-manage">MANAGE</p>
   <nav aria-label="Management navigation">{manage.map(n=><a key={n.label} href={n.href} className={active(n.href)?'active':''}><i>{n.icon}</i>{n.label}</a>)}{owner&&<a href="/admin" className={pathname==='/admin'?'active':''}><i>⌁</i>Owner command</a>}</nav>
   <div className="nx-rail-status"><i/>PERSONAL WORKSPACE</div>
  </aside>
  <div className="nx-main">
   <header className="nx-top"><span>MADSI <b>/</b> {chat?'Chat':pathname==='/settings'?'Settings':pathname==='/workspace'?'Workspace':pathname==='/agents'?'Farmers':pathname==='/admin'?'Owner command':pathname==='/business'?'Business':pathname==='/intelligence'?'Intelligence':'Workspace'}</span><div><span>YOUR WORKSPACE</span><strong>{(user?.name||'M').charAt(0).toUpperCase()}</strong></div></header>
   <main className="nx-content">
    {chat&&<section className="nx-welcome nx-chat-welcome"><div><small>YOUR INTELLIGENCE WORKSPACE</small><h1>Chat with MADSI.</h1><p>Ask a question, plan your next move, or put a Farmer to work.</p></div><a href="/agents">Meet your Farmers ↗</a></section>}
    {children}
    {chat&&<section className="nx-shortcuts" aria-label="More workspace destinations">
     <a href="/agents"><i>⌘</i><b>Your Farmer team<small>Meet specialists and review activity</small></b><em>↗</em></a>
     <a href="/workspace"><i>▤</i><b>Continue your work<small>Open saved projects and files</small></b><em>↗</em></a>
     <a href="/intelligence"><i>✳</i><b>Explore intelligence<small>Discover MADSI capabilities</small></b><em>↗</em></a>
    </section>}
   </main>
  </div>
  <nav className="nx-mobile" aria-label="Primary mobile navigation">
   <a href="/synth" aria-current={chat?'page':undefined}><i>◫</i><small>Chat</small></a>
   <a href="/agents" aria-current={pathname==='/agents'?'page':undefined}><i>⌘</i><small>Farmers</small></a>
   <a href="/workspace" aria-current={pathname==='/workspace'?'page':undefined}><i>▤</i><small>Work</small></a>
   <a href="/business" aria-current={pathname==='/business'?'page':undefined}><i>↗</i><small>Business</small></a>
   <button onClick={()=>setMore(v=>!v)} aria-expanded={more}><i>•••</i><small>More</small></button>
  </nav>
  {more&&<div className="nx-more"><a href="/synth#madsi-composer" onClick={()=>setMore(false)}>＋ Create</a><a href="/intelligence" onClick={()=>setMore(false)}>Intelligence</a><a href="/pricing" onClick={()=>setMore(false)}>Plans & billing</a>{owner&&<a href="/admin" onClick={()=>setMore(false)}>Owner command</a>}<a href="/settings" onClick={()=>setMore(false)}>Settings</a><button onClick={()=>setMore(false)}>Close</button></div>}
 </div>;
}
