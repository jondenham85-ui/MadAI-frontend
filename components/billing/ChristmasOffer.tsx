export default function ChristmasOffer(){
  return <section className="mad-card" aria-label="MADSI Christmas founders offer" style={{margin:'1.5rem 0',padding:'1.25rem',border:'1px solid rgba(25,230,208,.35)',background:'linear-gradient(135deg,rgba(25,230,208,.09),rgba(3,27,30,.92))'}}>
    <p className="eyebrow">MADSI / CHRISTMAS FOUNDERS OFFER</p>
    <h2 style={{marginBottom:'.5rem'}}>Try MADSI free for 7 days.</h2>
    <p>Start a Chat plan with a 7-day free trial, then pay <strong>$6.99/month for your first 3 months</strong>, followed by $9.99/month.</p>
    <p className="mad-muted">For new subscribers. Your Christmas discount is prefilled at checkout. A payment method is required to start the trial. Applicable sales tax is calculated at checkout. Cancel anytime. The regular Free plan remains available with no card required.</p>
    <a className="mad-button" href="/signup?plan=chat&interval=month">Claim the 7-day offer</a>
  </section>;
}
