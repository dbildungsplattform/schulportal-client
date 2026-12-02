import type { UserLockParams } from '@/api-client/generated';
import { formatDateDigitsToGermanDate } from './date';

export enum PersonLockOccasion {
  MANUELL_GESPERRT = 'MANUELL_GESPERRT',
  KOPERS_GESPERRT = 'KOPERS_GESPERRT',
}

function isPersonLockOccasion(value: string | null): value is PersonLockOccasion {
  return (Object.values(PersonLockOccasion) as Array<string | null>).includes(value);
}

function parseDate(value: string | null): Date | undefined {
  return value ? new Date(value) : undefined;
}

export class UserLock {
  public constructor(
    public personId: string | null,
    public lockedBy: string | null,
    public createdAt: Date | undefined,
    public lockedUntil: Date | undefined,
    public lockOccasion: PersonLockOccasion,
  ) {}

  /**
   * Returns null if the lock occasion is unknown to the client.
   */
  public static fromResponse(response: UserLockParams): UserLock | null {
    if (!isPersonLockOccasion(response.lock_occasion)) {
      return null;
    }
    return new UserLock(
      response.personId,
      response.locked_by,
      parseDate(response.created_at),
      parseDate(response.locked_until),
      response.lock_occasion,
    );
  }
}

function adjustForGermanSummerTime(date: Date): Date {
  const adjustedDate: Date = new Date(date);
  if (adjustedDate.getTimezoneOffset() >= -120) {
    adjustedDate.setDate(adjustedDate.getDate() - 1);
  }
  return adjustedDate;
}

export function formatLockedUntil(lockedUntil: Date): string {
  const adjustedLockedUntil: Date = adjustForGermanSummerTime(lockedUntil);
  return formatDateDigitsToGermanDate(adjustedLockedUntil);
}
