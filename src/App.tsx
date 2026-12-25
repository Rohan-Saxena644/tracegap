import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Activity,
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BrainCircuit,
  Braces,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Code2,
  FlaskConical,
  GitCompareArrows,
  Layers3,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Workflow,
  X,
} from 'lucide-react'
import { execute, format, same, validate } from './core/engine.ts'
import type { Algorithm, Input, Run } from './core/engine.ts'
import { aligned, inspect, models } from './core/search.ts'
import type { Model, SearchResult, Witness } from './core/search.ts'
import {
  diagnose,
  labs,
  locate,
  parseAnswer,
  questionFor,
  selectQuestion,
  transfer,
} from './core/session.ts'
import type {
  Adaptive,
  Diagnosis,
  Hypothesis,
  Question,
} from './core/session.ts'
import {
  concepts,
  readProgress,
  resetProgress,
  saveProgress,
} from './core/progress.ts'
import type { Evidence } from './core/progress.ts'
import { Visualization } from './Visualization.tsx'
import benchmark from './core/evidence.json'

type Mode = Evidence['mode']
const description: Record<string, string> = {
  left: 'next left boundary',
  right: 'next right boundary',
  mid: 'midpoint index',
  current: 'next dequeued vertex',
  queue: 'queue contents',
  distance: 'distance array',
  sum: 'running sum',
  best: 'best sum',
  incoming: 'incoming value',
  outgoing: 'outgoing value',
  index: 'returned index',
  status: 'termination status',
}
const label = (id: string) => description[id] ?? id
const choices = Object.keys(labs) as Algorithm[]
function initialQuestion(input: Input, run: Run) {
  const guide = labs[input.kind].guide
  const checkpoint =
    run.events.find(
      (event) =>
        event.checkpoint?.phase === guide.phase &&
        event.checkpoint.occurrence === guide.occurrence,
    ) ?? run.events.find((event) => event.checkpoint)
  return (
    checkpoint &&
    questionFor(
      input,
      checkpoint,
      checkpoint.checkpoint!.fields[guide.field] !== undefined
        ? guide.field
        : Object.keys(checkpoint.checkpoint!.fields)[0],
    )
  )
}
function RunStatus({ run }: { run: Run }) {
  const names: Record<Run['status'], string> = {
    COMPLETED: 'Completed',
    INVALID_INPUT: 'Precondition rejected',
    REPEATED_STATE_DETECTED: 'Repeated state detected',
    STEP_LIMIT_REACHED: 'Step limit reached',
    EXECUTION_ERROR: 'Execution error',
  }
  return (
    <span className={'outcome ' + (run.status === 'COMPLETED' ? 'ok' : 'warn')}>
      {names[run.status]}
      {run.status === 'COMPLETED' ? ' · Result ' + format(run.result) : ''}
    </span>
  )
}

