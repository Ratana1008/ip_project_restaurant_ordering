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

export interface MenuItemFormValues {
  name: string
  description: string
  price: string // what the admin typed
  categoryId: number | null
}

export interface MenuItemErrors {
  name?: string
  description?: string
  price?: string
  categoryId?: string
}

// The same rules as the API (docs/api-contract.md), so the admin sees the message before the request
export function validateMenuItem(values: MenuItemFormValues): MenuItemErrors {
  const errors: MenuItemErrors = {}
  const name = values.name.trim()
  if (!name) errors.name = 'Name is required.'
  else if (name.length < 2 || name.length > 100) errors.name = 'Name must be 2 to 100 characters.'

  if (values.description.trim().length > 500) {
    errors.description = 'Description must be at most 500 characters.'
  }

  const price = values.price.trim()
  if (!price) errors.price = 'Price is required.'
  else if (!/^\d+(\.\d{1,2})?$/.test(price)) {
    errors.price = 'Price must be a number with at most 2 decimals, like 4.50.'
  } else if (Number(price) < 0.01 || Number(price) > 1000) {
    errors.price = 'Price must be between 0.01 and 1000.'
  }

  if (values.categoryId === null) errors.categoryId = 'Choose a category.'
  return errors
}
