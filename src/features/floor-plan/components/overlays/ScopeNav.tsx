import { useState } from 'react';
import { useConfirm } from '@/components/others/useConfirm';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { CanvasMode } from '../../core/types';
import { floorCode, formatFloor } from '../../domain/floorLabel';

/** Sentinel value for the "All …" choice, used by read-only inventory filters. */
export const SCOPE_ALL = '__all__';

interface ScopeNavProps {
  /** When set, the area dropdown gets a leading "all" option with this label. */
  allAreasLabel?: string;
  /** When set, the floor dropdown gets a leading "all" option with this label. */
  allFloorsLabel?: string;
  mode?: CanvasMode;
  areaLabel?: string;
  areaOptions?: string[];
  activeArea?: string;
  onSelectArea?: (value: string) => void;
  onAddArea?: (name: string) => void;
  onDeleteArea?: () => void;
  onRenameArea?: (to: string) => void;
  floorOptions: string[];
  activeFloor: string;
  onSelectFloor: (value: string) => void;
  onAddFloor?: (name: string) => void;
  onDeleteFloor?: () => void;
  onRenameFloor?: (to: string) => void;
}

const inputClass = 'rounded-md border border-gray-300 bg-white px-2 py-1 text-xs text-gray-800';

function AddInput({ placeholder, onAdd }: { placeholder: string; onAdd: (value: string) => void }) {
  const [value, setValue] = useState('');
  const submit = () => {
    const trimmed = value.trim();
    if (!trimmed) return;
    onAdd(trimmed);
    setValue('');
  };
  return (
    <div className="flex items-center gap-1">
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') submit();
        }}
        placeholder={placeholder}
        className={inputClass}
      />
      <button
        type="button"
        onClick={submit}
        title={`Add ${placeholder.toLowerCase()}`}
        className="rounded-md border border-gray-300 bg-white p-1 text-gray-500 hover:bg-gray-50"
      >
        <Plus size={14} />
      </button>
    </div>
  );
}

function RenameControl({
  title,
  initial,
  prefix,
  placeholder,
  onRename,
}: {
  title: string;
  initial: string;
  /** Shown before the input to explain that a prefix is added automatically. */
  prefix?: string;
  placeholder?: string;
  onRename: (to: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(initial);
  if (!open) {
    return (
      <button
        type="button"
        title={title}
        onClick={() => {
          setValue(initial);
          setOpen(true);
        }}
        className="rounded-md border border-gray-300 bg-white p-1 text-gray-500 hover:bg-gray-50"
      >
        <Pencil size={14} />
      </button>
    );
  }
  const submit = () => {
    const trimmed = value.trim();
    if (trimmed && trimmed !== initial) onRename(trimmed);
    setOpen(false);
  };
  return (
    <div className="flex items-center gap-1">
      {prefix && <span className="text-xs text-gray-500">{prefix}</span>}
      <input
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') submit();
          if (e.key === 'Escape') setOpen(false);
        }}
        placeholder={placeholder}
        className={`${inputClass} w-24`}
      />
      <button
        type="button"
        title="Save"
        onClick={submit}
        className="rounded-md border border-gray-300 bg-white p-1 text-emerald-600 hover:bg-gray-50"
      >
        <Check size={14} />
      </button>
      <button
        type="button"
        title="Cancel"
        onClick={() => setOpen(false)}
        className="rounded-md border border-gray-300 bg-white p-1 text-gray-500 hover:bg-gray-50"
      >
        <X size={14} />
      </button>
    </div>
  );
}

function DeleteControl({
  title,
  disabled,
  onClick,
  confirmText,
}: {
  title: string;
  disabled?: boolean;
  onClick: () => void;
  /** What gets lost, shown in the confirmation. */
  confirmText: string;
}) {
  const { confirm, confirmDialog } = useConfirm();
  return (
    <>
      <button
        type="button"
        title={title}
        disabled={disabled}
        onClick={async () => {
          const yes = await confirm({
            type: 'danger',
            title: `${title}?`,
            text: confirmText,
            confirmLabel: 'Delete',
          });
          if (yes) onClick();
        }}
        className="rounded-md border border-red-200 bg-white p-1 text-red-500 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Trash2 size={14} />
      </button>
      {confirmDialog}
    </>
  );
}

