import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MathEntry } from './MathEntry';
import { compile } from './math';
import Formulas from './Formulas';
import { Solution } from './Solver';

afterEach(cleanup);

test('math field has an accessible label and accepts text', () => {
  const onChange = vi.fn();
  render(<MathEntry value="x^2" onChange={onChange} />);
  fireEvent.change(screen.getByRole('textbox', { name: 'Expression' }), { target: { value: '2x' } });
  expect(onChange).toHaveBeenCalledWith('2x');
  expect(screen.getByRole('button', { name: 'Math keyboard' })).toBeTruthy();
});

test('plot parser respects mathematical precedence', () => {
  expect(compile('-x^2 + 2x')(3)).toBe(-3);
  expect(compile('sin(pi/2) + 2^2^3')(0)).toBe(257);
  expect(() => compile('window.alert(1)')).toThrow();
});

test('formula sheet groups rules by topic', () => {
  render(<Formulas />);
  expect(screen.getByRole('heading', { name: 'Formula Sheet' })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Integrals' })).toBeTruthy();
  expect(screen.getByText('Integration by parts')).toBeTruthy();
});

test('solution presents numbered steps and opens the print dialog', () => {
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  try {
    render(
      <Solution result={{ latex: '2x', steps: [{ rule: 'Apply the power rule', latex: '2x' }] }} />,
    );
    expect(screen.getByRole('listitem').textContent).toContain('Apply the power rule');
    fireEvent.click(screen.getByRole('button', { name: 'Export solution as PDF' }));
    expect(print).toHaveBeenCalledOnce();
  } finally {
    print.mockRestore();
  }
});
