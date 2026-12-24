export type Fonte = "receita" | "fgts";

export interface Arquivo {
  nome: string;
  tipo: string;
  /** Conteúdo em base64. */
  dados: string;
}

export interface Certidao {
  fonte: Fonte;
  /** Código de controle (Receita) ou número do CRF (Caixa). */
  codigo: string | null;
  /** Data final de validade, AAAA-MM-DD. */
  validade: string | null;
  situacao: string | null;
  razaoSocial: string | null;
}

export const FONTES: Record<
  Fonte,
  { titulo: string; orgao: string; rotuloCodigo: string; url: string }
> = {
  receita: {
    titulo: "Certidão federal",
    orgao: "Receita Federal e PGFN",
    rotuloCodigo: "Código de controle",
    url: "https://servicos.receitafederal.gov.br/servico/certidoes/#/home/cnpj",
  },
  fgts: {
    titulo: "Regularidade do FGTS (CRF)",
    orgao: "Caixa Econômica Federal",
    rotuloCodigo: "Número do certificado",
    url: "https://consulta-crf.caixa.gov.br/consulta-crf",
  },
};

export function ehFonte(valor: unknown): valor is Fonte {
  return valor === "receita" || valor === "fgts";
}

/** Converte DD/MM/AAAA ou AAAA-MM-DD em AAAA-MM-DD. */
export function lerData(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  const br = valor.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (br) return `${br[3]}-${br[2]}-${br[1]}`;
  return valor.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? null;
}

export function formatarData(iso: string): string {
  const [ano, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${ano}`;
}

/** Dias até o vencimento, contados na data de Brasília. Negativo quando já venceu. */
export function diasRestantes(validade: string, agora = new Date()): number {
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
  return Math.round((Date.parse(validade) - Date.parse(hoje)) / 86_400_000);
}
