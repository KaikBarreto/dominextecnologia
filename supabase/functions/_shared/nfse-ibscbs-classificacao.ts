/** A classificação completa determina o grupo. O antigo botão não é uma regra fiscal. */
export interface ClassificacaoNfseIbsCbs {
  codigoIndicadorOperacao?: string | null;
  cst?: string | null;
  classificacaoTributaria?: string | null;
}
export function nfseIbsCbsCompleto(v: ClassificacaoNfseIbsCbs): boolean {
  return /^\d{6}$/.test(v.codigoIndicadorOperacao ?? '') && /^\d{3}$/.test(v.cst ?? '') && /^\d{6}$/.test(v.classificacaoTributaria ?? '');
}
export function nfseIbsCbsPelaMetade(v: ClassificacaoNfseIbsCbs): boolean {
  return [v.codigoIndicadorOperacao, v.cst, v.classificacaoTributaria].some((s) => String(s ?? '').trim() !== '') && !nfseIbsCbsCompleto(v);
}
