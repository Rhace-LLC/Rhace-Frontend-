import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { rulesFor, type RuleContext, type RuleDef, type RuleState, type RuleValue } from '../domain/bookingRules';
import type { Vertical } from '../domain/types';

const input =
  'type-res-body h-10 rounded-res-sm border border-res-line bg-res-surface px-3 font-normal text-res-ink outline-none placeholder:text-res-ink-muted focus:border-res-brand';
const chip = (on: boolean) =>
  `type-res-small cursor-pointer rounded-full border px-3 py-1.5 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-res-brand ${
    on ? 'border-res-brand bg-res-secondary text-res-brand' : 'border-res-line bg-res-card text-res-ink hover:bg-res-surface'
  }`;

interface DurationProps {
  value: number;
  onChange: (value: number) => void;
  units: { id: string; label: string; factor: number }[];
  presets?: number[];
  min: number;
  max: number;
  presetLabel?: (value: number) => string;
}

/** A number with a unit switch (minutes/hours, hours/days). The stored value is in the base unit. */
function Duration({ value, onChange, units, presets = [], min, max }: DurationProps) {
  // Start on the largest unit that divides the value evenly.
  const initial = [...units].reverse().find((u) => u.factor <= value && value % u.factor === 0) ?? units[0];
  const [unitId, setUnitId] = useState(initial.id);
  const unit = units.find((u) => u.id === unitId) ?? units[0];
  const shown = value / unit.factor;
  const show = (minutes: number) =>
    minutes >= 60 && minutes % 60 === 0 && units.some((u) => u.id === 'hr') ? `${minutes / 60} hr` : `${minutes} min`;

  return (
    <div className="space-y-2">
      {presets.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {presets.map((preset) => (
            <button key={preset} type="button" onClick={() => onChange(preset)} className={chip(value === preset)}>
              {show(preset)}
            </button>
          ))}
        </div>
      )}
      <div className="flex items-center gap-2">
        <input
          type="number"
          min={min / unit.factor}
          max={max / unit.factor}
          step="any"
          value={Number.isFinite(shown) ? shown : ''}
          onChange={(e) => {
            const next = Math.round(Number(e.target.value) * unit.factor);
            if (Number.isFinite(next)) onChange(Math.min(max, Math.max(min, next)));
          }}
          className={`${input} w-24`}
          aria-label="Amount"
        />
        {units.length > 1 && (
          <select value={unitId} onChange={(e) => setUnitId(e.target.value)} className={`${input} w-28`} aria-label="Unit">
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
}

function Control({
  def,
  value,
  onChange,
  ctx,
}: {
  def: RuleDef;
  value: RuleValue;
  onChange: (value: RuleValue) => void;
  ctx: RuleContext;
}) {
  const c = def.control;
  switch (c.type) {
    case 'toggle':
      return null;
    case 'select':
      return (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={def.title}>
          {c.options.map((o) => (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={value === o.value}
              onClick={() => onChange(o.value)}
              className={chip(value === o.value)}
            >
              {o.label}
            </button>
          ))}
        </div>
      );
    case 'duration':
      return (
        <Duration
          value={Number(value)}
          onChange={onChange}
          units={c.units}
          presets={c.presets}
          min={c.min}
          max={c.max}
        />
      );
    case 'number':
      return (
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={c.min}
            max={c.max}
            value={Number(value)}
            onChange={(e) => onChange(Math.min(c.max, Math.max(c.min, Math.floor(Number(e.target.value)) || c.min)))}
            className={`${input} w-24`}
            aria-label={def.title}
          />
          <span className="type-res-small font-normal text-res-ink-muted">{c.suffix}</span>
        </div>
      );
    case 'time':
      return (
        <input
          type="time"
          value={String(value)}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          className={`${input} w-36`}
          aria-label={def.title}
        />
      );
    case 'money':
      return (
        <div className="flex items-center gap-2">
          <span className="type-res-small font-semibold text-res-ink-muted">{ctx.currency}</span>
          <input
            type="number"
            min={0}
            value={Number(value)}
            onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
            className={`${input} w-40`}
            aria-label={def.title}
          />
        </div>
      );
    case 'cancellation': {
      const refundable = Number(value) !== 0;
      return (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Cancellation">
            <button type="button" role="radio" aria-checked={refundable} onClick={() => onChange(24)} className={chip(refundable)}>
              Free cancellation
            </button>
            <button type="button" role="radio" aria-checked={!refundable} onClick={() => onChange(0)} className={chip(!refundable)}>
              Non-refundable
            </button>
          </div>
          {refundable && (
            <div className="flex items-center gap-2">
              <span className="type-res-small font-normal text-res-ink-muted">Up to</span>
              <Duration
                value={Number(value)}
                onChange={(v) => onChange(Math.max(1, v))}
                units={[
                  { id: 'h', label: 'hours before', factor: 1 },
                  { id: 'd', label: 'days before', factor: 24 },
                ]}
                presets={[]}
                min={1}
                max={24 * 60}
              />
            </div>
          )}
        </div>
      );
    }
  }
}

function Row({
  def,
  state,
  onChange,
  ctx,
}: {
  def: RuleDef;
  state: RuleState;
  onChange: (next: RuleState) => void;
  ctx: RuleContext;
}) {
  const value = state.values[def.id];
  const on = value !== undefined;
  const set = (next: RuleValue | undefined) => {
    const values = { ...state.values };
    if (next === undefined) delete values[def.id];
    else values[def.id] = next;
    onChange({ ...state, values });
  };
  return (
    <div className={`rounded-res-md border p-3.5 ${on ? 'border-res-brand/40 bg-res-card' : 'border-res-line bg-res-surface'}`}>
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => set(e.target.checked ? def.initial : undefined)}
          className="mt-1 size-4 shrink-0 accent-res-brand"
        />
        <span className="min-w-0">
          <span className="type-res-body block font-semibold text-res-ink">{def.title}</span>
          {def.hint && <span className="type-res-small block font-normal text-res-ink-muted">{def.hint}</span>}
        </span>
      </label>
      {on && def.control.type !== 'toggle' && (
        <div className="mt-3 pl-7">
          <Control def={def} value={value} onChange={set} ctx={ctx} />
        </div>
      )}
    </div>
  );
}

/** One rule per topic, each with its own input, instead of a pile of overlapping checkboxes. */
export function BlueprintRulesEditor({
  vertical,
  state,
  onChange,
  ctx,
}: {
  vertical: Vertical;
  state: RuleState;
  onChange: (next: RuleState) => void;
  ctx: RuleContext;
}) {
  const [draft, setDraft] = useState('');
  const defs = rulesFor(vertical);
  const booking = defs.filter((d) => d.section === 'booking' && d.control.type !== 'toggle');
  const venue = defs.filter((d) => d.section === 'venue' && d.control.type !== 'toggle');
  const toggles = defs.filter((d) => d.control.type === 'toggle');

  const addCustom = () => {
    const text = draft.trim();
    if (!text || state.custom.includes(text)) return;
    onChange({ ...state, custom: [...state.custom, text] });
    setDraft('');
  };

  const group = (title: string, list: RuleDef[]) =>
    list.length === 0 ? null : (
      <div className="space-y-2">
        <p className="type-res-caption font-medium tracking-[0.2px] text-res-ink-muted uppercase">{title}</p>
        <div className="grid gap-2 lg:grid-cols-2">
          {list.map((def) => (
            <Row key={def.id} def={def} state={state} onChange={onChange} ctx={ctx} />
          ))}
        </div>
      </div>
    );

  return (
    <div className="space-y-5">
      {group(vertical === 'hotel' ? 'Stay and booking' : 'Booking', booking)}
      {group(vertical === 'hotel' ? 'Guests and house rules' : 'On the day', venue)}

      {toggles.length > 0 && (
        <div className="space-y-2">
          <p className="type-res-caption font-medium tracking-[0.2px] text-res-ink-muted uppercase">Other rules</p>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {toggles.map((def) => {
              const on = state.values[def.id] !== undefined;
              return (
                <label
                  key={def.id}
                  className="type-res-small flex cursor-pointer items-center gap-2 rounded-res-sm bg-res-surface px-3 py-2.5 font-normal text-res-ink"
                >
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={(e) => {
                      const values = { ...state.values };
                      if (e.target.checked) values[def.id] = true;
                      else delete values[def.id];
                      onChange({ ...state, values });
                    }}
                    className="size-4 shrink-0 accent-res-brand"
                  />
                  {def.title}
                </label>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <p className="type-res-caption font-medium tracking-[0.2px] text-res-ink-muted uppercase">Your own rules</p>
        {state.custom.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {state.custom.map((rule) => (
              <li key={rule} className="type-res-small flex items-center gap-1.5 rounded-full bg-res-secondary py-1 pr-1.5 pl-3 font-semibold text-res-brand">
                {rule}
                <button
                  type="button"
                  aria-label={`Remove ${rule}`}
                  onClick={() => onChange({ ...state, custom: state.custom.filter((r) => r !== rule) })}
                  className="flex size-5 cursor-pointer items-center justify-center rounded-full hover:bg-res-card"
                >
                  <X size={12} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCustom();
              }
            }}
            placeholder="Add a rule in your own words"
            className={`${input} flex-1`}
          />
          <button
            type="button"
            onClick={addCustom}
            className="type-res-small flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-res-surface px-4 font-semibold text-res-ink hover:text-res-brand"
          >
            <Plus size={14} /> Add
          </button>
        </div>
      </div>
    </div>
  );
}
