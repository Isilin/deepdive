/** Signed-in player, from the session cookie (GET /api/auth/me). */
export interface AuthUser {
  /** Id of the Dreadcast character (5 digits). */
  readonly dreadcastId: string;
  /** Name of the character. */
  readonly name: string;
  readonly role: 'admin' | 'user';
}

export type AuthState =
  | { readonly status: 'loading' }
  /** `expired`: they were signed in until a call answered 401. */
  | { readonly status: 'guest'; readonly expired: boolean }
  /** The API does not answer: nobody knows who is signed in. */
  | { readonly status: 'unreachable' }
  | { readonly status: 'signedIn'; readonly user: AuthUser };
