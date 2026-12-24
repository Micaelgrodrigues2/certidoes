import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/certidoes/route";
import { diasRestantes } from "@/lib/certidao";
import { cnpjValido, formatarCnpj } from "@/lib/cnpj";
import { interpretar } from "@/lib/infosimples";
import { lerTexto } from "@/lib/lerCertidao";

const CNPJ = "00000000000191";
// Textos fictícios que seguem o modelo das certidões.
const RECEITA = `CERTIDÃO NEGATIVA DE DÉBITOS RELATIVOS AOS TRIBUTOS FEDERAIS E À DÍVIDA ATIVA DA UNIÃO
Nome: EMPRESA TESTE  CNPJ: 00.000.000/0001-91  Emitida às 10:11:12 do dia 01/12/2026 <hora e data de Brasília>.
Válida até 30/05/2027.  Código de controle da certidão: AB12.CD34.EF56.7890`;
const FGTS = `Certificado de Regularidade do FGTS - CRF  Inscrição: 00.000.000/0001-91  Razão Social: EMPRESA TESTE
encontra-se em situação regular perante o Fundo  Validade:10/12/2026 a 08/01/2027
Certificação Número: 2026121001234567890123`;

describe("cnpj", () => {
  it("valida numérico e alfanumérico", () => {
    expect(cnpjValido("00.000.000/0001-91")).toBe(true);
    expect(cnpjValido("12.ABC.345/01DE-35")).toBe(true);
    expect(cnpjValido("00.000.000/0001-92")).toBe(false);
    expect(cnpjValido("00000000000000")).toBe(false);
    expect(formatarCnpj(CNPJ)).toBe("00.000.000/0001-91");
  });
});

describe("leitura do PDF", () => {
  it("lê as duas certidões", () => {
    expect(lerTexto(RECEITA, "receita", CNPJ)).toMatchObject({
      ok: true, aviso: null, certidao: { codigo: "AB12.CD34.EF56.7890", validade: "2027-05-30", situacao: "Negativa" },
    });
    expect(lerTexto(FGTS, "fgts", CNPJ)).toMatchObject({
      ok: true, certidao: { codigo: "2026121001234567890123", validade: "2027-01-08", situacao: "Regular" },
    });
  });
  it("recusa arquivo trocado e outro CNPJ, mas aceita filial na federal", () => {
    expect(lerTexto(FGTS, "receita", CNPJ).ok).toBe(false);
    expect(lerTexto(FGTS, "fgts", "11222333000181").ok).toBe(false);
    expect(lerTexto(RECEITA, "receita", "00000000000272").ok).toBe(true);
    expect(lerTexto(FGTS, "fgts", "00000000000272").ok).toBe(false);
  });
});

it("conta os dias pela data de Brasília", () => {
  expect(diasRestantes("2026-12-24", new Date("2026-12-25T01:00:00Z"))).toBe(0);
  expect(diasRestantes("2026-12-23", new Date("2026-12-24T12:00:00Z"))).toBe(-1);
});

describe("API", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  const chamar = (corpo: object) =>
    POST(new Request("http://x/api/certidoes", { method: "POST", body: JSON.stringify(corpo) }));

  it("traduz recusa do órgão em erro", () => {
    expect(() => interpretar("receita", { code: 612 })).toThrow(/pendências/);
  });
  it("não consulta sem configuração nem com código errado", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    expect((await chamar({})).status).toBe(503);
    vi.stubEnv("INFOSIMPLES_TOKEN", "t");
    expect((await chamar({})).status).toBe(503);
    vi.stubEnv("CODIGO_ACESSO", "certo");
    expect((await chamar({ cnpj: CNPJ, fonte: "fgts", codigoAcesso: "errado" })).status).toBe(401);
    expect((await chamar({ cnpj: "1", fonte: "fgts", codigoAcesso: "certo" })).status).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });
  it("devolve dados e arquivo", async () => {
    vi.stubEnv("INFOSIMPLES_TOKEN", "t");
    vi.stubEnv("CODIGO_ACESSO", "certo");
    const f = vi.fn()
      .mockResolvedValueOnce(Response.json({
        code: 200,
        data: [{ crf: "2026", validade_fim_data: "08/01/2027", situacao: "REGULAR", site_receipt: "https://exemplo.com/r" }],
      }))
      .mockResolvedValueOnce(new Response("<html></html>"));
    vi.stubGlobal("fetch", f);
    const r = await chamar({ cnpj: "00.000.000/0001-91", fonte: "fgts", codigoAcesso: "certo" });
    expect(await r.json()).toMatchObject({
      certidao: { codigo: "2026", validade: "2027-01-08" }, arquivo: { nome: "crf-fgts-00000000000191.html" },
    });
    expect(f.mock.calls[0][0]).toBe("https://api.infosimples.com/api/v2/consultas/caixa/regularidade");
    expect(f.mock.calls[0][1].body.get("cnpj")).toBe(CNPJ);
  });
});
