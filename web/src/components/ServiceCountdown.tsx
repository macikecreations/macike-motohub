import { Link } from 'react-router-dom'
import { IconService } from './icons'
import type { ServiceDisplay } from '../utils/service'
import { fmtNum } from '../utils/format'

const STATUS_LABELS: Record<string, string> = {
  ok: 'Service OK',
  near: 'Service near',
  due: 'Service due now',
  past: 'Service overdue',
  unknown: 'Set service interval',
}

const STATUS_CLASS: Record<string, string> = {
  ok: 'badge-ok',
  near: 'badge-warn',
  due: 'badge-warn',
  past: 'badge-danger',
  unknown: 'badge-muted',
}

export function ServiceCountdown({
  service,
  bikeId,
}: {
  service: ServiceDisplay
  bikeId?: number
}) {
  const status = service.status
  const interval = service.intervalKm

  if (!interval) {
    return (
      <div className="service-countdown panel">
        <div className="panel-head">
          <h2>
            <IconService size={20} className="stat-icon" /> Next service
          </h2>
        </div>
        <p className="muted">{service.message}</p>
        {bikeId != null && (
          <Link to={`/bikes/${bikeId}/edit`} className="btn-ghost">
            Edit bike settings
          </Link>
        )}
      </div>
    )
  }

  if (service.kmSince == null && status === 'unknown') {
    return (
      <div className="service-countdown panel status-unknown">
        <div className="panel-head">
          <h2>
            <IconService size={20} className="stat-icon" /> Next service
          </h2>
          <span className="badge badge-muted">{STATUS_LABELS.unknown}</span>
        </div>
        <p className="muted">{service.message}</p>
        {bikeId != null && (
          <Link to={`/bikes/${bikeId}/edit`} className="btn-ghost">
            Set last service odometer
          </Link>
        )}
      </div>
    )
  }

  const progress = Math.min(100, Math.max(0, service.progressPercent))
  const until = service.kmUntil
  const overdue = service.kmOverdue
  const alertKm = service.alertKm

  return (
    <div className={`service-countdown panel status-${status}`}>
      <div className="panel-head">
        <h2>
          <IconService size={20} className="stat-icon" /> Next service
        </h2>
        <span className={`badge ${STATUS_CLASS[status] ?? 'badge-muted'}`}>
          {STATUS_LABELS[status] ?? status}
        </span>
      </div>

      <div
        className="service-progress"
        role="progressbar"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Progress toward next service"
      >
        <div
          className="service-progress-bar"
          style={{ width: `${progress}%` }}
        />
      </div>
      <p className="service-progress-label muted">
        {progress}% of {interval} km interval
        {service.kmSince != null &&
          ` · ${fmtNum(service.kmSince, 0)} km since last service`}
      </p>

      <div className="service-countdown-stats">
        {status === 'past' && overdue != null ? (
          <p className="countdown-main overdue">
            {fmtNum(overdue, 0)} km <span className="muted">past service</span>
          </p>
        ) : until != null ? (
          <p className="countdown-main">
            {fmtNum(until, 0)} km <span className="muted">until service</span>
          </p>
        ) : null}

        <p className="muted service-meta">
          Interval {interval} km
          {service.nextOdometer != null &&
            ` · due at ${fmtNum(service.nextOdometer, 0)} km`}
        </p>

        {alertKm != null && status !== 'past' && (
          <p className="muted service-hint">
            {status === 'near' || status === 'due'
              ? `Within your ${alertKm} km alert window.`
              : `You'll be alerted when ${alertKm} km remain.`}
          </p>
        )}
      </div>
    </div>
  )
}
