import type { UserLockParams } from '@/api-client/generated';
import { DoFactory } from 'test/DoFactory';
import { formatLockedUntil, PersonLockOccasion, UserLock } from './lock';

describe('UserLock', () => {
  describe('fromResponse', () => {
    test.each([PersonLockOccasion.MANUELL_GESPERRT, PersonLockOccasion.KOPERS_GESPERRT])(
      'should create a UserLock with lock_occasion %s',
      (lockOccasion: PersonLockOccasion) => {
        const params: UserLockParams = DoFactory.getUserLockParams({ lock_occasion: lockOccasion });

        const lock: UserLock | null = UserLock.fromResponse(params);

        expect(lock).toEqual(
          new UserLock(
            params.personId,
            params.locked_by,
            new Date(params.created_at!),
            new Date(params.locked_until!),
            lockOccasion,
          ),
        );
      },
    );

    test.each([['UNKNOWN'], [null]])('should return null if lock_occasion is %s', (lockOccasion: string | null) => {
      const params: UserLockParams = DoFactory.getUserLockParams({ lock_occasion: lockOccasion });

      expect(UserLock.fromResponse(params)).toBeNull();
    });

    it('should leave dates undefined if they are null', () => {
      const params: UserLockParams = DoFactory.getUserLockParams({ created_at: null, locked_until: null });

      expect(UserLock.fromResponse(params)).toEqual(
        new UserLock(params.personId, params.locked_by, undefined, undefined, PersonLockOccasion.MANUELL_GESPERRT),
      );
    });
  });
});

describe('formatLockedUntil', () => {
  it('should format the date in German format, shifted back by one day', () => {
    const lockedUntil: Date = new Date(2024, 5, 15, 12);

    expect(formatLockedUntil(lockedUntil)).toBe('14.06.2024');
    expect(lockedUntil).toEqual(new Date(2024, 5, 15, 12));
  });
});
