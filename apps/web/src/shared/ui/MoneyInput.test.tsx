import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { groupDigits, MoneyInput } from './form';

function Harness({ max }: { max?: number }) {
  const [v, setV] = useState<number | null>(null);
  return (
    <>
      <MoneyInput aria-label="amount" value={v} onValueChange={setV} max={max} />
      <output>{String(v)}</output>
    </>
  );
}

describe('MoneyInput', () => {
  it('groups digits', () => {
    expect(groupDigits('5')).toBe('5');
    expect(groupDigits('1000')).toBe('1 000');
    expect(groupDigits('1250000')).toBe('1 250 000');
  });

  it('formats while typing and keeps a plain number', () => {
    render(<Harness />);
    const input = screen.getByLabelText('amount') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '1250000' } });
    expect(input.value).toBe('1 250 000');
    expect(screen.getByRole('status').textContent).toBe('1250000');
  });

  it('drops minus, letters and separators', () => {
    render(<Harness />);
    const input = screen.getByLabelText('amount') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '-50.0a0' } });
    expect(input.value).toBe('5 000');
    fireEvent.change(input, { target: { value: '-' } });
    expect(input.value).toBe('');
    expect(screen.getByRole('status').textContent).toBe('null');
  });

  it('blocks the minus key', () => {
    render(<Harness />);
    const input = screen.getByLabelText('amount');
    expect(fireEvent.keyDown(input, { key: '-' })).toBe(false);
    expect(fireEvent.keyDown(input, { key: '5' })).toBe(true);
  });

  it('clamps to max', () => {
    render(<Harness max={1000} />);
    const input = screen.getByLabelText('amount') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '99999' } });
    expect(input.value).toBe('1 000');
  });
});
