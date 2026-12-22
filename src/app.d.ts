// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
type AuthUser = {
  id: string;
  email: string;
  name: string;
  username?: string;
  user_type?: string | string[];
  roles?: string[];
  isAdmin?: boolean;
  hasInvalidRole?: boolean;
};

declare global {
  namespace App {
    interface Locals {
      user?: AuthUser | null;
      requestId?: string;
    }
    interface PageData {
      user?: AuthUser | null;
    }
    interface Error {
      message: string;
      code?: string;
      requestId?: string;
    }
    // interface PageState {}
    // interface Platform {}
  }
}

export {};
