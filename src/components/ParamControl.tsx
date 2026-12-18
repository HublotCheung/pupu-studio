/* Hublot_Cheung */
import type { ParamSpec } from '../core/devices';
import type { ParamValue } from '../core/schema';
import { useI18n } from '../i18n/useI18n';

export function ParamControl({
  spec,
  value,
  onChange,
}: {
  spec: ParamSpec;
  value: ParamValue | undefined;
  onChange: (value: ParamValue) => void;
}) {
  const { t } = useI18n();
  const label = t(spec.labelKey);
  const current = value ?? spec.default;

  if (spec.type === 'select') {
    return (
      <label className="param-row">
        <span className="param-label">{label}</span>
        <select
          className="input input-sm"
          value={String(current)}
          onChange={(e) => onChange(e.target.value)}
        >
          {(spec.options ?? []).map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
    );
  }

  if (spec.type === 'string') {
    return (
      <label className="param-row">
        <span className="param-label">{label}</span>
        <input
          className="input input-sm"
          type="text"
          value={String(current)}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
    );
  }

  if (spec.type === 'boolean') {
    return (
      <label className="param-row">
        <span className="param-label">{label}</span>
        <input
          type="checkbox"
          checked={Boolean(current)}
          onChange={(e) => onChange(e.target.checked)}
        />
      </label>
    );
  }

  const min = spec.min ?? 0;
  const max = spec.max ?? 1;
  const step = spec.step ?? 0.01;
  const numeric = Number(current);
  return (
    <label className="param-row">
      <span className="param-label">{label}</span>
      <div className="param-slider">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={Number.isFinite(numeric) ? numeric : min}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        <span className="param-value">
          {step >= 1 ? Math.round(numeric) : numeric.toFixed(step < 0.01 ? 3 : 2)}
        </span>
      </div>
    </label>
  );
}
