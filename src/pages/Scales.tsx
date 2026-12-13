import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { hasSatellites, type RecorderSystem } from '../domain/fingerings';
import { SCALE_TEMPO } from '../domain/playMode';
import { displayName, FAMILIES, familyMembers, inst, ORDER } from '../domain/instruments';
import {
  buildScale, isKeyTransposing, keyChips, SCALE_IDS, scaleFingerings, scaleName, validPick, type ScaleDirection, type ScaleId,
  type ScaleRange,
} from '../domain/scales';
import type { InstId } from '../domain/types';
import { scaleFormat, scaleLines, type ScaleStaffProps } from '../render/ScaleStaff';
import { DESKTOP_FORMAT, type LineFormat } from '../render/layout';
import type { PlayContent } from '../ui/PlayMode';
import { requestScalePdf } from '../pdf/request';
import { isTouchLayout, useFormFactor } from '../shell/formFactor';
import { intentProps, lazyModule, lazyView } from '../shell/lazy';
import { readJSON, writeJSON } from '../shell/storage';
import { useApp } from '../state/store';
import { Segmented } from '../ui/Segmented';
import { usePdfJob } from '../ui/usePdfJob';
import { PLAY_MODE_LOAD_FAILED, playModeModule, usePlayModeLoad } from '../ui/usePlayModeLoad';
import { FINGERING_LOAD_FAILED, useFingeringKey, useFingeringPanel } from '../ui/fingering/useFingeringPanel';
import { useScaleAlternatives } from './scales/useScaleAlternatives';
import DesktopScales from './scales/DesktopScales';
import { ScalePaper } from './scales/ScalePaper';
import { BY, DIRECTIONS, RANGES, summaryOf, type KeysBy, type ScalesParts } from './scales/scalesParts';
import '../styles/print.css';
import s from './Scales.module.css';
import sr from '../styles/srOnly.module.css';

const KEY = 'fingerscore.scales';

/** The phone and tablet layout is a chunk of its own (design 4): the desktop never loads it. */
export const touchScalesModule = lazyModule(() => import('./scales/TouchScales').then(m => m.default));
const TouchScales = lazyView(touchScalesModule);

interface Settings {
  inst: InstId; scale: ScaleId; tonicPc: number; sharp: boolean; range: ScaleRange; direction: ScaleDirection; by: KeysBy;
  chartStyle: 'compact' | 'full'; recorderSystem: RecorderSystem; showAlternates: boolean; showNames: boolean;
  /** The player's fingering picks: note index in the scale's sequence → option index. */
  overrides: Record<number, number>;
  /** Whether the touch layout's folded settings are open (design 4.2). */
  touchSettingsOpen: boolean;
}

/** Settings that change the note sequence or its fingering tables: a change clears the picks. */
const SEQUENCE: (keyof Settings)[] = ['inst', 'scale', 'tonicPc', 'sharp', 'range', 'direction', 'recorderSystem'];

const CHART_STYLES: { value: Settings['chartStyle']; content: string }[] = [
  { value: 'compact', content: 'Compact' }, { value: 'full', content: 'Full key map' },
];
const SYSTEMS: { value: RecorderSystem; content: string }[] = [{ value: 'baroque', content: 'Baroque' }, { value: 'german', content: 'German fingering' }];

const capitalised = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const SCALE_TYPES = SCALE_IDS.map(value => ({ value, content: capitalised(scaleName(value)) }));

/** A stored field when it is one of the allowed values, else the fallback. */
function pick<T>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

/** Stored settings, checked field by field (design 4.4): unknown instrument → the preferred one, other unknowns → defaults. */
function load(preferred: InstId): Settings {
  const raw = readJSON<Record<string, unknown>>('local', KEY);
  const r = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
  const st: Settings = {
    inst: pick(r.inst, ORDER, preferred),
    scale: pick(r.scale, SCALE_IDS, 'maj'),
    tonicPc: pick(r.tonicPc, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 0),
    sharp: bool(r.sharp, false),
    range: pick(r.range, RANGES.map(o => o.value), 'one'),
    direction: pick(r.direction, DIRECTIONS.map(o => o.value), 'up'),
    by: pick(r.by, BY.map(o => o.value), 'read'),
    chartStyle: pick(r.chartStyle, CHART_STYLES.map(o => o.value), 'compact'),
    recorderSystem: pick(r.recorderSystem, SYSTEMS.map(o => o.value), 'baroque'),
    showAlternates: bool(r.showAlternates, false),
    showNames: bool(r.showNames, true),
    overrides: {},
    touchSettingsOpen: bool(r.touchSettingsOpen, false),
  };
  // A pick is kept only when its key is a note index of the rebuilt scale, its option index is valid for that note and
  // it differs from the automatic choice (which would count as changed without changing anything).
  const stored = r.overrides !== null && typeof r.overrides === 'object' && !Array.isArray(r.overrides) ? r.overrides as Record<string, unknown> : {};
  const notes = buildScale(st).notes;
  const fingerings = scaleFingerings(st.inst, notes, st.recorderSystem, {});
  for (const [key, value] of Object.entries(stored)) {
    if (!/^\d+$/.test(key)) continue;
    const index = Number(key);
    if (index < notes.length && validPick(value, fingerings[index].options) && value !== fingerings[index].auto) st.overrides[index] = value;
  }
  return st;
}

