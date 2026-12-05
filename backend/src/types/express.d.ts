export type AuthUser = {
  id: string
  name: string
  email: string
  role: 'ADMIN' | 'EMPLOYEE'
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser
    }
  }
}

export {}
