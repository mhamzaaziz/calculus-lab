import { useEffect, useRef, useState } from 'react';
import katex from 'katex';
import { Keyboard } from 'lucide-react';
import 'katex/dist/katex.min.css';
import { previewTex } from './math';

export function MathText({ latex, block = false }) {
  const markup = katex.renderToString(latex || '', {
    displayMode: block,
    throwOnError: false,
    trust: false,
    maxExpand: 100,
  });
  return (
    <span className={block ? 'math-display' : undefined} dangerouslySetInnerHTML={{ __html: markup }} />
  );
}

let keyboardModule;
export function MathEntry({ value, onChange, id = 'expression', preview = true, label = 'Expression' }) {
  const field = useRef(null);
  const latest = useRef(null);
  const lastSent = useRef('');
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [keyboardError, setKeyboardError] = useState('');
  const [latex, setLatex] = useState('');
  latest.current = { value, onChange };
  useEffect(() => {
    if (!open) return;
    let active = true;
    keyboardModule ||= import('mathlive')
      .then(({ MathfieldElement }) => {
        MathfieldElement.fontsDirectory = '/mathlive/fonts';
        MathfieldElement.soundsDirectory = null;
      })
      .catch((error) => {
        keyboardModule = undefined;
        throw error;
      });
    keyboardModule
      .then(() => {
        if (active) setReady(true);
      })
      .catch(() => {
        if (active)
          setKeyboardError('The math keyboard could not load. You can still type an expression.');
      });
    return () => {
      active = false;
    };
  }, [open]);
  useEffect(() => {
    const element = field.current;
    if (!open || !ready || !element) return;
    element.setValue(previewTex(latest.current.value), { silenceNotifications: true });
    lastSent.current = latest.current.value;
    element.focus();
    window.mathVirtualKeyboard?.show();
    const input = () => {
      setLatex(element.value);
      lastSent.current = element.getValue('ascii-math').replace(/\babs\(/gi, 'Abs(');
      latest.current.onChange(lastSent.current);
    };
    element.addEventListener('input', input);
    return () => {
      element.removeEventListener('input', input);
      window.mathVirtualKeyboard?.hide();
    };
  }, [open, ready]);
  useEffect(() => {
    if (open && ready && value !== lastSent.current) {
      field.current?.setValue(previewTex(value), { silenceNotifications: true });
      lastSent.current = value;
      setLatex('');
    }
  }, [open, ready, value]);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="expression-input">
        {open && ready ? (
          <math-field id={id} ref={field} aria-label={label} math-virtual-keyboard-policy="manual" />
        ) : (
          <input
            id={id}
            value={value}
            onChange={(event) => {
              setLatex('');
              onChange(event.target.value);
            }}
            autoComplete="off"
            spellCheck={false}
            maxLength={240}
          />
        )}
        <button
          type="button"
          className="icon-button keyboard-button"
          title="Math keyboard"
          aria-label="Math keyboard"
          aria-pressed={open}
          onClick={() => {
            setKeyboardError('');
            setOpen(!open);
          }}
        >
          <Keyboard size={19} />
        </button>
      </div>
      {keyboardError && (
        <p role="alert" className="error">
          {keyboardError}
        </p>
      )}
      {preview && (
        <div className="math-preview">
          <span>PREVIEW</span>
          <MathText latex={(open && ready && latex) || previewTex(value) || '\\square'} />
        </div>
      )}
    </div>
  );
}
