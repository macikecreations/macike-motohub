import type { DashboardChartDay } from '../api/types'
import { fmtKes, fmtNum } from '../utils/format'

const CHART_DAYS = 7
const CHART_BAR_MAX_PX = 100

function maxOf(values: number[]): number {
  const m = Math.max(...values, 0)
  return m > 0 ? m : 1
}

function shortDayLabel(day: DashboardChartDay): string {
  const d = new Date(`${day.date}T12:00:00`)
  return d.toLocaleDateString('en-GB', { weekday: 'short' })
}

function BarChart({
  title,
  subtitle,
  days,
  getValue,
  formatValue,
  className,
}: {
  title: string
  subtitle: string
  days: DashboardChartDay[]
  getValue: (d: DashboardChartDay) => number
  formatValue: (n: number) => string
  className: string
}) {
  const values = days.map(getValue)
  const peak = maxOf(values)

  return (
    <article className={`dash-chart panel ${className}`}>
      <header className="dash-chart-head">
        <h2>{title}</h2>
        <p className="muted">{subtitle}</p>
      </header>
      <div
        className="dash-chart-bars"
        role="img"
        aria-label={title}
        style={{ gridTemplateColumns: `repeat(${days.length}, 1fr)` }}
      >
        {days.map((day) => {
          const v = getValue(day)
          const barPx =
            v > 0 ? Math.max(6, Math.round((v / peak) * CHART_BAR_MAX_PX)) : 0
          return (
            <div key={day.date} className="dash-chart-bar-wrap">
              <span className="dash-chart-bar-value" title={formatValue(v)}>
                {v > 0 ? formatValue(v) : '—'}
              </span>
              <div className="dash-chart-bar-track">
                {barPx > 0 ? (
                  <div
                    className="dash-chart-bar"
                    style={{ height: `${barPx}px` }}
                    title={`${day.label}: ${formatValue(v)}`}
                  />
                ) : (
                  <span className="dash-chart-bar-empty" aria-hidden>
                    —
                  </span>
                )}
              </div>
              <span className="dash-chart-bar-label">{shortDayLabel(day)}</span>
              <span className="dash-chart-bar-date muted">{day.label}</span>
            </div>
          )
        })}
      </div>
    </article>
  )
}

export function DashboardCharts({ days }: { days: DashboardChartDay[] }) {
  if (!days.length) return null

  const week = days.slice(-CHART_DAYS)

  return (
    <section className="dashboard-charts">
      <p className="muted dash-charts-hint">Scroll sideways for more charts →</p>
      <div className="dash-charts-row">
        <BarChart
          title="Trips"
          subtitle="Last 7 days · count per day"
          days={week}
          getValue={(d) => d.trips}
          formatValue={(n) => String(n)}
          className="chart-trips"
        />
        <BarChart
          title="Distance"
          subtitle="Last 7 days · km from trips"
          days={week}
          getValue={(d) => Number(d.km)}
          formatValue={(n) => fmtNum(n, 1)}
          className="chart-km"
        />
        <BarChart
          title="Delivery pay"
          subtitle="Last 7 days · Savitok earnings"
          days={week}
          getValue={(d) => Number(d.earnings)}
          formatValue={(n) => fmtKes(n)}
          className="chart-earnings"
        />
      </div>
    </section>
  )
}
