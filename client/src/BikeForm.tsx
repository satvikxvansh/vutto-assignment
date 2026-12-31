import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { Catalog, EstimateRequest, Part, Rating } from './types';

const PARTS: { value: Part; label: string }[] = [
  { value: 'engine', label: 'Engine' },
  { value: 'tyres', label: 'Tyres' },
  { value: 'brakes', label: 'Brakes' },
  { value: 'body', label: 'Body' },
];

const RATINGS: Option<Rating>[] = [
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Fair' },
  { value: 'poor', label: 'Poor' },
];

const DEFAULTS: EstimateRequest = {
  owners: 1,
  registeredIn: 'delhi_ncr',
  accident: 'none',
  serviceHistory: 'partial',
  insuranceValid: true,
  condition: { engine: 'good', tyres: 'good', brakes: 'good', body: 'good' },
};

interface Props {
  catalog: Catalog;
  fieldErrors: Record<string, string>;
  isPricing: boolean;
  onChange: () => void;
  onSubmit: (bike: EstimateRequest) => void;
}

/** The server checks every value, so its messages are shown here instead of repeating the rules. */
export function BikeForm({ catalog, fieldErrors, isPricing, onChange, onSubmit }: Props) {
  const [makeId, setMakeId] = useState('');
  const [modelId, setModelId] = useState('');
  const [bike, setBike] = useState(DEFAULTS);
  const formRef = useRef<HTMLFormElement>(null);

  const make = catalog.makes.find((m) => m.id === makeId);
  const model = make?.models.find((m) => m.id === modelId);
  const { currentYear, earliestYear, maxKm } = catalog.limits;
  const firstYear = Math.max(earliestYear, model?.launchYear ?? 0);
  const years = Array.from({ length: currentYear - firstYear + 1 }, (_, i) => currentYear - i);

  const update = (changes: Partial<EstimateRequest>) => {
    setBike((current) => ({ ...current, ...changes }));
    onChange();
  };

  useEffect(() => {
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [fieldErrors]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(bike);
  };

  return (
    <form className="panel bike-form" ref={formRef} onSubmit={handleSubmit} noValidate>
      <h1>Bike details</h1>

      <div className="form-group">
        <SelectField
          label="Make"
          value={makeId}
          options={catalog.makes.map((m) => ({ value: m.id, label: m.name }))}
          error={makeId ? undefined : fieldErrors.variantId}
          onChange={(id) => {
            setMakeId(id);
            setModelId('');
            update({ variantId: undefined });
          }}
        />
        <SelectField
          label="Model"
          value={modelId}
          disabled={!make}
          options={make?.models.map((m) => ({ value: m.id, label: m.name })) ?? []}
          error={makeId && !modelId ? fieldErrors.variantId : undefined}
          onChange={(id) => {
            const newModel = make?.models.find((m) => m.id === id);
            const onlyVariant = newModel?.variants.length === 1 ? newModel.variants[0]?.id : undefined;
            const isTooOld = (bike.registrationYear ?? currentYear) < (newModel?.launchYear ?? 0);
            setModelId(id);
            update({ variantId: onlyVariant, ...(isTooOld ? { registrationYear: undefined } : {}) });
          }}
        />
        <SelectField
          label="Variant"
          hint="Pick the closest one sold today."
          value={bike.variantId ?? ''}
          disabled={!model}
          options={model?.variants.map((v) => ({ value: v.id, label: v.name })) ?? []}
          error={modelId ? fieldErrors.variantId : undefined}
          onChange={(id) => update({ variantId: id })}
        />
      </div>

      <div className="form-group">
        <SelectField
          label="Registration year"
          value={String(bike.registrationYear ?? '')}
          options={years.map((year) => ({ value: String(year), label: String(year) }))}
          error={fieldErrors.registrationYear}
          onChange={(year) => update({ registrationYear: Number(year) })}
        />
        <Field label="Distance driven (km)" error={fieldErrors.kmDriven}>
          {(aria) => (
            <input
              {...aria}
              className="control"
              type="number"
              inputMode="numeric"
              min={0}
              max={maxKm}
              placeholder="For example, 18000"
              value={bike.kmDriven ?? ''}
              onChange={(e) => update({ kmDriven: e.target.value === '' ? undefined : Number(e.target.value) })}
            />
          )}
        </Field>
        <Choice
          label="Owners so far"
          value={bike.owners}
          options={[
            { value: 1, label: '1' },
            { value: 2, label: '2' },
            { value: 3, label: '3' },
            { value: 4, label: '4 or more' },
          ]}
          onChange={(owners) => update({ owners })}
        />
        <Choice
          label="Registered in"
          value={bike.registeredIn}
          options={[
            { value: 'delhi_ncr', label: 'Delhi NCR' },
            { value: 'other_state', label: 'Elsewhere' },
          ]}
          onChange={(registeredIn) => update({ registeredIn })}
        />
      </div>

      <div className="form-group">
        <Choice
          label="Accident history"
          value={bike.accident}
          options={[
            { value: 'none', label: 'None' },
            { value: 'minor', label: 'Minor' },
            { value: 'major', label: 'Major' },
          ]}
          onChange={(accident) => update({ accident })}
        />
        <Choice
          label="Service records"
          value={bike.serviceHistory}
          options={[
            { value: 'full', label: 'Full' },
            { value: 'partial', label: 'Partial' },
            { value: 'none', label: 'None' },
          ]}
          onChange={(serviceHistory) => update({ serviceHistory })}
        />
        <Choice
          label="Insurance"
          value={bike.insuranceValid ? 'valid' : 'expired'}
          options={[
            { value: 'valid', label: 'Valid' },
            { value: 'expired', label: 'Expired' },
          ]}
          onChange={(value) => update({ insuranceValid: value === 'valid' })}
        />
      </div>

      <div className="form-group">
        <h2>Condition</h2>
        {PARTS.map((part) => (
          <Choice
            key={part.value}
            inline
            label={part.label}
            value={bike.condition[part.value]}
            options={RATINGS}
            onChange={(rating) => update({ condition: { ...bike.condition, [part.value]: rating } })}
          />
        ))}
      </div>

      <button className="button" disabled={isPricing}>
        {isPricing ? 'Getting price…' : 'Get price'}
      </button>
    </form>
  );
}

interface Option<T> {
  value: T;
  label: string;
}

interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  children: (aria: { id: string; 'aria-invalid': boolean; 'aria-describedby': string }) => ReactNode;
}