/** The Scales page (design 4.4): one control card, the notice, and the scale on paper. */
export default function Scales() {
  const [st, setSt] = useState<Settings>(() => load(useApp.getState().instId));
  // The note selected in a touch layout's preview (design 4.4): UI state, not stored; a new note sequence clears it.
  const [selected, setSelected] = useState<number | null>(null);
  const set = (patch: Partial<Settings>) => {
    if (SEQUENCE.some(k => k in patch)) closeAlt(false);
    if (SEQUENCE.some(k => k in patch && patch[k] !== st[k])) setSelected(null);
    setSt(prev => {
      const reset = SEQUENCE.some(k => k in patch && patch[k] !== prev[k]);
      return { ...prev, ...patch, ...(reset ? { overrides: {} } : {}) };
    });
  };
  const pickFingering = (index: number, option: number | null) => setSt(prev => {
    const overrides = { ...prev.overrides };
    if (option === null) delete overrides[index];
    else overrides[index] = option;
    return { ...prev, overrides };
  });
  useEffect(() => { writeJSON('local', KEY, st); }, [st]);

  const formFactor = useFormFactor();
  const touch = isTouchLayout(formFactor);
  const pdf = usePdfJob();
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfProgress, setPdfProgress] = useState('');

  const i = inst(st.inst);
  // The Fingering panel (design 4.4): a chart, the popover's "Show on instrument", the Fingering button or I opens it.
  const fingering = useFingeringPanel();
  const [panelIndex, setPanelIndex] = useState(0);
  const fingeringButton = useRef<HTMLButtonElement>(null);
  const openPanel = (index: number) => { setPanelIndex(index); fingering.show(); };
  // ‹ › in the panel: in a touch layout the selection moves with it, as on the sheet.
  const step = (index: number) => {
    setPanelIndex(index);
    if (touch) setSelected(index);
  };
  const { closeAlt, renderUnderChart } = useScaleAlternatives(i.kind, st.chartStyle, pickFingering, openPanel);
  const transposing = isKeyTransposing(st.inst);
  const name = scaleName(st.scale);
  const scale = useMemo(
    () => buildScale({ inst: st.inst, scale: st.scale, tonicPc: st.tonicPc, sharp: st.sharp, range: st.range, direction: st.direction }),
    [st.inst, st.scale, st.tonicPc, st.sharp, st.range, st.direction],
  );
  const fingerings = useMemo(
    () => scaleFingerings(st.inst, scale.notes, st.recorderSystem, st.overrides),
    [st.inst, scale, st.recorderSystem, st.overrides],
  );
  // Play mode (design 2026-11-27): the scale alone on the screen, one note per beat for auto-scroll.
  const staff = useMemo<ScaleStaffProps>(
    () => ({ inst: st.inst, scale, chartStyle: st.chartStyle, recorderSystem: st.recorderSystem, showNames: st.showNames, showAlternates: st.showAlternates, overrides: st.overrides }),
    [st.inst, scale, st.chartStyle, st.recorderSystem, st.showNames, st.showAlternates, st.overrides],
  );
  const [performing, setPerforming] = useState(false);
  const playModeButton = useRef<HTMLButtonElement>(null);
  const { value: PlayMode, failed: playModeFailed, request: enterPlayMode } = usePlayModeLoad(() => {
    closeAlt(false);
    fingering.close();
    setPerforming(true);
  });
  // On touch the mark and the Fingering card agree: I opens the card on the marked note. On the tablet closing the card
  // clears the mark; the phone's Note sheet keeps it, as on the sheet page.
  const clearsMark = touch && formFactor !== 'phone';
  const toggleFingering = () => {
    if (fingering.wanted) {
      fingering.close();
      if (clearsMark) setSelected(null);
    } else {
      openPanel(panelIndex);
      if (touch) setSelected(panelIndex);
    }
  };
  useFingeringKey(!performing, toggleFingering);
  const closeFingering = () => {
    fingering.close();
    if (clearsMark) setSelected(null);
    fingeringButton.current?.focus();
  };
  const panelNotes = useMemo(() => scale.notes.map((n, k) => ({
    id: String(k), written: n.written, name: n.spelled.name, rest: false, options: fingerings[k].options,
    chosen: fingerings[k].chosen ?? null, auto: fingerings[k].auto ?? null,
  })), [scale, fingerings]);
  const wasPerforming = useRef(false);
  useEffect(() => {
    if (wasPerforming.current && !performing) playModeButton.current?.focus();
    wasPerforming.current = performing;
  }, [performing]);

  const withAlternates = fingerings.filter(f => f.options.length >= 2).length;
  const changed = fingerings.filter(f => f.overridden).length;
  // The chips change with the scale type (major or minor tonic table); the selection is the written pitch class.
  const by = transposing ? st.by : 'read';
  const chips = keyChips(st.inst, st.scale, by);
  // A chip is a written pitch class plus its spelling; only a six-accidental key has two chips.
  const chipId = (c: { writtenPc: number; sharp: boolean }) => `${c.writtenPc}${c.sharp ? '♯' : ''}`;
  const current = chips.find(c => c.writtenPc === st.tonicPc && c.sharp === st.sharp) ?? chips.find(c => c.writtenPc === st.tonicPc)!;
  const caption = `${displayName(i)} · ${scale.tonic} ${name}` + (transposing ? ` · sounds ${current.concert} ${name}` : '');

  // Play mode asks for the scale at its line format: the desktop's gives today's 15 notes on today's paper, a touch
  // layout's fills the width, and so does its paper.
  const playContent = useCallback((format: LineFormat): PlayContent => {
    const fitted = { ...staff, format: scaleFormat(format.systemWidth, scale.sig) };
    return {
      node: <ScalePaper caption={caption} staff={fitted} fill={format !== DESKTOP_FORMAT} />,
      lines: scaleLines(fitted).map(l => ({ beats: l.notes, height: l.height })),
    };
  }, [staff, scale.sig, caption]);
  async function downloadPdf() {
    closeAlt(false);
    setPdfProgress('');
    setPdfError(null);
    const done = await pdf.start(o => requestScalePdf({
      inst: st.inst, scale, scaleName: name, caption, chartStyle: st.chartStyle, recorderSystem: st.recorderSystem,
      showNames: st.showNames, showAlternates: st.showAlternates, overrides: st.overrides,
    }, o), setPdfProgress);
    setPdfProgress('');
    if (done?.error) setPdfError(done.error);
  }

  const setKey = (id: string) => {
    const c = chips.find(k => chipId(k) === id)!;
    set({ tonicPc: c.writtenPc, sharp: c.sharp });
  };
  const chipOptions = chips.map(c => {
    if (!transposing) return { value: chipId(c), content: <span className={s.chipMain}>{c.written}</span>, name: c.written };
    const [lead, sub] = by === 'read' ? [c.written, `sounds ${c.concert}`] : [c.concert, `you read ${c.written}`];
    return {
      value: chipId(c),
      name: `${lead} · ${sub}`,
      content: <><span className={s.chipMain}>{lead}</span><span className={s.chipSub}>{sub}</span></>,
    };
  });

  const keysBy = transposing && (
    <div className={s.inline}>
      <span className={s.inlineLabel} aria-hidden="true">Name keys by</span>
      <Segmented label="Name keys by" size="small" value={st.by} options={BY} onChange={v => set({ by: v })} />
    </div>
  );
  const parts: ScalesParts = {
    caption,
    staff,
    sig: scale.sig,
    instrument: selectClass => {
      const select = (
        <select id="scales-inst" className={selectClass ?? s.select} value={st.inst} onChange={e => set({ inst: e.target.value as InstId })}>
          {FAMILIES.map(f => (
            <optgroup key={f} label={f}>
              {familyMembers(f).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
            </optgroup>
          ))}
        </select>
      );
      // A layout's own look: the label for screen readers only, the select without the field around it.
      if (selectClass) return <><label htmlFor="scales-inst" className={sr.srOnly}>Instrument</label>{select}</>;
      return <div className={s.field}><label htmlFor="scales-inst" className={s.label}>Instrument</label>{select}</div>;
    },
    instrumentName: inst(st.inst).name,
    scaleType: (
      <div className={s.field}>
        <label htmlFor="scales-scale" className={s.label}>Scale</label>
        <select id="scales-scale" className={s.select} value={st.scale} onChange={e => set({ scale: e.target.value as ScaleId })}>
          {SCALE_TYPES.map(o => <option key={o.value} value={o.value}>{o.content}</option>)}
        </select>
      </div>
    ),
    scaleTypes: SCALE_TYPES,
    scaleId: st.scale,
    setScale: id => set({ scale: id }),
    keys: (
      <div className={s.keys}>
        <div className={s.keysHead}>
          <span className={s.label} aria-hidden="true">Key</span>
          {keysBy}
        </div>
        <Segmented label="Key" size="chip" value={chipId(current)} options={chipOptions} onChange={setKey} />
      </div>
    ),
    keysBy,
    keyChips: chipOptions.map(o => ({ id: o.value, name: o.name, content: o.content })),
    keyId: chipId(current),
    setKey,
    range: (
      <div className={`${s.field} ${s.range}`}>
        <span className={s.label} aria-hidden="true">Range</span>
        <Segmented label="Range" value={st.range} options={RANGES} onChange={range => set({ range })} />
      </div>
    ),
    direction: (
      <div className={`${s.field} ${s.direction}`}>
        <span className={s.label} aria-hidden="true">Direction</span>
        <Segmented label="Direction" value={st.direction} options={DIRECTIONS} onChange={direction => set({ direction })} />
      </div>
    ),
    options: (
      <>
        {hasSatellites(i.kind) && (
          <div className={s.inline}>
            <span className={s.inlineLabel} aria-hidden="true">Charts:</span>
            <Segmented label="Chart style" size="small" value={st.chartStyle} options={CHART_STYLES} onChange={chartStyle => set({ chartStyle })} />
          </div>
        )}
        {i.kind === 'rec' && (
          <div className={s.inline}>
            <span className={s.inlineLabel} aria-hidden="true">Fingering:</span>
            <Segmented label="Recorder system" size="small" value={st.recorderSystem} options={SYSTEMS}
              onChange={recorderSystem => set({ recorderSystem })} />
          </div>
        )}
        <label className={s.check}>
          <input type="checkbox" checked={st.showAlternates} onChange={e => set({ showAlternates: e.target.checked })} />
          Show alternate fingerings
        </label>
        <label className={s.check}>
          <input type="checkbox" checked={st.showNames} onChange={e => set({ showNames: e.target.checked })} />
          Note names
        </label>
      </>
    ),
    alternates: withAlternates > 0 && (
      <div className={s.alts}>
        <span>
          {withAlternates} {withAlternates === 1 ? 'note has' : 'notes have'} alternate fingerings · {changed} changed by you
        </span>
        {changed > 0 && (
          <button type="button" className={s.reset} onClick={() => { closeAlt(false); set({ overrides: {} }); }}>Reset all to auto</button>
        )}
      </div>
    ),
    settingsOpen: st.touchSettingsOpen,
    setSettingsOpen: touchSettingsOpen => set({ touchSettingsOpen }),
    summary: summaryOf({ range: st.range, direction: st.direction, by }, transposing),
    notices: (
      <>
        {pdfError && <p role="alert" className={s.pdfError} data-print-hide="">{pdfError}</p>}
        {playModeFailed && <p role="alert" className={s.pdfError} data-print-hide="">{PLAY_MODE_LOAD_FAILED}</p>}
        {fingering.failed && <p role="alert" className={s.pdfError} data-print-hide="">{FINGERING_LOAD_FAILED}</p>}

        {/* The live region stays mounted so screen readers announce a notice when it appears. */}
        <div role="status" className={s.status} data-print-hide="">
          {scale.notice && <div className={s.notice}>{scale.notice}</div>}
          {pdfProgress && <div>{pdfProgress}</div>}
        </div>
      </>
    ),
    playMode: {
      node: performing && PlayMode && (
        <PlayMode tempo={SCALE_TEMPO} timeSig={[4, 4]} sig={scale.sig} onExit={() => setPerforming(false)}>
          {playContent}
        </PlayMode>
      ),
      enter: enterPlayMode,
      buttonRef: playModeButton,
      intent: intentProps(playModeModule),
    },
    pdf: { busy: pdf.busy, download: () => { void downloadPdf(); } },
    print: () => window.print(),
    fingering: {
      wanted: fingering.wanted,
      toggle: toggleFingering,
      buttonRef: fingeringButton,
      close: closeFingering,
      noteName: panelNotes.length > 0 ? panelNotes[Math.min(panelIndex, panelNotes.length - 1)].name : '',
      panel: variant => fingering.open && fingering.Panel && !performing && panelNotes.length > 0 && (
        <fingering.Panel inst={st.inst} recorderSystem={st.recorderSystem} notes={panelNotes} arrowKeys
          variant={variant === 'panel' ? undefined : variant}
          currentId={String(Math.min(panelIndex, panelNotes.length - 1))} onStep={id => step(Number(id))}
          onPick={(id, option) => pickFingering(Number(id), option)} onClose={closeFingering} />
      ),
    },
    renderUnderChart,
    openPanel,
    selected,
    select: setSelected,
  };
  // The page's only branch on the form factor.
  if (touch) return <TouchScales parts={parts} phone={formFactor === 'phone'} />;
  return <DesktopScales parts={parts} />;
}
