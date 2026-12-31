export function withTimeout<T>(promise: PromiseLike<T>, ms = 15000): Promise<T> {
  return Promise.race([
    Promise.resolve(promise),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("timeout")), ms)
    ),
  ]);
}

export function authErrorMessage(error: { message?: string; code?: string; status?: number } | null | undefined): string {
  const code = String(error?.code || "");
  const msg = String(error?.message || "").toLowerCase();
  if (code === "email_not_confirmed" || msg.includes("email not confirmed"))
    return "Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada (e o spam) e clique no link de confirmação.";
  if (code === "invalid_credentials" || msg.includes("invalid login credentials"))
    return "E-mail ou senha inválidos. Confira os dados ou recupere a senha em \"Esqueci minha senha\".";
  if (code === "over_request_rate_limit" || error?.status === 429 || msg.includes("rate limit") || msg.includes("too many"))
    return "Muitas tentativas seguidas. Aguarde alguns minutos e tente novamente.";
  if (code === "weak_password" || msg.includes("password should be"))
    return "Senha fraca demais. Use pelo menos 6 caracteres.";
  if (code === "validation_failed" || msg.includes("invalid email"))
    return "E-mail inválido. Confira o endereço digitado.";
  if (msg.includes("failed to fetch") || msg.includes("network"))
    return "Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.";
  return error?.message ? `Não foi possível concluir: ${error.message}` : "Não foi possível concluir. Tente novamente.";
}
