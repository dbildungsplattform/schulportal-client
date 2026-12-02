import type { EmailAddressStatus, PersonResponse, UserLockParams } from '@/api-client/generated';
import { UserLock } from '@/utils/lock';

export class Person {
  public constructor(
    public id: string,
    public name: { vorname: string; familienname: string },
    public username: string,
    public revision: string,
    public personalnummer: string | null,
    public isLocked: boolean | null,
    public userLock: UserLock[],
    public lastModified: string,
    public email: {
      address: string;
      status: EmailAddressStatus;
    } | null,
  ) {}

  public static fromResponse(response: PersonResponse): Person {
    return new Person(
      response.id,
      response.name,
      response.username ?? '',
      response.revision,
      response.personalnummer,
      response.isLocked,
      (response.userLock ?? [])
        .map((params: UserLockParams) => UserLock.fromResponse(params))
        .filter((lock: UserLock | null): lock is UserLock => lock !== null),
      response.lastModified,
      response.email,
    );
  }
}
