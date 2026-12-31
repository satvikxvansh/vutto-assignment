import { formatChange, formatRupees } from './format';
import type { BreakdownLine } from './types';

interface Props {
  title: string;
  lines: BreakdownLine[];
  totalLabel: string;
}

/** Lists each step with a bar showing where it moves the price, from the starting amount to the total. */
export function Breakdown({ title, lines, totalLabel }: Props) {
  let running = 0;
  const steps = lines.map((line, index) => {
    const before = running;
    running += line.amount;
    return { ...line, isStart: index === 0, from: Math.min(before, running), to: Math.max(before, running) };
  });
  const total = running;
  const scale = Math.max(...steps.map((step) => step.to));

  return (
    <section className="breakdown">
      <h3>{title}</h3>
      <table>
        <thead className="visually-hidden">
          <tr>
            <th>Step</th>
            <th>Effect on price</th>
          </tr>
        </thead>
        <tbody>
          {steps.map((step) => (
            <tr key={step.id} className={step.isStart ? 'row-start' : undefined}>
              <th scope="row">
                {step.label}
                <span className="row-detail">{step.detail}</span>
              </th>
              <td className="row-bar" aria-hidden="true">
                <Bar
                  kind={step.isStart ? 'total' : step.amount < 0 ? 'down' : 'up'}
                  from={step.from / scale}
                  to={step.to / scale}
                />
              </td>
              <td className="row-amount">{step.isStart ? formatRupees(step.amount) : formatChange(step.amount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">{totalLabel}</th>
            <td className="row-bar" aria-hidden="true">
              <Bar kind="total" from={0} to={total / scale} />
            </td>
            <td className="row-amount">{formatRupees(total)}</td>
          </tr>
        </tfoot>
      </table>
    </section>
  );
}

function Bar({ kind, from, to }: { kind: 'total' | 'up' | 'down'; from: number; to: number }) {
  return (
    <div className="bar-track">
      <div className={`bar bar-${kind}`} style={{ left: `${from * 100}%`, width: `${(to - from) * 100}%` }} />
    </div>
  );
}
