import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { formatUzPhone, PhoneInput } from './form';

function Harness({ initial = null }: { initial?: string | null }) {
  const [v, setV] = useState<string | null>(initial);
  return (
    <>
      <PhoneInput aria-label="phone" value={v} onValueChange={setV} />
      <output data-testid="value">{v ?? ''}</output>
    </>
  );
}

const type = (text: string) => fireEvent.change(screen.getByLabelText('phone'), { target: { value: text } });

describe('PhoneInput', () => {
  it('keeps +998 fixed and groups the 9 typed digits', () => {
    render(<Harness />);
    type('901234567');
    expect(screen.getByLabelText('phone')).toHaveProperty('value', '90 123 45 67');
    expect(screen.getByTestId('value').textContent).toBe('+998901234567');
  });

  it('accepts a pasted full number and drops extra digits', () => {
    render(<Harness />);
    type('+998 (90) 123-45-67');
    expect(screen.getByTestId('value').textContent).toBe('+998901234567');
    type('9012345678999');
    expect(screen.getByTestId('value').textContent).toBe('+998901234567');
  });

  it('clears to null', () => {
    render(<Harness initial="+998901234567" />);
    type('');
    expect(screen.getByTestId('value').textContent).toBe('');
  });

  it('formats a stored number for display', () => {
    expect(formatUzPhone('+998901234567')).toBe('+998 90 123 45 67');
  });
});
