import { createHash, timingSafeEqual } from "node:crypto";
import { ehFonte } from "@/lib/certidao";
import { cnpjValido, limparCnpj } from "@/lib/cnpj";
import { consultar, ErroConsulta } from "@/lib/infosimples";

export const maxDuration = 180;

const resumo = (v: string) => createHash("sha256").update(v).digest();
const erro = (mensagem: string, status: number) => Response.json({ erro: mensagem }, { status });

export async function POST(request: Request) {
  const token = process.env.INFOSIMPLES_TOKEN;
  const codigo = process.env.CODIGO_ACESSO;
  if (!token || !codigo) return erro("A busca automática não está configurada.", 503);

  const corpo = await request.json().catch(() => null);
  const { cnpj, fonte, codigoAcesso } = (corpo ?? {}) as Record<string, unknown>;
  if (typeof codigoAcesso !== "string" || !timingSafeEqual(resumo(codigoAcesso), resumo(codigo))) {
    return erro("Código de acesso incorreto.", 401);
  }
  if (typeof cnpj !== "string" || !cnpjValido(cnpj)) return erro("CNPJ inválido.", 400);
  if (!ehFonte(fonte)) return erro("Certidão desconhecida.", 400);

  try {
    return Response.json(await consultar(fonte, limparCnpj(cnpj), token), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof ErroConsulta) return erro(e.message, 502);
    throw e;
  }
}