export function ScopeNav({
  allAreasLabel,
  allFloorsLabel,
  mode,
  areaLabel,
  areaOptions = [],
  activeArea,
  onSelectArea,
  onAddArea,
  onDeleteArea,
  onRenameArea,
  floorOptions,
  activeFloor,
  onSelectFloor,
  onAddFloor,
  onDeleteFloor,
  onRenameFloor,
}: ScopeNavProps) {
  const editing = mode === 'edit';

  return (
    <div className="flex flex-wrap items-center gap-3">
      {areaLabel && (
        <div className="flex flex-wrap items-center gap-1">
          <label className="flex items-center gap-2 text-xs text-gray-500">
            {areaLabel}
            <select
              value={activeArea ?? areaOptions[0] ?? ''}
              onChange={(e) => onSelectArea?.(e.target.value)}
              className={inputClass}
            >
              {allAreasLabel && <option value={SCOPE_ALL}>{allAreasLabel}</option>}
              {!allAreasLabel && areaOptions.length === 0 && (
                <option value="">No {areaLabel.toLowerCase()}</option>
              )}
              {areaOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
          {editing && onAddArea && (
            <AddInput placeholder={`New ${areaLabel.toLowerCase()}`} onAdd={onAddArea} />
          )}
          {editing && onRenameArea && activeArea && activeArea !== SCOPE_ALL && (
            <RenameControl
              title={`Rename ${areaLabel.toLowerCase()}`}
              initial={activeArea}
              onRename={onRenameArea}
            />
          )}
          {editing && onDeleteArea && (
            <DeleteControl
              title={`Delete ${areaLabel.toLowerCase()}`}
              confirmText={`"${activeArea ?? ''}" and every unit placed in it will be removed.`}
              disabled={areaOptions.length <= 1}
              onClick={onDeleteArea}
            />
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1">
        <label className="flex items-center gap-2 text-xs text-gray-500">
          Floor
          <select
            value={activeFloor}
            onChange={(e) => onSelectFloor(e.target.value)}
            className={inputClass}
          >
            {/* Empty state: legacy plans can have no floors recorded. Without
                this the select renders zero options and looks broken. */}
            {allFloorsLabel && <option value={SCOPE_ALL}>{allFloorsLabel}</option>}
            {!allFloorsLabel && floorOptions.length === 0 && <option value="">No floors yet</option>}
            {/* Self-heal: show the active value even when it is not in the
                list (e.g. restored plan with a stale floor string), otherwise
                React renders the select with no visible selection. */}
            {activeFloor && activeFloor !== SCOPE_ALL && !floorOptions.includes(activeFloor) && (
              <option value={activeFloor}>{formatFloor(activeFloor)}</option>
            )}
            {floorOptions.map((floor) => (
              <option key={floor} value={floor}>
                {formatFloor(floor)}
              </option>
            ))}
          </select>
        </label>
        {editing && onAddFloor && (
          <AddInput placeholder="New floor, e.g. 2" onAdd={(v) => onAddFloor(floorCode(v))} />
        )}
        {editing && onRenameFloor && activeFloor && activeFloor !== SCOPE_ALL && (
          <RenameControl
            title="Rename floor"
            initial={floorCode(activeFloor)}
            placeholder="e.g. 2"
            onRename={(v) => onRenameFloor(floorCode(v))}
          />
        )}
        {editing && onDeleteFloor && (
          <DeleteControl
            title="Delete floor"
            confirmText={`${formatFloor(activeFloor)} and every unit placed on it will be removed.`}
            disabled={floorOptions.length <= 1}
            onClick={onDeleteFloor}
          />
        )}
      </div>
    </div>
  );
}
