import { Link } from 'react-router-dom'

const SUPPORT_EMAIL = 'mykbullox1167@gmail.com'

export function SupportPage() {
  return (
    <div className="page narrow">
      <h1>Contact support</h1>
      <p className="muted">Macike Motohub — help &amp; feedback</p>

      <section className="panel form-stack">
        <h2>Email</h2>
        <p>
          <a href={`mailto:${SUPPORT_EMAIL}?subject=Motohub%20support`}>
            {SUPPORT_EMAIL}
          </a>
        </p>
        <p className="muted field-hint">
          Include your username and what you were doing (e.g. Log trip, dashboard).
        </p>
      </section>

      <section className="panel form-stack">
        <h2>Common fixes</h2>
        <ul className="support-list">
          <li>
            <strong>Cannot sign in</strong> — Check internet; confirm the site opens in
            Chrome: <a href="https://motohub.macike.space">motohub.macike.space</a>
          </li>
          <li>
            <strong>Blank Log screen</strong> — Add a bike first under Bikes; pull down
            to refresh in the app.
          </li>
          <li>
            <strong>Wrong pay / distance</strong> — Check trip usage (Business vs Personal)
            and Savitok/Bolt category on Log.
          </li>
          <li>
            <strong>Service reminders</strong> — Set service interval on bike edit page.
          </li>
        </ul>
      </section>

      <section className="panel form-stack">
        <h2>Server status</h2>
        <p className="muted field-hint">
          App version loads the live website from your VPS. Deploy updates with{' '}
          <code>git pull</code> on the server, then refresh the app.
        </p>
      </section>

      <p className="muted">
        <Link to="/more">← Back to More</Link>
      </p>
    </div>
  )
}
