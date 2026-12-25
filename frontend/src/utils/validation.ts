export interface LoginErrors {
  email?: string
  password?: string
}

export function validateLogin(email: string, password: string): LoginErrors {
  const errors: LoginErrors = {}
  const trimmed = email.trim()
  if (!trimmed) errors.email = 'Email is required.'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed))
    errors.email = 'Enter a valid email address, like name@example.com.'

  if (!password) errors.password = 'Password is required.'
  else if (password.length < 8) errors.password = 'Password must be at least 8 characters.'
  else if (password.length > 72) errors.password = 'Password must be at most 72 characters.'
  return errors
}

export interface RegisterErrors extends LoginErrors {
  name?: string
}

export function validateRegister(name: string, email: string, password: string): RegisterErrors {
  const errors: RegisterErrors = validateLogin(email, password)
  const trimmed = name.trim()
  if (!trimmed) errors.name = 'Name is required.'
  else if (trimmed.length < 2 || trimmed.length > 80) errors.name = 'Name must be 2 to 80 characters.'
  return errors
}
