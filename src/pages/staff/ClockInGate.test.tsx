import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ClockInGate from './ClockInGate';

const render = (props: Partial<Parameters<typeof ClockInGate>[0]> = {}) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <ClockInGate name="Ada Obi" roleLabel="Front desk" busy={false} onClockIn={vi.fn()} {...props} />
    </MemoryRouter>
  );

describe('ClockInGate', () => {
  it('welcomes the person by first name, shows the time and one clock in button', () => {
    const html = render();
    expect(html).toContain('Welcome, Ada');
    expect(html).toContain('The time is');
    expect(html).toContain('Clock in to start your shift');
    expect(html).not.toContain('Skip for now');
  });

  it('offers a skip link only when one is given', () => {
    expect(render({ onSkip: vi.fn() })).toContain('Skip for now');
  });

  it('shows why the person is back here, and disables the button while clocking in', () => {
    const html = render({ note: 'You were clocked out automatically.', busy: true });
    expect(html).toContain('You were clocked out automatically.');
    expect(html).toMatch(/disabled=""/);
  });
});
