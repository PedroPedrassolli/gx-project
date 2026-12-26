type FieldProps = {
  id: string;
  title: string;
  value: string;
  onChange: (value: string) => void;
  options?: Record<string, string>;
  all?: string;
  date?: boolean;
};

const NUMBER = { type: "number", min: "0", step: "100", inputMode: "numeric" } as const;
const DATE = { type: "date" } as const;

export function Field({ id, title, value, onChange, options, all = "Todos", date }: FieldProps) {
  return (
    <div className="field">
      <label htmlFor={id}>{title}</label>
      {options ? (
        <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
          {all && <option value="">{all}</option>}
          {Object.entries(options).map(([key, text]) => (
            <option key={key} value={key}>
              {text}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          {...(date ? DATE : NUMBER)}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </div>
  );
}
