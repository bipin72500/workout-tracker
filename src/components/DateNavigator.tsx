import { memo, useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { Modal } from './ui/Modal'
import {
  addDaysToKey,
  formatHeaderDate,
  formatMonthYear,
  getDayNumber,
  getLocalDateKey,
  getMonthGridCells,
  getWeekStripKeys,
  getWeekdayLetter,
  getWeekdayShort,
  parseLocalDateKey,
} from '../lib/dateUtils'

export interface DayIndicators {
  workout?: boolean
  diet?: boolean
  sleep?: boolean
  body?: boolean
}

interface DateNavigatorProps {
  selectedDate: string
  onSelectDate: (dateKey: string) => void
  indicatorsByDate: Map<string, DayIndicators>
  weekLabel?: string
}

const WEEKDAY_HEADERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

export const DateNavigator = memo(function DateNavigator({
  selectedDate,
  onSelectDate,
  indicatorsByDate,
  weekLabel,
}: DateNavigatorProps) {
  const todayKey = useMemo(() => getLocalDateKey(), [])
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [monthCursor, setMonthCursor] = useState(() => {
    const d = parseLocalDateKey(selectedDate)
    return { year: d.getFullYear(), month: d.getMonth() }
  })

  const weekKeys = useMemo(() => getWeekStripKeys(selectedDate), [selectedDate])
  const selectedParsed = useMemo(() => parseLocalDateKey(selectedDate), [selectedDate])
  const monthTitle = formatMonthYear(selectedParsed.getFullYear(), selectedParsed.getMonth())

  const monthCells = useMemo(
    () => getMonthGridCells(monthCursor.year, monthCursor.month),
    [monthCursor]
  )

  const openCalendar = () => {
    const d = parseLocalDateKey(selectedDate)
    setMonthCursor({ year: d.getFullYear(), month: d.getMonth() })
    setCalendarOpen(true)
  }

  const shiftMonth = (delta: number) => {
    setMonthCursor((prev) => {
      const next = new Date(prev.year, prev.month + delta, 15, 12)
      return { year: next.getFullYear(), month: next.getMonth() }
    })
  }

  const isToday = selectedDate === todayKey

  return (
    <section className="space-y-3" aria-label="Date navigation">
      {/* Live date title + Month/Year calendar button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="tabular-nums text-xl font-semibold tracking-tight sm:text-2xl">
              {formatHeaderDate(selectedDate)}
            </h1>
            {weekLabel && (
              <span
                className="tabular-nums rounded-full border px-2 py-0.5 text-[11px] font-medium"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                {weekLabel}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={openCalendar}
            className="mt-0.5 inline-flex min-h-[32px] items-center gap-1.5 text-xs font-medium transition-opacity hover:opacity-80"
            style={{ color: 'var(--text-muted)' }}
            aria-label={`Open month calendar picker (${monthTitle})`}
          >
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{monthTitle}</span>
            {!isToday && (
              <span className="ml-1 rounded-full px-1.5 py-0.5 text-[10px]" style={{ backgroundColor: 'var(--bg-surface-muted)', color: 'var(--text-secondary)' }}>
                Viewing past/future
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {!isToday && (
            <button
              type="button"
              onClick={() => onSelectDate(todayKey)}
              className="min-h-[40px] rounded-xl border px-3 text-xs font-medium transition-colors hover:opacity-85"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--accent-emerald-text)',
              }}
            >
              Today
            </button>
          )}
          <button
            type="button"
            onClick={() => onSelectDate(addDaysToKey(selectedDate, -7))}
            className="btn-touch flex h-10 w-10 items-center justify-center rounded-xl border"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
            aria-label="Previous week"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onSelectDate(addDaysToKey(selectedDate, 7))}
            className="btn-touch flex h-10 w-10 items-center justify-center rounded-xl border"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
            aria-label="Next week"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Horizontal 7-day strip */}
      <div
        className="scroll-x-contain grid grid-cols-7 gap-1.5 overflow-x-auto pb-0.5"
        role="group"
        aria-label="Week date selector"
      >
        {weekKeys.map((key) => {
          const active = key === selectedDate
          const today = key === todayKey
          const ind = indicatorsByDate.get(key)
          const hasAny = Boolean(ind?.workout || ind?.diet || ind?.sleep || ind?.body)
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectDate(key)}
              aria-pressed={active}
              aria-label={`${formatHeaderDate(key)}${hasAny ? ', has logged data' : ''}`}
              className="flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-2xl border px-1 py-2 transition-colors"
              style={
                active
                  ? {
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderColor: 'var(--accent-emerald-border)',
                      color: 'var(--text-primary)',
                    }
                  : {
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: today ? 'var(--border-strong)' : 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }
              }
            >
              <span
                className="text-[10px] font-medium uppercase tracking-wide"
                style={{ color: active ? 'var(--accent-emerald-text)' : 'var(--text-muted)' }}
              >
                <span className="hidden sm:inline">{getWeekdayShort(key)}</span>
                <span className="sm:hidden">{getWeekdayLetter(key)}</span>
              </span>
              <span className="tabular-nums text-sm font-semibold">{getDayNumber(key)}</span>
              <span className="flex h-1.5 items-center justify-center gap-0.5" aria-hidden="true">
                {ind?.workout && <span className="h-1 w-1 rounded-full" style={{ backgroundColor: '#10B981' }} />}
                {ind?.diet && <span className="h-1 w-1 rounded-full" style={{ backgroundColor: '#D9A05B' }} />}
                {ind?.sleep && <span className="h-1 w-1 rounded-full" style={{ backgroundColor: '#8B9BB4' }} />}
                {ind?.body && <span className="h-1 w-1 rounded-full" style={{ backgroundColor: 'var(--text-muted)' }} />}
              </span>
            </button>
          )
        })}
      </div>

      {/* Month Calendar Picker Modal */}
      <Modal
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        title={formatMonthYear(monthCursor.year, monthCursor.month)}
        subtitle="Dates with dots contain logged Workout, Diet, Sleep, or Body entries."
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="btn-touch flex items-center justify-center rounded-xl border"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectDate(todayKey)
                setCalendarOpen(false)
              }}
              className="min-h-[40px] rounded-xl border px-3.5 text-xs font-medium"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--accent-emerald-text)' }}
            >
              Jump to Today
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="btn-touch flex items-center justify-center rounded-xl border"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium uppercase" style={{ color: 'var(--text-muted)' }}>
            {WEEKDAY_HEADERS.map((h, i) => (
              <div key={`${h}_${i}`} className="py-1">
                {h}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {monthCells.map((cell) => {
              if (cell.day === null) return <div key={cell.key} className="min-h-[46px]" />
              const active = cell.key === selectedDate
              const ind = indicatorsByDate.get(cell.key)
              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => {
                    onSelectDate(cell.key)
                    setCalendarOpen(false)
                  }}
                  aria-pressed={active}
                  aria-label={formatHeaderDate(cell.key)}
                  className="flex min-h-[46px] flex-col items-center justify-center gap-1 rounded-xl border text-xs font-medium transition-colors"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--accent-emerald-soft)',
                          borderColor: 'var(--accent-emerald-border)',
                          color: 'var(--accent-emerald-text)',
                        }
                      : cell.isToday
                        ? {
                            backgroundColor: 'var(--bg-surface-muted)',
                            borderColor: 'var(--border-strong)',
                            color: 'var(--text-primary)',
                          }
                        : {
                            borderColor: 'transparent',
                            color: 'var(--text-secondary)',
                          }
                  }
                >
                  <span className="tabular-nums">{cell.day}</span>
                  <span className="flex h-1.5 items-center gap-0.5" aria-hidden="true">
                    {ind?.workout && <span className="h-1 w-1 rounded-full" style={{ backgroundColor: '#10B981' }} />}
                    {ind?.diet && <span className="h-1 w-1 rounded-full" style={{ backgroundColor: '#D9A05B' }} />}
                    {ind?.sleep && <span className="h-1 w-1 rounded-full" style={{ backgroundColor: '#8B9BB4' }} />}
                    {ind?.body && <span className="h-1 w-1 rounded-full" style={{ backgroundColor: 'var(--text-muted)' }} />}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 border-t pt-3 text-[11px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: '#10B981' }} /> Workout
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: '#D9A05B' }} /> Diet
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: '#8B9BB4' }} /> Sleep
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--text-muted)' }} /> Body
            </span>
          </div>
        </div>
      </Modal>
    </section>
  )
})
