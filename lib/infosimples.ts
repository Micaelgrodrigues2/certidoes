import { lerData, type Certidao, type Fonte } from "./certidao";

const BASE = "https://api.infosimples.com/api/v2/consultas/";
const SERVICO: Record<Fonte, string> = {
  receita: "receita-federal/pgfn",
  fgts: "caixa/regularidade",
};

export class ErroConsulta extends Error {}

export interface Resultado {
  certidao: Certidao;
  url: string | null;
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
      return "A conta da API recusou a consulta. Verifique o token e os créditos na Infosimples.";
    case 611:
    case 612:
      return detalhe || "O órgão não emitiu a certidão para este CNPJ. Confira a situação no site oficial.";
    case 605:
    case 609:
    case 610:
    case 613:
    case 614:
    case 615:
    case 618:
      return "O site do órgão está instável agora. Tente novamente em alguns minutos.";
    default:
      return detalhe || r.code_message || "A consulta falhou.";
  }
}

const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

function urlSegura(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  try {
    const url = new URL(valor);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function interpretar(fonte: Fonte, r: Resposta): { certidao: Certidao; mensagem: string | null; url: string | null } {
  const d = r.data?.[0];
  if (r.code !== 200 || !d) throw new ErroConsulta(mensagemDeErro(r));
  const url = urlSegura(d.site_receipt) ?? urlSegura(r.site_receipts?.[0]);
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

export async function consultar(fonte: Fonte, cnpj: string, token: string): Promise<Resultado> {
  let resposta: Resposta;
  try {
    const r = await fetch(BASE + SERVICO[fonte], {
      method: "POST",
      body: new URLSearchParams({ token, cnpj, preferencia_emissao: "2via", timeout: "120" }),
      signal: AbortSignal.timeout(130_000),
    });
    if (!r.ok) throw new Error("HTTP " + r.status);
    resposta = (await r.json()) as Resposta;
  } catch {
    throw new ErroConsulta("A consulta demorou demais ou o serviço não respondeu. Tente novamente.");
  }
  const { certidao, mensagem, url } = interpretar(fonte, resposta);
  return { certidao, mensagem, url };
}