export function App() {
  const [input, setInput] = useState<Input>(labs.binary.example)
  const run = useMemo(() => execute(input), [input])
  const [question, setQuestion] = useState<Question | undefined>(() =>
    initialQuestion(labs.binary.example, execute(labs.binary.example)),
  )
  const [step, setStep] = useState(1)
  const [playing, setPlaying] = useState(false)
  const [view, setView] = useState<'lab' | 'arena' | 'map'>('lab')
  const [mode, setMode] = useState<Mode>('prediction')
  const [answer, setAnswer] = useState('')
  const [reason, setReason] = useState('')
  const [feedback, setFeedback] = useState<Diagnosis>()
  const [error, setError] = useState('')
  const [editor, setEditor] = useState<'input' | 'arena'>()
  const [draft, setDraft] = useState('')
  const [editorError, setEditorError] = useState('')
  const [model, setModel] = useState<Model>(models[0])
  const [searchResult, setSearchResult] = useState<SearchResult>()
  const [witness, setWitness] = useState<Witness>()
  const [searching, setSearching] = useState(false)
  const [explored, setExplored] = useState(0)
  const [searchError, setSearchError] = useState('')
  const [arenaInput, setArenaInput] = useState<Input>()
  const [arenaStep, setArenaStep] = useState(0)
  const [adaptive, setAdaptive] = useState<Adaptive>()
  const [adaptiveCompatible, setAdaptiveCompatible] = useState<string[]>()
  const [seen, setSeen] = useState<Input[]>([labs.binary.example])
  const [progress, setProgress] = useState<Evidence[]>(() => {
    try {
      return readProgress(localStorage)
    } catch {
      return []
    }
  })
  const [storageError, setStorageError] = useState(false)
  const [help, setHelp] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const activeWorker = useRef<Worker | undefined>(undefined)
  const searchCount = useRef(0)
  const event = run.events[step]
  const promptEvent = question && locate(question, run)
  const concept = concepts.find(
    (c) => c.id === (question?.concept ?? event?.concept),
  )
  const emptyAnswer = useRef<HTMLInputElement>(null)
  const nextCheckpoint = run.events.find(
    (event) => event.id > step && event.checkpoint,
  )

  useEffect(() => {
    if (!playing) return
    if (step >= run.events.length - 1) {
      setPlaying(false)
      return
    }
    const timer = window.setTimeout(() => setReplay(step + 1, true), 560)
    return () => window.clearTimeout(timer)
  }, [playing, step, run])
  useEffect(() => () => activeWorker.current?.terminate(), [])
  function stopSearch() {
    activeWorker.current?.terminate()
    activeWorker.current = undefined
    setSearching(false)
  }
  function go(next: typeof view) {
    setView(next)
    setPlaying(false)
    setError('')
    window.scrollTo({ top: 0 })
  }
  function load(next: Input, kind: Mode = 'prediction', target?: Question) {
    const nextRun = execute(next)
    const nextQuestion = target ?? initialQuestion(next, nextRun)
    setInput(next)
    setQuestion(nextQuestion)
    setMode(kind)
    const checkpoint = nextQuestion && locate(nextQuestion, nextRun)
    setStep(Math.max(0, (checkpoint?.id ?? 1) - 1))
    setAnswer('')
    setReason('')
    setFeedback(undefined)
    setError('')
    setAdaptiveCompatible(undefined)
    setSeen((old) =>
      [...old.filter((previous) => !same(previous, next)), next].slice(-30),
    )
    go('lab')
  }
  function switchLab(kind: Algorithm) {
    stopSearch()
    setSearchResult(undefined)
    setWitness(undefined)
    setArenaInput(undefined)
    setSearchError('')
    setAdaptive(undefined)
    setModel(models.find((m) => m.kind === kind)!)
    load(labs[kind].example)
  }
  function edit(which: 'input' | 'arena') {
    const current = which === 'input' ? input : (arenaInput ?? input)
    setDraft(JSON.stringify(current, null, 2))
    setEditorError('')
    setEditor(which)
  }
  function saveInput(e: FormEvent) {
    e.preventDefault()
    try {
      const next = JSON.parse(draft) as Input
      const error = validate(
        next,
        editor === 'arena' && model.id === 'unsorted',
      )
      if (error) throw new Error(error)
      if (next.kind !== input.kind)
        throw new Error('Keep the kind of the current laboratory.')
      if (editor === 'arena') {
        stopSearch()
        setArenaInput(next)
        setWitness(undefined)
        setSearchResult(undefined)
        setSearchError('')
        setArenaStep(0)
      } else load(next)
      setEditor(undefined)
    } catch (e) {
      setEditorError(e instanceof Error ? e.message : 'Invalid input.')
    }
  }
  function setReplay(index: number, continuePlaying = false) {
    setStep(index)
    setPlaying(continuePlaying)
    setFeedback(undefined)
    setAnswer('')
    setReason('')
    setError('')
    setMode('prediction')
    setAdaptiveCompatible(undefined)
    const next = run.events.slice(index + 1).find((event) => event.checkpoint)
    if (next) {
      const field = Object.keys(next.checkpoint!.fields)[0]
      setQuestion(questionFor(input, next, field))
    } else {
      setQuestion(undefined)
    }
  }
  function continuePrediction() {
    setReplay(nextCheckpoint ? nextCheckpoint.id - 1 : 0)
    requestAnimationFrame(() => emptyAnswer.current?.focus())
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    if (!question || !promptEvent) return
    try {
      const prediction = parseAnswer(
        answer,
        promptEvent.checkpoint!.fields[question.field],
      )
      const result = diagnose(
        question,
        promptEvent,
        { [question.field]: prediction },
        reason,
      )
      setFeedback(result)
      setStep(promptEvent.id)
      setPlaying(false)
      setError('')
      if (mode === 'adaptive' && adaptive) {
        const compatible = Object.entries(adaptive.answers)
          .filter(([, value]) => same(value, prediction))
          .map(([id]) => id)
        setAdaptiveCompatible(compatible)
      }
      const updated = [
        ...progress,
        {
          concept: question.concept,
          correct: result.correct,
          mode,
          at: Date.now(),
        },
      ].slice(-100)
      setProgress(updated)
      try {
        saveProgress(localStorage, updated)
      } catch {
        setStorageError(true)
      }
    } catch (e) {
      setError(
        e instanceof SyntaxError
          ? 'Enter a valid integer or JSON array as indicated.'
          : (e as Error).message,
      )
    }
  }
  function findWitness(candidate: Model, another = false) {
    stopSearch()
    setModel(candidate)
    setSearchError('')
    setWitness(undefined)
    setSearchResult(undefined)
    setArenaInput(undefined)
    setArenaStep(0)
    setExplored(0)
    setSearching(true)
    go('arena')
    try {
      const worker = new Worker(
        new URL('./search.worker.ts', import.meta.url),
        { type: 'module' },
      )
      activeWorker.current = worker
      worker.onmessage = ({
        data,
      }: {
        data: { explored?: number; result?: SearchResult }
      }) => {
        if (activeWorker.current !== worker) return
        if (data.explored !== undefined) setExplored(data.explored)
        if (!data.result) return
        setSearchResult(data.result)
        const found = data.result.witness
        if (found) {
          setWitness(found)
          setArenaInput(found.input)
        }
        stopSearch()
      }
      worker.onerror = () => {
        if (activeWorker.current === worker) {
          setSearchError('The search worker failed. Try generating again.')
          stopSearch()
        }
      }
      worker.postMessage({
        model: candidate,
        bounds: {
          strategy: another ? 'random' : 'exhaustive',
          seed: 4021 + searchCount.current++,
          maxCandidates: 4000,
          maxMs: 850,
          skip: another ? arenaInput : undefined,
          preferRepeated: candidate.id === 'left-mid',
        },
      })
    } catch {
      setSearchError('This browser could not start the search worker.')
      stopSearch()
    }
  }
  function followUp() {
    const compatibleRanking =
      feedback?.ranked.filter(
        (item) =>
          item.weight > 0 &&
          (!adaptiveCompatible ||
            adaptiveCompatible.includes(item.candidate.id)),
      ) ?? []
    const candidates =
      view === 'arena'
        ? [{ id: model.id, weight: 1 }]
        : compatibleRanking.map((item) => ({
            id: item.candidate.id,
            weight: item.weight,
          }))
    const hypotheses: Hypothesis[] = [
      { id: 'reference', weight: 1 },
      ...candidates,
    ]
    const next = selectQuestion(input.kind, hypotheses, [
      ...seen,
      ...(arenaInput ? [arenaInput] : []),
    ])
    if (!next) {
      setError(
        'No discriminating question found within the current search budget.',
      )
      return
    }
    setAdaptive(next)
    load(next.question.input, 'adaptive', next.question)
  }
  function startTransfer(candidate?: Model) {
    const next = transfer(
      input.kind,
      candidate?.concept ?? question?.concept ?? 'boundaries',
      [...seen, ...(arenaInput ? [arenaInput] : [])],
      candidate?.id,
    )
    if (!next) {
      setError('No new transfer checkpoint found for this concept.')
      return
    }
    load(next.input, 'transfer', next)
  }

  const compatible = feedback?.ranked.filter((item) => item.weight > 0) ?? []
  const selectedModel = compatible[0]?.candidate ?? model
  const arenaReference = useMemo(
    () =>
      arenaInput ? (witness?.reference ?? execute(arenaInput)) : undefined,
    [arenaInput, witness],
  )
  const arenaVariant = useMemo(
    () =>
      arenaInput
        ? (witness?.variant ?? execute(arenaInput, model.id))
        : undefined,
    [arenaInput, witness, model],
  )
  const currentDifference =
    witness?.difference ??
    (arenaInput && inspect(arenaInput, model)?.difference)
  const arenaFrames = useMemo(() => {
    if (!arenaReference || !arenaVariant) return []
    const ref = arenaReference.events.filter(
      (e) => e.checkpoint && e.checkpoint.phase !== 'finish',
    )
    const other = arenaVariant.events.filter(
      (e) => e.checkpoint && e.checkpoint.phase !== 'finish',
    )
    return [
      {
        left: arenaReference.events[0],
        right: arenaVariant.events[0],
        title: 'Initial state',
      },
      ...ref.map((e) => ({
        left: e,
        right: aligned(arenaVariant, e),
        title: `${e.checkpoint!.phase} ${e.checkpoint!.occurrence}`,
      })),
      ...other
        .filter((e) => !aligned(arenaReference, e))
        .map((e) => ({
          left: undefined,
          right: e,
          title: `${e.checkpoint!.phase} ${e.checkpoint!.occurrence} · variant only`,
        })),
      {
        left: arenaReference.events.find((e) => e.operation === 'terminate'),
        right: arenaVariant.events.find((e) => e.operation === 'terminate'),
        title: 'Termination',
      },
    ]
  }, [arenaReference, arenaVariant])
  const arenaFrame = arenaFrames[arenaStep]

  return (
    <>
      <header className="topbar">
        <button
          className="brand"
          onClick={() => go('lab')}
          aria-label="TraceGap home"
        >
          <span className="brand-icon">
            <Activity size={21} />
          </span>
          <span>
            Trace<span>Gap</span>
            <small>COMPREHENSION LAB</small>
          </span>
        </button>
        <nav aria-label="Workspace">
          <button
            className={view === 'lab' ? 'selected' : ''}
            onClick={() => go('lab')}
          >
            <FlaskConical size={16} /> Laboratory
          </button>
          <button
            className={view === 'arena' ? 'selected' : ''}
            onClick={() => go('arena')}
          >
            <GitCompareArrows size={16} /> Arena
          </button>
          <button
            className={view === 'map' ? 'selected' : ''}
            onClick={() => go('map')}
          >
            <Workflow size={16} /> Learning map
          </button>
        </nav>
        <div className="top-actions">
          <span className="local">
            <i /> Local workspace
          </span>
          <button
            className="icon"
            aria-label="How to use TraceGap"
            onClick={() => setHelp(true)}
          >
            <CircleHelp size={19} />
          </button>
        </div>
      </header>
      <main>
        {view === 'lab' && (
          <>
            <section className="intro">
              <div>
                <div className="eyebrow">
                  <FlaskConical size={14} /> ALGORITHM LABORATORY
                </div>
                <h1>
                  Your code passed.
                  <br />
                  <em>Did you understand why?</em>
                </h1>
                <p>
                  Predict the next step, then see where your reasoning meets
                  real execution.
                </p>
              </div>
              <button
                className="button secondary"
                onClick={() => {
                  load(labs[input.kind].example)
                  setAnswer(labs[input.kind].guide.value)
                  setReason(labs[input.kind].guide.reason)
                  requestAnimationFrame(() => emptyAnswer.current?.focus())
                }}
              >
                <Sparkles size={16} /> Load guided example
              </button>
            </section>
            <div className="lab-tabs" aria-label="Choose algorithm">
              {choices.map((kind, i) => (
                <button
                  key={kind}
                  aria-pressed={input.kind === kind}
                  onClick={() => switchLab(kind)}
                >
                  <span className="tab-index">0{i + 1}</span>
                  {labs[kind].title}
                </button>
              ))}
            </div>
            <div className="workbench">
              <aside className="panel source">
                <div className="panel-heading">
                  <Code2 size={17} />
                  <h2>Source</h2>
                  <span>PSEUDOCODE</span>
                </div>
                <div className="code" aria-label="Reference pseudocode">
                  {labs[input.kind].code.map(([id, text], i) => (
                    <div
                      key={id}
                      className={event?.line === id ? 'line-active' : ''}
                      aria-current={event?.line === id ? 'step' : undefined}
                    >
                      <span>{i + 1}</span>
                      <code>{text}</code>
                    </div>
                  ))}
                </div>
                <div className="concept">
                  <div className="eyebrow">
                    <BookOpen size={13} /> CONCEPT
                  </div>
                  <strong>{concept?.name ?? 'Execution trace'}</strong>
                  <p>{concept?.detail ?? labs[input.kind].description}</p>
                </div>
              </aside>
              <section className="panel execution">
                <div className="panel-heading">
                  <Activity size={17} />
                  <h2>Execution</h2>
                  <button className="subtle" onClick={() => edit('input')}>
                    <Braces size={15} /> Edit input
                  </button>
                </div>
                <div className="execution-body">
                  <div className="execution-title">
                    <h3>{labs[input.kind].title}</h3>
                    <p>{labs[input.kind].description}</p>
                  </div>
                  <Visualization input={input} state={event?.after} />
                  <div className="operation">
                    <span className="operation-icon">
                      <ArrowDownRight size={16} />
                    </span>
                    <span>
                      <strong>{event?.operation ?? 'Ready'}</strong>
                      <small>
                        {event?.invariants
                          .map(([name, pass]) => `${pass ? '✓' : '×'} ${name}`)
                          .join(' · ') || 'Recorded reference state'}
                      </small>
                    </span>
                  </div>
                </div>
                <div className="timeline">
                  <div>
                    <button
                      className="icon"
                      aria-label="Restart replay"
                      onClick={() => setReplay(0)}
                    >
                      <RotateCcw size={16} />
                    </button>
                    <button
                      className="icon"
                      aria-label="Previous step"
                      disabled={step === 0}
                      onClick={() => setReplay(step - 1)}
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <button
                      className="icon play"
                      aria-label={playing ? 'Pause' : 'Play'}
                      onClick={() => {
                        if (step >= run.events.length - 1) setReplay(0, true)
                        else setPlaying(!playing)
                      }}
                    >
                      {playing ? <Pause size={17} /> : <Play size={17} />}
                    </button>
                    <button
                      className="icon"
                      aria-label="Next step"
                      disabled={step >= run.events.length - 1}
                      onClick={() => setReplay(step + 1)}
                    >
                      <ChevronRight size={18} />
                    </button>
                  </div>
                  <span>
                    STEP {step + 1} / {run.events.length}
                  </span>
                  <input
                    aria-label="Execution timeline"
                    type="range"
                    min={0}
                    max={Math.max(0, run.events.length - 1)}
                    value={step}
                    onChange={(e) => setReplay(+e.target.value)}
                  />
                </div>
              </section>
              <section className="panel prediction">
                <div className="panel-heading">
                  <BrainCircuit size={17} />
                  <h2>
                    {mode === 'transfer'
                      ? 'Transfer check'
                      : mode === 'adaptive'
                        ? 'Adaptive question'
                        : 'Prediction'}
                  </h2>
                  <span>
                    {mode === 'prediction' ? 'YOUR TURN' : 'FOLLOW-UP'}
                  </span>
                </div>
                {!feedback && question && promptEvent ? (
                  <form onSubmit={submit} className="prediction-form">
                    <h3>What happens next?</h3>
                    <p>
                      Predict the <strong>{label(question.field)}</strong> after
                      the next recorded operation.
                    </p>
                    {mode === 'adaptive' && (
                      <p className="hint">
                        Selected because the executable hypotheses give
                        different answers here.
                      </p>
                    )}
                    {mode === 'prediction' &&
                      Object.keys(promptEvent.checkpoint!.fields).length >
                        1 && (
                        <label className="field-select">
                          Observable{' '}
                          <select
                            aria-label="Observable"
                            value={question.field}
                            onChange={(e) => {
                              setQuestion(
                                questionFor(input, promptEvent, e.target.value),
                              )
                              setAnswer('')
                              setError('')
                            }}
                          >
                            {Object.keys(promptEvent.checkpoint!.fields).map(
                              (field) => (
                                <option key={field} value={field}>
                                  {label(field)}
                                </option>
                              ),
                            )}
                          </select>
                        </label>
                      )}
                    <label htmlFor="answer">{label(question.field)}</label>
                    <input
                      id="answer"
                      ref={emptyAnswer}
                      autoComplete="off"
                      value={answer}
                      placeholder={
                        Array.isArray(
                          promptEvent.checkpoint!.fields[question.field],
                        )
                          ? '[1, 2]'
                          : 'Enter a value'
                      }
                      onChange={(e) => setAnswer(e.target.value)}
                    />
                    <label htmlFor="reason">
                      Your reasoning <small>optional</small>
                    </label>
                    <textarea
                      id="reason"
                      maxLength={1600}
                      rows={3}
                      value={reason}
                      placeholder="What rule are you applying?"
                      onChange={(e) => setReason(e.target.value)}
                    />
                    <button className="button primary" type="submit">
                      <Play size={15} /> Run prediction <ArrowRight size={15} />
                    </button>
                    <small className="privacy">
                      <i /> Reasoning is analyzed on this device.
                    </small>
                  </form>
                ) : feedback ? (
                  <div className="feedback" aria-live="polite">
                    <div
                      className={
                        'feedback-status ' + (feedback.correct ? 'ok' : 'bad')
                      }
                    >
                      {feedback.correct ? (
                        <Check size={17} />
                      ) : (
                        <ArrowDownRight size={17} />
                      )}{' '}
                      {feedback.correct
                        ? 'Prediction matched'
                        : 'First divergence'}
                    </div>
                    {feedback.first ? (
                      <>
                        <h3>{label(feedback.first.field)}</h3>
                        <div className="compare-values">
                          <div>
                            <small>YOU PREDICTED</small>
                            <strong>{format(feedback.first.predicted)}</strong>
                          </div>
                          <div>
                            <small>EXECUTION</small>
                            <strong>{format(feedback.first.expected)}</strong>
                          </div>
                        </div>
                      </>
                    ) : (
                      <p>
                        {question && promptEvent && (
                          <>
                            The {label(question.field)} was{' '}
                            <strong>
                              {format(
                                promptEvent.checkpoint!.fields[question.field],
                              )}
                            </strong>
                            .{' '}
                          </>
                        )}
                        {mode === 'transfer' &&
                          'You applied the concept on a different input.'}
                      </p>
                    )}
                    {compatible.length > 0 && (
                      <>
                        <small className="eyebrow amber">
                          PLAUSIBLE EXPLANATION
                          {compatible.length > 1 ? 'S' : ''}
                        </small>
                        {compatible.map(
                          ({ candidate, textSupport, supports }) => (
                            <button
                              className="hypothesis"
                              key={candidate.id}
                              onClick={() => findWitness(candidate)}
                            >
                              <span>
                                <strong>{candidate.title}</strong>
                                <small>
                                  Matches {supports.map(label).join(', ')}
                                  {textSupport
                                    ? ' · supported by local ML'
                                    : ''}
                                </small>
                              </span>
                              <ChevronRight size={16} />
                            </button>
                          ),
                        )}
                      </>
                    )}
                    {mode === 'adaptive' && adaptiveCompatible && (
                      <p className="hint">
                        {adaptiveCompatible.length === 0
                          ? 'No current hypothesis predicts this answer.'
                          : adaptiveCompatible.length === 1
                            ? `This response fits ${models.find((m) => m.id === adaptiveCompatible[0])?.title ?? 'the reference'} among the current hypotheses.`
                            : `${adaptiveCompatible.length} hypotheses still fit this response.`}
                      </p>
                    )}
                    {feedback.unknown && (
                      <p>
                        The supported models do not explain this answer. Try
                        replaying the reference step.
                      </p>
                    )}
                    {feedback.ml && (
                      <div className="ml-note">
                        <BrainCircuit size={14} />
                        <span>
                          {feedback.ml.abstained
                            ? 'Local model abstained'
                            : `Text signal · ${models.find((item) => item.id === feedback.ml!.ranks[0]?.label)?.title ?? 'reference reasoning'}`}
                        </span>
                      </div>
                    )}
                    {compatible.length > 0 ? (
                      <>
                        <button
                          className="button primary"
                          onClick={() => findWitness(selectedModel)}
                        >
                          <Search size={16} /> Generate counterexample
                        </button>
                        <button className="button secondary" onClick={followUp}>
                          Ask a distinguishing question <ArrowRight size={15} />
                        </button>
                      </>
                    ) : mode !== 'transfer' ? (
                      <button
                        className="button secondary"
                        onClick={() => startTransfer()}
                      >
                        Try a transfer check <ArrowRight size={15} />
                      </button>
                    ) : null}
                    <button
                      className="subtle continue"
                      onClick={continuePrediction}
                    >
                      {nextCheckpoint ? 'Next prediction' : 'Replay from start'}{' '}
                      <ArrowRight size={15} />
                    </button>
                  </div>
                ) : (
                  <div className="feedback">
                    <p>
                      Replay an earlier state to predict another checkpoint.
                    </p>
                    <button
                      className="button secondary"
                      onClick={() => setReplay(0)}
                    >
                      Restart replay
                    </button>
                  </div>
                )}
                {error && (
                  <p role="alert" className="error">
                    {error}
                  </p>
                )}
              </section>
            </div>
            <details className="inspector">
              <summary>
                <Layers3 size={16} /> Engineering inspector{' '}
                <ChevronDown size={16} />
              </summary>
              <div className="inspector-content">
                <span>{run.events.length} recorded events</span>
                <RunStatus run={run} />
                {feedback?.ml && (
                  <span>
                    Local inference {feedback.ml.durationMs.toFixed(3)} ms ·{' '}
                    {feedback.ml.known} known features · score margin{' '}
                    {feedback.ml.margin.toFixed(2)}
                  </span>
                )}
                {feedback?.first && (
                  <span>
                    {feedback.first.operation} · line {feedback.first.line}
                  </span>
                )}
                <span>
                  {benchmark.correct}/{benchmark.cases} oracle checks ·{' '}
                  {benchmark.witnesses}/{benchmark.searches} validated search
                  trials
                </span>
                <span>
                  {benchmark.adaptive}/{benchmark.episodes} adaptive simulations
                  resolved · {benchmark.textCases} held-out text examples
                </span>
                {adaptive && mode === 'adaptive' && (
                  <span>
                    {adaptive.gain.toFixed(2)} bits · {adaptive.evaluated}{' '}
                    observable questions evaluated
                  </span>
                )}
              </div>
              {feedback?.ranked.length ? (
                <ul>
                  {feedback.ranked.map((row) => (
                    <li key={row.candidate.id}>
                      {row.candidate.title} · trace weight {row.weight}
                      {row.contradicts.length > 0
                        ? ' · contradicts ' +
                          row.contradicts.map(label).join(', ')
                        : ''}
                    </li>
                  ))}
                </ul>
              ) : null}
            </details>
          </>
        )}
        {view === 'arena' && (
          <>
            <section className="intro">
              <div>
                <div className="eyebrow">
                  <GitCompareArrows size={15} /> DIFFERENTIAL EXECUTION
                </div>
                <h1>
                  Counterexample <em>arena.</em>
                </h1>
                <p>
                  Compare the reference against an executable misconception on
                  the same input.
                </p>
              </div>
              <button className="button secondary" onClick={() => go('lab')}>
                <ArrowLeft size={16} /> Back to laboratory
              </button>
            </section>
            <div className="panel arena-toolbar">
              <label htmlFor="model-select">Executable hypothesis</label>
              <select
                id="model-select"
                value={model.id}
                onChange={(e) => {
                  stopSearch()
                  setModel(models.find((m) => m.id === e.target.value)!)
                  setWitness(undefined)
                  setSearchResult(undefined)
                  setArenaStep(0)
                  setArenaInput(undefined)
                  setSearchError('')
                }}
              >
                {models
                  .filter((m) => m.kind === input.kind)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
              </select>
              <button
                className="button primary"
                onClick={() =>
                  searching
                    ? stopSearch()
                    : findWitness(model, Boolean(arenaInput))
                }
              >
                {searching ? <X size={16} /> : <Search size={16} />}{' '}
                {searching
                  ? 'Cancel search'
                  : arenaInput
                    ? 'Generate another'
                    : 'Generate counterexample'}
              </button>
              <button
                className="button secondary"
                onClick={() => edit('arena')}
              >
                <Braces size={16} /> Edit comparison input
              </button>
            </div>
            {searching && (
              <p role="status" className="callout">
                Searching in a background worker · {explored} candidates checked
              </p>
            )}
            {searchError && (
              <p role="alert" className="error">
                {searchError}
              </p>
            )}
            {searchResult && !searchResult.witness && (
              <p role="status" className="callout">
                No witness found within the explored domain.{' '}
                {searchResult.explored} candidates · {searchResult.status}.
              </p>
            )}
            {arenaInput && arenaFrame && arenaReference && arenaVariant ? (
              <>
                <div className="arena-meta">
                  <code>{JSON.stringify(arenaInput)}</code>
                  {searchResult && (
                    <span>
                      {searchResult.explored} candidates ·{' '}
                      {searchResult.durationMs.toFixed(2)} ms ·{' '}
                      {searchResult.bounds.strategy} ·{' '}
                      {witness?.minimizationSteps ?? 0} shrink steps · seed{' '}
                      {searchResult.bounds.seed} · budget{' '}
                      {searchResult.bounds.maxCandidates} /{' '}
                      {searchResult.bounds.maxMs} ms
                    </span>
                  )}
                </div>
                <div className="arena-grid">
                  {(
                    [
                      [arenaReference, arenaFrame.left, 'Reference'],
                      [arenaVariant, arenaFrame.right, 'Misconception'],
                    ] as const
                  ).map(([execution, frame, title]) => (
                    <section className="panel" key={title}>
                      <div className="panel-heading">
                        {title === 'Reference' ? (
                          <Check size={17} />
                        ) : (
                          <GitCompareArrows size={17} />
                        )}
                        <h2>{title}</h2>
                        <RunStatus run={execution} />
                      </div>
                      <div className="arena-body">
                        {frame ? (
                          <Visualization
                            input={arenaInput}
                            state={frame.after}
                            compact
                          />
                        ) : (
                          <p className="muted">
                            {execution.message ??
                              'This implementation did not reach this checkpoint.'}
                          </p>
                        )}
                      </div>
                    </section>
                  ))}
                </div>
                <div className="panel arena-controls">
                  <button
                    className="icon"
                    aria-label="Previous comparison checkpoint"
                    disabled={arenaStep === 0}
                    onClick={() => setArenaStep(arenaStep - 1)}
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <span>
                    {arenaFrame.title} · {arenaStep + 1}/{arenaFrames.length}
                  </span>
                  <input
                    aria-label="Comparison timeline"
                    type="range"
                    min={0}
                    max={arenaFrames.length - 1}
                    value={arenaStep}
                    onChange={(e) => setArenaStep(+e.target.value)}
                  />
                  <button
                    className="icon"
                    aria-label="Next comparison checkpoint"
                    disabled={arenaStep === arenaFrames.length - 1}
                    onClick={() => setArenaStep(arenaStep + 1)}
                  >
                    <ChevronRight size={20} />
                  </button>
                </div>
                <section className="panel experiment">
                  <div>
                    <div className="eyebrow amber">OBSERVATION</div>
                    <h2>
                      {currentDifference
                        ? `${label(currentDifference.field)} · ${format(currentDifference.reference)} → ${format(currentDifference.variant)}`
                        : 'Both traces agree on this input'}
                    </h2>
                    <p>{model.explanation}</p>
                    {currentDifference && (
                      <button
                        className="subtle"
                        onClick={() => {
                          const index = arenaFrames.findIndex((frame) =>
                            [frame.left, frame.right].some(
                              (event) =>
                                event?.checkpoint?.phase ===
                                  currentDifference.phase &&
                                event.checkpoint.occurrence ===
                                  currentDifference.occurrence,
                            ),
                          )
                          setArenaStep(
                            currentDifference.phase === 'precondition'
                              ? 0
                              : index < 0
                                ? arenaFrames.length - 1
                                : index,
                          )
                        }}
                      >
                        Jump to divergence <ArrowRight size={14} />
                      </button>
                    )}
                    {currentDifference &&
                      same(arenaReference.result, arenaVariant.result) &&
                      arenaReference.status === 'COMPLETED' &&
                      arenaVariant.status === 'COMPLETED' && (
                        <p>
                          The final result happens to match even though the
                          execution differs.
                        </p>
                      )}
                  </div>
                  {model.id === 'unsorted' ? (
                    <p>Ordinary binary-search predictions use sorted inputs.</p>
                  ) : (
                    <div>
                      <button className="button secondary" onClick={followUp}>
                        Ask a distinguishing question
                      </button>
                      <button
                        className="button primary"
                        onClick={() => startTransfer(model)}
                      >
                        Try a transfer check <ArrowRight size={16} />
                      </button>
                    </div>
                  )}
                </section>
                {error && (
                  <p role="alert" className="error">
                    {error}
                  </p>
                )}
              </>
            ) : (
              !searching &&
              !searchResult && (
                <div className="panel empty">
                  <GitCompareArrows size={34} />
                  <h2>Run a controlled experiment</h2>
                  <p>
                    Choose a hypothesis and generate an input that makes its
                    execution differ from the reference.
                  </p>
                </div>
              )
            )}
          </>
        )}
        {view === 'map' && (
          <>
            <section className="intro">
              <div>
                <div className="eyebrow">
                  <Workflow size={15} /> CONCEPT DEPENDENCIES
                </div>
                <h1>
                  Learning <em>map.</em>
                </h1>
                <p>
                  Review recent prediction and transfer evidence stored in this
                  browser.
                </p>
              </div>
              <button
                className="button secondary"
                onClick={() => setResetOpen(true)}
                disabled={!progress.length}
              >
                <RotateCcw size={16} /> Reset progress
              </button>
            </section>
            {storageError && (
              <p role="status" className="callout">
                Browser storage is unavailable. Progress may disappear after a
                reload.
              </p>
            )}
            <div className="map-grid">
              {choices.map((kind) => (
                <section className="panel" key={kind}>
                  <div className="panel-heading">
                    <BookOpen size={17} />
                    <h2>{labs[kind].title}</h2>
                  </div>
                  {concepts
                    .filter((c) => c.kind === kind)
                    .map((c) => {
                      const evidence = progress.filter(
                        (e) => e.concept === c.id,
                      )
                      const latest = evidence.at(-1)
                      return (
                        <div className="map-node" key={c.id}>
                          <strong>{c.name}</strong>
                          <span className={latest?.correct ? 'ok' : 'muted'}>
                            {!latest
                              ? 'Not yet assessed'
                              : latest.correct
                                ? 'Correct on recent check'
                                : 'Needs reinforcement'}
                          </span>
                          <p>{c.detail}</p>
                          {c.requires.length > 0 && (
                            <small>
                              Builds on{' '}
                              {c.requires
                                .map(
                                  (id) =>
                                    concepts.find((entry) => entry.id === id)
                                      ?.name,
                                )
                                .join(', ')}
                            </small>
                          )}
                          <button
                            className="subtle concept-link"
                            onClick={() => {
                              switchLab(kind)
                              if (c.id === 'sorted') {
                                findWitness(
                                  models.find((m) => m.id === 'unsorted')!,
                                )
                                return
                              }
                              const exercise = transfer(kind, c.id, [])
                              if (exercise)
                                load(exercise.input, 'prediction', exercise)
                            }}
                          >
                            {c.id === 'sorted'
                              ? 'Explore the precondition'
                              : 'Practice this concept'}{' '}
                            <ArrowRight size={14} />
                          </button>
                        </div>
                      )
                    })}
                  <button
                    className="subtle map-link"
                    onClick={() => switchLab(kind)}
                  >
                    Practice in laboratory <ArrowRight size={15} />
                  </button>
                </section>
              ))}
            </div>
            <section className="panel recent">
              <div className="panel-heading">
                <Activity size={17} />
                <h2>Recent evidence</h2>
              </div>
              {progress.length ? (
                <ul>
                  {progress
                    .slice(-8)
                    .reverse()
                    .map((e, i) => (
                      <li key={i}>
                        <span>
                          {concepts.find((c) => c.id === e.concept)?.name} ·{' '}
                          {e.mode}
                        </span>
                        <span className={e.correct ? 'ok' : 'amber'}>
                          {e.correct ? 'Matched' : 'Diverged'}
                        </span>
                      </li>
                    ))}
                </ul>
              ) : (
                <p>No predictions recorded yet.</p>
              )}
            </section>
          </>
        )}
      </main>
      <footer>
        <span>TraceGap · Algorithm comprehension lab</span>
        <span>
          <i /> Executed locally in your browser
        </span>
      </footer>
      {editor && (
        <Modal title="Edit input" close={() => setEditor(undefined)}>
          <form className="editor" onSubmit={saveInput}>
            <label htmlFor="input-json">Supported input JSON</label>
            <textarea
              id="input-json"
              autoFocus
              rows={12}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            {editorError && (
              <p role="alert" className="error">
                {editorError}
              </p>
            )}
            <button className="button primary">
              Apply input <ArrowRight size={15} />
            </button>
          </form>
        </Modal>
      )}
      {help && (
        <Modal title="How to use TraceGap" close={() => setHelp(false)}>
          <ol className="help-list">
            <li>Choose an algorithm and predict the next observable state.</li>
            <li>
              Run the prediction to see the recorded state and any compatible
              executable hypotheses.
            </li>
            <li>
              Generate a counterexample and replay both runs by checkpoint.
            </li>
            <li>
              Try an adaptive question or a transfer check on different input.
            </li>
          </ol>
        </Modal>
      )}
      {resetOpen && (
        <Modal
          title="Delete local learning progress?"
          close={() => setResetOpen(false)}
        >
          <p>
            This removes the prediction and follow-up history saved in this
            browser.
          </p>
          <button
            className="button primary"
            onClick={() => {
              try {
                resetProgress(localStorage)
                setProgress([])
              } catch {
                setStorageError(true)
              }
              setResetOpen(false)
            }}
          >
            Delete progress
          </button>
        </Modal>
      )}
    </>
  )
}
function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog ref={ref} aria-labelledby="modal-title" onCancel={close}>
      <div className="modal-heading">
        <h2 id="modal-title">{title}</h2>
        <button
          className="icon"
          type="button"
          aria-label="Close dialog"
          onClick={close}
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  )
}
