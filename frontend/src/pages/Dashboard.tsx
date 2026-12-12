import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api, type Activity, type Dashboard as Data } from '../api'
import { who } from '../components/AddedBy'
import { STAGE_COLOR } from '../components/Badges'
import { ACTIVITY_ICON, useToggleDone } from '../components/Timeline'
import { daysLate, dueLabel, money, parseDate, plural, relativeTime, shortMoney } from '../format'

const AXIS_WIDTH = 56

// Round axis steps (1, 2, 2.5 or 5 times a power of ten), about three of them up to the top value.
export function revenueTicks(max: number): number[] {
  if (max <= 0) return [0]
  const pow = 10 ** Math.floor(Math.log10(max / 3))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= max / 3)!
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step)
}
const tick = { fill: 'var(--axis)', fontSize: 12, fontFamily: 'Instrument Sans' }
const monthLabel = (ym: string) =>
  parseDate(`${ym}-01`).toLocaleDateString('en-US', { month: 'short' })
const monthName = (ym: string) =>
  parseDate(`${ym}-01`).toLocaleDateString('en-US', { month: 'long' })

export function Dashboard() {
  const { data } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get<Data>('/dashboard'),
    refetchOnMount: 'always', // a deal just won or a follow-up just added shows straight away
  })
  if (!data) return <main />

  return (
    <main>
      <h1 className="sr-only">Dashboard</h1>
      <div className="dash">
        <Hero data={data} />
        <div className="dash-side">
          <OpenPipeline data={data} />
          <Funnel data={data} />
        </div>
      </div>
      <div className="dash-bottom">
        <FollowUps items={data.follow_ups} today={data.today} />
        <RecentActivity items={data.recent_activity} />
      </div>
    </main>
  )
}

function Hero({ data }: { data: Data }) {
  const months = data.months.map((m) => ({ ...m, label: monthLabel(m.month) }))
  const yTicks = revenueTicks(Math.max(...data.months.map((m) => m.revenue)))
  const best = data.months.reduce((a, b) => (b.revenue > a.revenue ? b : a))
  return (
    <section className="panel hero" aria-labelledby="revenue-title">
      <div className="headline">
        <div>
          <h2 id="revenue-title" className="muted">
            Revenue won, last 12 months
          </h2>
          <div className="big num" data-testid="revenue-won">
            {money(data.won_12_months.value)}
          </div>
        </div>
        <div>
          <div className="muted">Deals won</div>
          <div className="mid num" data-testid="deals-won">
            {data.won_12_months.count}
          </div>
        </div>
        <div>
          <div className="muted">Expected revenue</div>
          <div
            className="mid num"
            style={{ color: 'var(--green-text)' }}
            data-testid="expected-revenue"
          >
            {money(data.expected_revenue)}
          </div>
        </div>
        <p className="accent">
          {best.revenue > 0
            ? `${monthName(best.month)} was the best month of the last twelve.`
            : 'No deals won in the last twelve months yet.'}
        </p>
      </div>
      <div
        role="img"
        aria-label={`Line chart of revenue won by month. ${months.map((m) => `${m.label} ${money(m.revenue)}`).join(', ')}.`}
      >
        <ResponsiveContainer width="100%" height={350}>
          <AreaChart
            data={months}
            margin={{ top: 28, right: 24, bottom: 8, left: 0 }}
            accessibilityLayer={false}
          >
            <defs>
              <linearGradient id="revenue-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="var(--green)" stopOpacity={0.22} />
                <stop offset="1" stopColor="var(--green)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            {/* band scale puts each point over its month's bar below */}
            <XAxis dataKey="label" scale="band" hide />
            <YAxis
              width={AXIS_WIDTH}
              ticks={yTicks}
              domain={[0, yTicks[yTicks.length - 1]]}
              interval={0}
              tickFormatter={shortMoney}
              tick={tick}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{ background: 'var(--panel)', borderColor: 'var(--field-line)' }}
              formatter={(v) => [money(Number(v)), 'Revenue won']}
              labelStyle={{ fontWeight: 600 }}
            />
            <Area
              type="linear"
              dataKey="revenue"
              stroke="var(--green)"
              strokeWidth={3}
              fill="url(#revenue-fill)"
              dot={{ r: 3.5, fill: 'var(--panel)', stroke: 'var(--green-text)', strokeWidth: 2 }}
              isAnimationActive={false}
            >
              {/* A label goes under its point when the line has come down to it, so it never sits on the line. */}
              <LabelList
                dataKey="revenue"
                content={({ x, y, value, index }) => {
                  const v = Number(value)
                  if (!(v > 0) || index == null) return null
                  const below = index > 0 && v < months[index - 1].revenue
                  return (
                    <text
                      x={Number(x)}
                      y={Number(y) + (below ? 20 : -10)}
                      textAnchor="middle"
                      fill="var(--ink)"
                      fontSize={11}
                      fontFamily="JetBrains Mono"
                    >
                      {shortMoney(v)}
                    </text>
                  )
                }}
              />
            </Area>
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div
        role="img"
        aria-label={`Bar chart of deals won by month. ${months.map((m) => `${m.label} ${m.deals}`).join(', ')}.`}
      >
        <ResponsiveContainer width="100%" height={150}>
          <BarChart
            data={months}
            margin={{ top: 8, right: 24, bottom: 0, left: 0 }}
            accessibilityLayer={false}
          >
            <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} />
            <YAxis
              width={AXIS_WIDTH}
              tick={false}
              axisLine={false}
              tickLine={false}
              label={{ value: 'Deals', position: 'insideTopRight', ...tick }}
            />
            <Bar
              dataKey="deals"
              fill="var(--marigold)"
              radius={[5, 5, 2, 2]}
              maxBarSize={28}
              isAnimationActive={false}
            >
              <LabelList
                dataKey="deals"
                position="insideTop"
                formatter={(v) => (Number(v) > 0 ? String(v) : '')}
                style={{
                  fill: 'var(--on-brand)',
                  fontSize: 11,
                  fontWeight: 600,
                  fontFamily: 'JetBrains Mono',
                }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}

