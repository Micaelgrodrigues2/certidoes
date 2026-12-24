import { lerData, type Arquivo, type Certidao, type Fonte } from "./certidao";

const BASE = "https://api.infosimples.com/api/v2/consultas/";
const SERVICO: Record<Fonte, string> = {
  receita: "receita-federal/pgfn",
  fgts: "caixa/regularidade",
};
const LIMITE_ARQUIVO = 3_000_000; // a resposta de uma função na Vercel tem limite de tamanho

export class ErroConsulta extends Error {}

export interface Resultado {
  certidao: Certidao;
  arquivo: Arquivo | null;
  mensagem: string | null;
}

interface Resposta {
  code: number;
  code_message?: string;
  errors?: string[];
  data?: Record<string, unknown>[];
  site_receipts?: string[];
}

function mensagemDeErro(r: Resposta): string {
  const detalhe = r.errors?.filter(Boolean).join(" ");
  switch (r.code) {
    case 601:
    case 603:
      return "A conta da API recusou a consulta. Verifique o token e o saldo na Infosimples.";
    case 611:
    case 612:
      return detalhe || "O órgão não emitiu a certidão para este CNPJ. Pode haver pendências; confira no site oficial.";
    case 605:
    case 609:
    case 610:
    case 613:
    case 614:
    case 615:
    case 618:
      return "O site do órgão está instável agora. Tente de novo em alguns minutos.";
    default:
      return detalhe || r.code_message || "A consulta falhou.";
  }
}

const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

export function interpretar(fonte: Fonte, r: Resposta): { certidao: Certidao; mensagem: string | null; url: string | null } {
  const d = r.data?.[0];
  if (r.code !== 200 || !d) throw new ErroConsulta(mensagemDeErro(r));
  const url = texto(d.site_receipt) ?? texto(r.site_receipts?.[0]);
  const razaoSocial = texto(d.razao_social) ?? texto(d.nome);
  if (fonte === "receita") {
    return {
      certidao: {
        fonte,
        codigo: texto(d.certidao_codigo),
        validade: lerData(d.validade_prorrogada) ?? lerData(d.validade_data) ?? lerData(d.validade),
        situacao: texto(d.tipo) ?? texto(d.situacao),
        razaoSocial,
      },
      mensagem: texto(d.mensagem),
      url,
    };
  }
  return {
    certidao: { fonte, codigo: texto(d.crf), validade: lerData(d.validade_fim_data), situacao: texto(d.situacao), razaoSocial },
    mensagem: null,
    url,
  };
}

async function baixar(url: string, fonte: Fonte, cnpj: string): Promise<Arquivo | null> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    if (!r.ok) return null;
    const bytes = Buffer.from(await r.arrayBuffer());
    if (!bytes.length || bytes.length > LIMITE_ARQUIVO) return null;
    const pdf = bytes.subarray(0, 5).toString("latin1") === "%PDF-";
    return {
      nome: `${fonte === "receita" ? "certidao-federal" : "crf-fgts"}-${cnpj}.${pdf ? "pdf" : "html"}`,
      tipo: pdf ? "application/pdf" : "text/html;charset=utf-8",
      dados: bytes.toString("base64"),
    };
  } catch {
    return null;
  }
}

export async function consultar(fonte: Fonte, cnpj: string, token: string): Promise<Resultado> {
  let resposta: Resposta;
  try {
    const r = await fetch(BASE + SERVICO[fonte], {
      method: "POST",
      // 2via aproveita a certidão ainda válida; é o que a documentação recomenda para as duas fontes.
      body: new URLSearchParams({ token, cnpj, preferencia_emissao: "2via", timeout: "120" }),
      signal: AbortSignal.timeout(130_000),
    });
    resposta = (await r.json()) as Resposta;
  } catch {
    throw new ErroConsulta("A consulta demorou demais ou não respondeu. Tente de novo.");
  }
  const { certidao, mensagem, url } = interpretar(fonte, resposta);
  return { certidao, mensagem, arquivo: url ? await baixar(url, fonte, cnpj) : null };
}