function Field({ label, hint, error, children }: FieldProps) {
  const id = `field-${label.toLowerCase().replace(/[^a-z]+/g, '-')}`;
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': `${id}-note` })}
      <span id={`${id}-note`} className={error ? 'field-error' : 'field-hint'}>
        {error ?? hint}
      </span>
    </div>
  );
}

interface SelectFieldProps {
  label: string;
  hint?: string;
  value: string;
  options: Option<string>[];
  disabled?: boolean;
  error?: string;
  onChange: (value: string) => void;
}

function SelectField({ label, hint, value, options, disabled, error, onChange }: SelectFieldProps) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(aria) => (
        <select
          {...aria}
          className="control"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="" disabled>
            Choose
          </option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

interface ChoiceProps<T> {
  label: string;
  value: T;
  options: Option<T>[];
  /** Puts the label beside the options instead of above them. */
  inline?: boolean;
  onChange: (value: T) => void;
}

/** A row of radio buttons shown as one pill-shaped control. */
function Choice<T extends string | number>({ label, value, options, inline, onChange }: ChoiceProps<T>) {
  return (
    <fieldset className={inline ? 'choice choice-inline' : 'choice'}>
      <legend className="field-label">{label}</legend>
      <div className="choice-options">
        {options.map((option) => (
          <label key={option.value} className="choice-option">
            <input
              type="radio"
              name={label}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
