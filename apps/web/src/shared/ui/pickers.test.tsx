import { useState } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { setupI18n } from '@/test/i18n';
import { toIsoDay, todayIso } from '../lib/format';
import { DateField, PickerField } from './pickers';

beforeAll(async () => {
  await setupI18n('en');
});
afterEach(cleanup);

const REGIONS = [
  'Tashkent',
  'Samarkand',
  'Bukhara',
  'Andijan',
  'Fergana',
  'Namangan',
  'Navoiy',
  'Jizzakh',
  'Khorezm',
].map((n) => ({
  value: n.toLowerCase(),
  label: n,
}));

function Picker({ emptyLabel }: { emptyLabel?: string }) {
  const [v, setV] = useState<string | null>(null);
  return (
    <PickerField
      a11y={{ id: 'f' }}
      title="Region"
      placeholder="Select a region"
      value={v}
      options={REGIONS}
      onChange={setV}
      emptyLabel={emptyLabel}
    />
  );
}

function Dates() {
  const [v, setV] = useState<string | null>(null);
  return <DateField title="Date" value={v} onChange={setV} max={todayIso()} />;
}

describe('PickerField', () => {
  it('opens a sheet, searches and picks', () => {
    render(<Picker />);
    fireEvent.click(screen.getByRole('button', { name: /select a region/i }));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'sam' } });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    fireEvent.click(screen.getByRole('option', { name: 'Samarkand' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Samarkand' })).toBeTruthy();
  });

  it('offers the empty choice first', () => {
    render(<Picker emptyLabel="Any district" />);
    fireEvent.click(screen.getByRole('button', { name: 'Any district' }));
    expect(screen.getAllByRole('option')[0]!.textContent).toBe('Any district');
  });
});

describe('DateField', () => {
  it('picks a day from quick chips and blocks future days', () => {
    render(<Dates />);
    fireEvent.click(screen.getByRole('button', { name: /select a date/i }));
    expect(screen.getByRole('button', { name: 'Today' })).toBeTruthy();

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    // Tomorrow is either disabled in this month's grid or in a month we cannot navigate to.
    const nextBtn = screen.getByRole('button', { name: 'Next' }) as HTMLButtonElement;
    expect(nextBtn.disabled).toBe(true);
    const tomorrowCell = screen
      .queryAllByRole('button')
      .find(
        (b) =>
          b.getAttribute('aria-pressed') !== null &&
          b.textContent === String(tomorrow.getDate()) &&
          tomorrow.getMonth() === new Date().getMonth(),
      );
    if (tomorrowCell) expect((tomorrowCell as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Yesterday' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    const y = new Date(Date.now() - 86400000);
    expect(toIsoDay(y)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(screen.getByRole('button', { name: new RegExp(String(y.getDate())) })).toBeTruthy();
  });
});
