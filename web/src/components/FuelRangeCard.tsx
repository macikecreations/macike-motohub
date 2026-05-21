import { Link } from 'react-router-dom'
import { IconFuel } from './icons'
import type { FuelRangeDisplay } from '../utils/fuel'
import { fmtLiters, fmtNum } from '../utils/format'

export function FuelRangeCard({
  fuel,
  bikeId,
  subtitle,
}: {
  fuel: FuelRangeDisplay
  bikeId: number
  subtitle?: string
}) {
  return (
    <div className={`fuel-range panel status-${fuel.status}`}>
      <div className="panel-head">
        <h2>
          <IconFuel size={20} className="stat-icon" /> Fuel range
        </h2>
        {subtitle && <p className="muted">{subtitle}</p>}
        {fuel.percentFull != null && (
          <span className="badge badge-muted">{fuel.percentFull}% full</span>
        )}
      </div>

      {fuel.levelLiters != null && fuel.tankLiters != null && (
        <div
          className="fuel-level-progress"
          role="progressbar"
          aria-valuenow={fuel.percentFull ?? 0}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Fuel tank level"
        >
          <div
            className="fuel-level-progress-bar"
            style={{ width: `${fuel.percentFull ?? 0}%` }}
          />
        </div>
      )}

      {fuel.status === 'ok' && fuel.kmNormal != null ? (
        <>
          <p className="countdown-main">
            ~{fmtNum(fuel.kmNormal, 0)} km{' '}
            <span className="muted">until empty (normal riding)</span>
          </p>
          {fuel.kmLow != null && fuel.kmHigh != null && (
            <p className="muted service-meta">
              Range {fmtNum(fuel.kmLow, 0)}–{fmtNum(fuel.kmHigh, 0)} km
              {fuel.kmplHard != null && fuel.kmplEco != null && (
                <>
                  {' '}
                  (hard {fmtNum(fuel.kmplHard, 0)} · eco {fmtNum(fuel.kmplEco, 0)}{' '}
                  km/L)
                </>
              )}
            </p>
          )}
          <p className="muted service-meta">
            {fuel.levelLiters != null && (
              <>
                ~{fmtLiters(fuel.levelLiters)} in tank
                {fuel.tankLiters != null && ` of ${fmtLiters(fuel.tankLiters)}`}
              </>
            )}
            {fuel.kmplNormal != null && ` · ${fmtNum(fuel.kmplNormal, 0)} km/L normal`}
            {fuel.loggedKmpl != null && (
              <>
                {' '}
                · logged this month {fmtNum(fuel.loggedKmpl, 1)} km/L
              </>
            )}
          </p>
          {fuel.litersToFull != null && fuel.litersToFull > 0 && (
            <p className="muted service-hint">
              {fmtLiters(fuel.litersToFull)} to a full tank
            </p>
          )}
        </>
      ) : (
        <p className="muted">{fuel.message}</p>
      )}

      {fuel.status === 'unknown' && (
        <Link to={`/bikes/${bikeId}/edit`} className="btn-ghost">
          Set tank &amp; fuel economy
        </Link>
      )}
    </div>
  )
}
