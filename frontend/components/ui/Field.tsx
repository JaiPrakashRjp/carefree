"use client";

import {
  cloneElement,
  type InputHTMLAttributes,
  isValidElement,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  useId,
  useState,
} from "react";
import { Eye, EyeOff } from "lucide-react";

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}

type Control = (props: never) => ReactElement;
const CONTROLS = new Set<Control>();

type Linkable = { id?: string; "aria-describedby"?: string; "aria-invalid"?: boolean };

/** Label + control + hint/error. Links the label to the control (click label → focus box; screen readers read it). */
export function Field({ label, error, hint, className, children }: FieldProps) {
  const autoId = useId();
  // Only real form controls get linked; groups of chip buttons etc. keep a plain caption.
  const child =
    isValidElement(children) && CONTROLS.has(children.type as unknown as Control)
      ? (children as ReactElement<Linkable>)
      : null;
  const controlId = child?.props.id ?? autoId;
  const messageId = `${controlId}-msg`;
  const message = error ?? hint;

  const control = child
    ? cloneElement(child, {
        id: controlId,
        "aria-describedby": message ? messageId : undefined,
        "aria-invalid": error ? true : undefined,
      })
    : children;

  return (
    <div className={`field ${className ?? ""}`}>
      {child ? <label htmlFor={controlId}>{label}</label> : <span className="field-label">{label}</span>}
      {control}
      {error ? (
        <span id={messageId} className="err" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span id={messageId} className="hint">
          {hint}
        </span>
      ) : null}
    </div>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean };
export function Input({ invalid, className, ...rest }: InputProps) {
  return <input className={`input ${invalid ? "has-err" : ""} ${className ?? ""}`} {...rest} />;
}

/** Password box with an eye button to show / hide what was typed. */
export function PasswordInput({ invalid, className, ...rest }: Omit<InputProps, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password-wrap">
      <input
        className={`input ${invalid ? "has-err" : ""} ${className ?? ""}`}
        type={visible ? "text" : "password"}
        {...rest}
      />
      <button
        type="button"
        className="password-toggle"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean; options: string[]; placeholder?: string };
export function Select({ invalid, options, placeholder, className, ...rest }: SelectProps) {
  return (
    <select className={`select ${invalid ? "has-err" : ""} ${className ?? ""}`} {...rest}>
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean };
export function Textarea({ invalid, className, ...rest }: TextareaProps) {
  return <textarea className={`textarea ${invalid ? "has-err" : ""} ${className ?? ""}`} {...rest} />;
}

CONTROLS.add(Input as Control).add(PasswordInput as Control).add(Select as Control).add(Textarea as Control);

/** Lets controls defined in other files (e.g. PhoneInput) get the label/hint linking too. */
export const registerControl = (control: unknown) => CONTROLS.add(control as Control);