function OpenPipeline({ data }: { data: Data }) {
  const max = Math.max(1, ...data.stages.map((s) => s.value))
  return (
    <section className="panel" aria-labelledby="open-title">
      <div className="panel-head">
        <h2 id="open-title">Open pipeline</h2>
        <b className="num" data-testid="open-pipeline">
          {money(data.open_pipeline.value)}
        </b>
      </div>
      {data.stages.map((s) => (
        <div className="track-row" key={s.stage}>
          <div className="t">
            <span>
              {s.stage} <span className="muted">{plural(s.count, 'deal')}</span>
            </span>
            <span className="num">{money(s.value)}</span>
          </div>
          <div
            className="track"
            role="img"
            aria-label={`${s.stage}: ${money(s.value)}, expected revenue ${money(s.expected_revenue)}`}
          >
            <i
              style={{ width: `${(s.value / max) * 100}%`, background: STAGE_COLOR[s.stage].fill }}
            />
            <b style={{ width: `${(s.expected_revenue / max) * 100}%` }} />
          </div>
        </div>
      ))}
      <div className="key">
        <span>
          <i style={{ background: 'var(--green)' }} />
          Value
        </span>
        <span>
          <i style={{ background: 'var(--shade-key)' }} />
          Expected revenue
        </span>
      </div>
    </section>
  )
}

function Funnel({ data }: { data: Data }) {
  const max = Math.max(1, data.funnel[0]?.value ?? 0)
  return (
    <section className="panel" aria-labelledby="funnel-title">
      <h2 id="funnel-title">Sales funnel</h2>
      <p className="muted" style={{ fontSize: 13 }}>
        Value that reached each stage. Won counts every deal ever won, not only the last 12 months.
      </p>
      <div className="steps">
        {data.funnel.map((f) => (
          <div key={f.stage}>
            <span className="num v">{shortMoney(f.value)}</span>
            <span
              className="bar"
              role="img"
              aria-label={`${f.stage}: ${money(f.value)}`}
              style={{
                height: `${Math.max(2, (f.value / max) * 120)}px`,
                background: STAGE_COLOR[f.stage].fill,
              }}
            />
            <small>{f.stage}</small>
          </div>
        ))}
      </div>
    </section>
  )
}

function recordLink(a: Activity) {
  return a.deal_id ? (
    <Link to={`/deals/${a.deal_id}`}>{a.deal_name}</Link>
  ) : (
    <Link to={`/contacts/${a.contact_id}`}>{a.contact_name}</Link>
  )
}

function FollowUps({ items, today }: { items: Activity[]; today: string }) {
  const { toggle, isChecked } = useToggleDone()
  const overdue = items.filter((a) => a.overdue).length
  return (
    <section className="panel" aria-labelledby="follow-ups-title">
      <div className="panel-head">
        <h2 id="follow-ups-title">Follow-ups</h2>
        <span
          className="muted"
          style={{ fontSize: 13, display: 'flex', gap: 6, alignItems: 'center' }}
        >
          {overdue > 0 && <span className="pill late">{overdue} overdue</span>}
          {items.length - overdue} due in the next 7 days
        </span>
      </div>
      {items.length === 0 ? (
        <p className="empty">
          Nothing to follow up. Add a follow-up date when you log an activity.
        </p>
      ) : (
        <table className="list">
          <tbody>
            {items.map((a) => (
              <tr key={a.id} className={a.overdue ? 'over' : undefined}>
                <td style={{ width: 30 }}>
                  <input
                    type="checkbox"
                    className="check"
                    aria-label={`Mark done: ${a.description}`}
                    checked={isChecked(a)}
                    onChange={() => toggle(a)}
                  />
                </td>
                <td>{a.description}</td>
                <td>{recordLink(a)}</td>
                <td className="r">
                  {a.overdue
                    ? daysLate(a.follow_up_date!, today)
                    : dueLabel(a.follow_up_date!, today)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

function RecentActivity({ items }: { items: Activity[] }) {
  return (
    <section className="panel" aria-labelledby="recent-title">
      <h2 id="recent-title">Recent activity</h2>
      {items.length === 0 ? (
        <p className="empty">Nothing has happened yet.</p>
      ) : (
        <table className="list">
          <tbody>
            {items.map((a) => {
              const Icon = ACTIVITY_ICON[a.type]
              return (
                <tr key={a.id}>
                  <td style={{ width: 40 }}>
                    <span className={`ic ${a.type}`} aria-hidden>
                      <Icon size={14} />
                    </span>
                  </td>
                  <td>{a.description}</td>
                  <td>{recordLink(a)}</td>
                  <td className="r muted">
                    {relativeTime(a.happened_at)} · {who(a.created_by)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </section>
  )
}
