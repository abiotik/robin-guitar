import React from 'react';
import { localDay } from '../storage.js';
import { weeklyTrends } from '../trends.js';

const weekLabel = (start) => new Date(`${start}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

// One bar per week. The bars are drawn with CSS; the numbers are written
// above them and read out in full by screen readers (aria-label).
function WeekBars({ id, title, summary, weeks, value, text, max, spoken }) {
  return (
    <figure className="trend" aria-labelledby={`${id}-title`}>
      <figcaption>
        <b id={`${id}-title`}>{title}</b>
        <span className="muted small-text">{summary}</span>
      </figcaption>
      <div className="trend-bars" role="img" aria-label={`${title}, week by week: ${weeks.map((w) => `week of ${weekLabel(w.start)}, ${spoken(w)}`).join('; ')}.`}>
        {weeks.map((w) => {
          const v = value(w);
          return (
            <div key={w.start} className="trend-col" aria-hidden="true">
              <span className="trend-value">{text(w)}</span>
              <div className="trend-track">{v !== null && <div className="trend-fill" style={{ height: `${Math.max(v > 0 ? 3 : 0, (100 * v) / max)}%` }} />}</div>
              {/* Day over month on narrow screens, so 8 weeks fit at 375px. */}
              <span className="trend-week">{weekLabel(w.start).split(' ').map((part) => <span key={part}>{part}</span>)}</span>
            </div>
          );
        })}
      </div>
    </figure>
  );
}

export default function TrendCharts({ days, history, today = localDay() }) {
  const t = weeklyTrends({ days, history }, today);
  if (!t.show) {
    // One quiet line after the first week; nothing before any practice.
    return t.practised ? <p className="muted small-text trend-wait">Week-by-week charts appear here once you’ve practised in two different weeks.</p> : null;
  }
  const answered = t.weeks.map((w) => w.answered);
  const thisWeek = t.weeks.at(-1);
  const scored = t.weeks.filter((w) => w.pct !== null);
  const lastScored = scored.at(-1);
  return (
    <section className="card" aria-labelledby="trends-title">
      <h3 id="trends-title">Week by week</h3>
      <p className="muted small-text">The last {t.weeks.length} weeks, starting on Mondays.</p>
      {t.showAccuracy && <WeekBars id="trend-right" title="Right in finished lessons"
        summary={`${lastScored.pct}% in the week of ${weekLabel(lastScored.start)}. Counts each lesson’s practice answers.`}
        weeks={t.weeks} max={100} value={(w) => w.pct} text={(w) => (w.pct === null ? '–' : `${w.pct}%`)}
        spoken={(w) => (w.pct === null ? 'no finished lessons' : `${w.pct}% right, ${w.right} of ${w.total}`)} />}
      {t.showAnswered && <WeekBars id="trend-answered" title="Questions answered"
        summary={`${thisWeek.answered} this week. Lessons and drills.`}
        weeks={t.weeks} max={Math.max(1, ...answered)} value={(w) => w.answered} text={(w) => String(w.answered)}
        spoken={(w) => `${w.answered} answered`} />}
    </section>
  );
}
