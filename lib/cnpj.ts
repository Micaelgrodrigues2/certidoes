/** Aceita o CNPJ numérico e o alfanumérico (letras nas 12 primeiras posições). */
export function limparCnpj(valor: string): string {
  return valor.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 14);
}

export function formatarCnpj(valor: string): string {
  const c = limparCnpj(valor);
  let saida = c.slice(0, 2);
  if (c.length > 2) saida += "." + c.slice(2, 5);
  if (c.length > 5) saida += "." + c.slice(5, 8);
  if (c.length > 8) saida += "/" + c.slice(8, 12);
  if (c.length > 12) saida += "-" + c.slice(12);
  return saida;
}

function digito(base: string): number {
  let peso = 2;
  let soma = 0;
  for (let i = base.length - 1; i >= 0; i--) {
    soma += (base.charCodeAt(i) - 48) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

export function cnpjValido(valor: string): boolean {
  const c = limparCnpj(valor);
  if (!/^[0-9A-Z]{12}\d{2}$/.test(c) || /^(.)\1{13}$/.test(c)) return false;
  const d1 = digito(c.slice(0, 12));
  const d2 = digito(c.slice(0, 12) + d1);
  return c.endsWith(`${d1}${d2}`);
}
