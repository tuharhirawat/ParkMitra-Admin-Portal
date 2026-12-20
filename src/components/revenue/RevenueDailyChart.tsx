import React, { useMemo, useState } from 'react';
import { BarChart3, Table as TableIcon } from 'lucide-react';
import { AdminRevenueDay } from '../../types';
import {
  buildFullMonthDailySeries,
  formatCompactINR,
  formatINR,
  formatRevenueMonthLabel,
  formatRevenuePlainDate,
  getCurrentIstDateString,
} from '../../utils/revenue';

export interface RevenueDailyChartProps {
  month: string;
  daily: AdminRevenueDay[];
}

export const RevenueDailyChart: React.FC<RevenueDailyChartProps> = ({ month, daily }) => {
  const [showTable, setShowTable] = useState(false);
  const [activeDate, setActiveDate] = useState<string | null>(null);

  const series = useMemo(() => buildFullMonthDailySeries(month, daily), [month, daily]);
  const todayIst = useMemo(() => getCurrentIstDateString(), []);
  const monthLabel = useMemo(() => formatRevenueMonthLabel(month), [month]);

  const maxGbv = useMemo(() => {
    let max = 0;
    for (const day of series) {
      if (day.gbv > max) max = day.gbv;
    }
    return max;
  }, [series]);

  const totalGbv = useMemo(
    () => series.reduce((sum, day) => sum + (day.gbv || 0), 0),
    [series]
  );

  const totalBookings = useMemo(
    () => series.reduce((sum, day) => sum + (day.bookings || 0), 0),
    [series]
  );

  const daysCount = series.length;

  const isTickDay = (dayNumber: number) => {
    if (dayNumber === 1 || dayNumber === daysCount) return true;
    return dayNumber % 5 === 0 && daysCount - dayNumber >= 2;
  };

  return (
    <section
      aria-labelledby="revenue-daily-chart-heading"
      className="pm-card-solid p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id="revenue-daily-chart-heading" className="type-card-title text-[var(--text)]">
            Daily bookings
          </h2>
          <p className="type-meta text-[var(--text-muted)] mt-0.5 tabular-nums">
            {monthLabel} · {formatINR(totalGbv)} across {totalBookings.toLocaleString('en-IN')}{' '}
            {totalBookings === 1 ? 'booking' : 'bookings'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowTable((prev) => !prev)}
          aria-pressed={showTable}
          className="pm-btn-ghost-pill !min-h-[40px] !px-3.5 text-xs shrink-0 self-start sm:self-auto touch-manipulation"
        >
          {showTable ? (
            <>
              <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>View as chart</span>
            </>
          ) : (
            <>
              <TableIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>View as table</span>
            </>
          )}
        </button>
      </div>

      {showTable ? (
        <div className="overflow-x-auto border border-[var(--hairline)] rounded-[18px]">
          <table className="pm-table type-body">
            <thead>
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Bookings</th>
                <th className="py-3 px-4 text-right">Gross bookings</th>
              </tr>
            </thead>
            <tbody>
              {series.map((day) => (
                <tr key={day.date}>
                  <td className="py-2.5 px-4 font-mono text-xs text-[var(--text)]">
                    {formatRevenuePlainDate(day.date)}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums text-[var(--text-muted)]">
                    {day.bookings.toLocaleString('en-IN')}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums font-semibold text-[var(--text)]">
                    {formatINR(day.gbv)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="w-full min-w-0">
          <div className="flex gap-3 items-stretch">
            {/* Y-axis: only 0 and peak */}
            <div
              aria-hidden="true"
              className="flex flex-col justify-between items-end py-1 text-[11px] font-medium text-[var(--text-subtle)] tabular-nums shrink-0 h-44 sm:h-48 select-none"
            >
              <span>{formatCompactINR(maxGbv)}</span>
              <span>₹0</span>
            </div>

            {/* Scrollable horizontal bar chart region for tiny screens */}
            <div
              className="flex-1 min-w-0 overflow-x-auto pb-1"
              onMouseLeave={() => setActiveDate(null)}
            >
              <div className="min-w-[520px] pt-14">
                <div
                  className="h-44 sm:h-48 flex items-end gap-1 sm:gap-1.5 border-b border-[var(--hairline)] pb-1 relative"
                  role="list"
                  aria-label={`Daily gross bookings for ${monthLabel}`}
                >
                  {series.map((day, idx) => {
                    const dayNum = idx + 1;
                    const isFuture = day.date > todayIst;
                    const hasRevenue = day.gbv > 0 && maxGbv > 0;
                    const heightPct = hasRevenue
                      ? Math.max(8, Math.round((day.gbv / maxGbv) * 100))
                      : 0;
                    const isTooltipVisible = activeDate === day.date;
                    const tooltipAlign =
                      idx <= 3
                        ? 'left-0'
                        : idx >= series.length - 4
                        ? 'right-0'
                        : 'left-1/2 -translate-x-1/2';

                    return (
                      <div
                        key={day.date}
                        role="listitem"
                        className="flex-1 min-w-[12px] h-full flex flex-col justify-end items-center relative"
                      >
                        {isTooltipVisible && (
                          <div
                            role="tooltip"
                            className={`pm-tooltip absolute -top-12 ${tooltipAlign} z-30 pointer-events-none whitespace-nowrap text-left`}
                          >
                            <div className="font-semibold">
                              {formatRevenuePlainDate(day.date)}
                            </div>
                            <div className="tabular-nums">
                              {formatINR(day.gbv)} · {day.bookings}{' '}
                              {day.bookings === 1 ? 'booking' : 'bookings'}
                            </div>
                          </div>
                        )}

                        <button
                          type="button"
                          onMouseEnter={() => setActiveDate(day.date)}
                          onFocus={() => setActiveDate(day.date)}
                          onBlur={() => setActiveDate((curr) => (curr === day.date ? null : curr))}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              setActiveDate(null);
                            }
                          }}
                          aria-label={`${formatRevenuePlainDate(day.date)}: ${formatINR(day.gbv)}, ${day.bookings} ${
                            day.bookings === 1 ? 'booking' : 'bookings'
                          }`}
                          className="w-full h-full flex items-end justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ink)] rounded-[6px] group"
                        >
                          {hasRevenue ? (
                            <span
                              className="w-full rounded-t-[6px] rounded-b-[2px] transition-opacity group-hover:opacity-90"
                              style={{
                                height: `${heightPct}%`,
                                background:
                                  'linear-gradient(180deg, var(--ramp-3) 0%, var(--ramp-2) 100%)',
                              }}
                            />
                          ) : isFuture ? (
                            <span className="w-full h-4 rounded-[6px] border border-dashed border-[var(--border-strong)] bg-transparent" />
                          ) : (
                            <span className="w-full h-4 rounded-[6px] bar-hatched" />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* X-axis day ticks */}
                <div
                  aria-hidden="true"
                  className="flex items-center gap-1 sm:gap-1.5 mt-1.5 text-[10.5px] font-medium text-[var(--text-subtle)] tabular-nums"
                >
                  {series.map((day, idx) => {
                    const dayNum = idx + 1;
                    return (
                      <div key={day.date} className="flex-1 min-w-[12px] text-center">
                        {isTickDay(dayNum) ? dayNum : ''}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3 h-3 rounded-[4px] inline-block"
                style={{
                  background: 'linear-gradient(180deg, var(--ramp-3) 0%, var(--ramp-2) 100%)',
                }}
                aria-hidden="true"
              />
              <span>Bookings recorded</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[4px] bar-hatched inline-block" aria-hidden="true" />
              <span>₹0 day</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3 h-3 rounded-[4px] border border-dashed border-[var(--border-strong)] inline-block"
                aria-hidden="true"
              />
              <span>Upcoming day</span>
            </span>
          </div>
        </div>
      )}
    </section>
  );
};
