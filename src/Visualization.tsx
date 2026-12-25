import { format } from './core/engine.ts'
import type { Input, State, Value } from './core/engine.ts'

function States({ items }: { items: [string, Value][] }) {
  return (
    <dl className="state-grid">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{format(value)}</dd>
        </div>
      ))}
    </dl>
  )
}
export function Visualization({
  input,
  state,
  compact = false,
}: {
  input: Input
  state?: State
  compact?: boolean
}) {
  if (!state || input.kind !== state.kind)
    return (
      <p className="muted">No execution state. Check the input precondition.</p>
    )
  if (state.kind === 'bfs' && input.kind === 'bfs') {
    const points = Array.from({ length: input.nodes }, (_, i) => {
      const angle = (2 * Math.PI * i) / input.nodes - Math.PI / 2
      return [180 + Math.cos(angle) * 122, 102 + Math.sin(angle) * 70]
    })
    return (
      <div className="visual">
        <svg
          className="graph"
          viewBox="0 0 360 204"
          role="img"
          aria-label={`Graph, source ${input.source}, ${input.directed ? 'directed' : 'undirected'} edges ${input.edges.map((x) => x.join(' to ')).join(', ')}`}
        >
          {input.edges.map(([a, b]) => {
            const [x, y] = points[a],
              [targetX, targetY] = points[b]
            const d = Math.hypot(targetX - x, targetY - y)
            const ux = (targetX - x) / d,
              uy = (targetY - y) / d
            const endX = targetX - 19 * ux,
              endY = targetY - 19 * uy
            return (
              <g key={String([a, b])}>
                <line x1={x} y1={y} x2={endX} y2={endY} />
                {input.directed && (
                  <polygon
                    points={`${endX},${endY} ${endX - 8 * ux + 4 * uy},${endY - 8 * uy - 4 * ux} ${endX - 8 * ux - 4 * uy},${endY - 8 * uy + 4 * ux}`}
                  />
                )}
              </g>
            )
          })}
          {points.map(([x, y], i) => (
            <g
              key={i}
              className={
                state.current === i
                  ? 'node active'
                  : state.distance[i] !== null
                    ? 'node discovered'
                    : 'node'
              }
            >
              <circle cx={x} cy={y} r={17} />
              <text x={x} y={y} dy=".35em">
                {i}
              </text>
            </g>
          ))}
        </svg>
        <States
          items={[
            ['Current', state.current],
            ['Queue', state.queue],
            ['Order', state.order],
            ['Distances', state.distance],
            ['Parents', state.parent],
            ['Discovered', state.discovered],
          ]}
        />
      </div>
    )
  }
  if (input.kind === 'bfs') return null
  const inside = (i: number) =>
    state.kind === 'binary'
      ? i >= state.left && i <= state.right
      : state.kind === 'window' && i >= state.start && i <= state.end
  return (
    <div className="visual">
      <div className="array-caption">
        {input.kind === 'binary' ? (
          <>
            TARGET <strong>{input.target}</strong>
          </>
        ) : (
          <>
            WINDOW SIZE <strong>{input.k}</strong>
          </>
        )}
      </div>
      <div
        className={'array ' + (compact ? 'compact' : '')}
        aria-label="Indexed input values"
      >
        {input.values.map((value, index) => {
          const active =
            (state.kind === 'binary' && state.mid === index) ||
            (state.kind === 'window' &&
              state.incoming !== null &&
              state.end === index)
          const label =
            state.kind === 'binary'
              ? [
                  index === state.left ? 'L' : '',
                  index === state.mid ? 'M' : '',
                  index === state.right ? 'R' : '',
                ]
                  .filter(Boolean)
                  .join(' ')
              : state.kind === 'window' && state.incoming !== null
                ? index === state.end
                  ? 'IN'
                  : index === state.start - 1
                    ? 'OUT'
                    : ''
                : ''
          return (
            <div
              key={index}
              className={`cell ${inside(index) ? 'inside' : ''} ${active ? 'active' : ''}`}
            >
              <span className="index">{index}</span>
              <strong>{value}</strong>
              <span className="marker">{label || ' '}</span>
            </div>
          )
        })}
      </div>
      {state.kind === 'binary' && (
        <States
          items={[
            ['Left', state.left],
            ['Mid', state.mid],
            ['Right', state.right],
          ]}
        />
      )}
      {state.kind === 'window' && (
        <States
          items={[
            ['Start', state.start],
            ['End', state.end],
            ['Sum', state.sum],
            ['Best', state.best],
            ['Incoming', state.incoming],
            ['Outgoing', state.outgoing],
          ]}
        />
      )}
    </div>
  )
}
