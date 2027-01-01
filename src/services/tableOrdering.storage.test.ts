// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  forgetTableGuest,
  readStoredTableSession,
  releaseTab,
  savedGuestsFor,
  storeTableSession,
  switchTableGuest,
  tabHasChosenGuest,
} from './tableOrdering.service';

const tobi = { token: 'tok-tobi', unitId: 'u1', nickname: 'Tobi' };
const ada = { token: 'tok-ada', unitId: 'u1', nickname: 'Ada' };

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('table guest storage', () => {
  it('keeps several guests for one table instead of overwriting', () => {
    storeTableSession(tobi);
    storeTableSession(ada);
    expect(savedGuestsFor('u1').map((g) => g.nickname)).toEqual(['Tobi', 'Ada']);
    expect(readStoredTableSession()?.nickname).toBe('Ada');
  });

  it('lets a tab stay on its own guest when another tab switches', () => {
    storeTableSession(tobi);
    storeTableSession(ada); // the last guest used on the device is now Ada
    switchTableGuest('tok-tobi');
    expect(readStoredTableSession()?.nickname).toBe('Tobi');
    // A second tab has its own sessionStorage, so it would read the device's last guest.
    sessionStorage.clear();
    expect(tabHasChosenGuest()).toBe(false);
    expect(readStoredTableSession()?.nickname).toBe('Tobi');
  });

  it('releasing a tab keeps every session saved', () => {
    storeTableSession(tobi);
    expect(tabHasChosenGuest()).toBe(true);
    releaseTab();
    expect(tabHasChosenGuest()).toBe(false);
    expect(savedGuestsFor('u1')).toHaveLength(1);
  });

  it('forgets only the guest asked for', () => {
    storeTableSession(tobi);
    storeTableSession(ada);
    forgetTableGuest('tok-ada');
    expect(savedGuestsFor('u1').map((g) => g.nickname)).toEqual(['Tobi']);
  });

  it('only lists guests saved for that table', () => {
    storeTableSession(tobi);
    storeTableSession({ token: 'tok-x', unitId: 'u2', nickname: 'Eve' });
    expect(savedGuestsFor('u2').map((g) => g.nickname)).toEqual(['Eve']);
  });

  it('moves a session saved under the old single key', () => {
    localStorage.setItem('rhace_table_session', JSON.stringify({ token: 'old', unitId: 'u1' }));
    expect(readStoredTableSession()?.token).toBe('old');
    expect(localStorage.getItem('rhace_table_session')).toBeNull();
  });
});
