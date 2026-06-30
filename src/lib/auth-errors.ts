const authErrorMap: Record<string, string> = {
  invalid_credentials: "Email ou senha incorretos.",
  email_address_invalid: "O endereço de email é inválido.",
  user_already_exists: "Este email já está cadastrado.",
  weak_password: "A senha precisa ter pelo menos 6 caracteres.",
  signup_disabled: "O cadastro está temporariamente desabilitado.",
  over_request_rate_limit: "Muitas tentativas. Tente novamente em alguns instantes.",
  default: "Ocorreu um erro inesperado. Tente novamente.",
}

export function getAuthErrorMessage(error: { code?: string; message?: string }): string {
  if (error.code && authErrorMap[error.code]) {
    return authErrorMap[error.code]
  }
  return authErrorMap.default
}
