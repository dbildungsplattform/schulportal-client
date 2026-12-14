import type { PersonLockOccasion, UserLockParams } from '@/api-client/generated';
import { formatDateDigitsToGermanDate } from './date';

function parseDate(value: string | null): Date | undefined {
  return value ? new Date(value) : undefined;
}

export class UserLock {
  public constructor(
    public personId: string,
    public lockedBy: string,
    public createdAt: Date | undefined,
    public lockedUntil: Date | undefined,
    public lockOccasion: PersonLockOccasion,
  ) {}

  public static fromResponse(response: UserLockParams): UserLock {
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
