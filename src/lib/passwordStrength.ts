// Régua de senha forte do cadastro. Módulo leve (sem React) para ser usado
// também pela página leve do /cadastro.
export function isPasswordStrong(password: string): boolean {
  if (password.length < 8) return false;
  const categories = [/\d/, /[a-z]/, /[A-Z]/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
  return categories >= 3;
}
