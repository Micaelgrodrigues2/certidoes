import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/certidoes/route";
import { diasRestantes } from "@/lib/certidao";
import { cnpjValido, formatarCnpj } from "@/lib/cnpj";
import { interpretar } from "@/lib/infosimples";

const CNPJ = "00000000000191";

describe("cnpj", () => {
  it("valida numérico e alfanumérico", () => {
    expect(cnpjValido("00.000.000/0001-91")).toBe(true);
    expect(cnpjValido("12.ABC.345/01DE-35")).toBe(true);
    expect(cnpjValido("00.000.000/0001-92")).toBe(false);
    expect(cnpjValido("00000000000000")).toBe(false);
    expect(formatarCnpj(CNPJ)).toBe("00.000.000/0001-91");
  });
});

it("conta os dias pela data de Brasília", () => {
  expect(diasRestantes("2026-12-24", new Date("2026-12-25T01:00:00Z"))).toBe(0);
  expect(diasRestantes("2026-12-23", new Date("2026-12-24T12:00:00Z"))).toBe(-1);
});

describe("integração e API", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const chamar = (corpo: object) =>
    POST(new Request("http://x/api/certidoes", { method: "POST", body: JSON.stringify(corpo) }));

  it("traduz recusa do órgão em erro", () => {
    expect(() => interpretar("receita", { code: 612 })).toThrow(/pendências|situação/);
  });

  it("aceita somente links HTTPS para a certidão", () => {
    const base = { code: 200, data: [{ crf: "2026", validade_fim_data: "08/01/2027", situacao: "REGULAR" }] };
    expect(interpretar("fgts", { ...base, data: [{ ...base.data[0], site_receipt: "javascript:alert(1)" }] }).url).toBeNull();
    expect(interpretar("fgts", { ...base, data: [{ ...base.data[0], site_receipt: "https://exemplo.com/certidao" }] }).url).toBe("https://exemplo.com/certidao");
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

  it("devolve dados e link da certidão", async () => {
    vi.stubEnv("INFOSIMPLES_TOKEN", "t");
    vi.stubEnv("CODIGO_ACESSO", "certo");
    const f = vi.fn().mockResolvedValueOnce(Response.json({
      code: 200,
      data: [{ crf: "2026", validade_fim_data: "08/01/2027", situacao: "REGULAR", site_receipt: "https://exemplo.com/r" }],
    }));
    vi.stubGlobal("fetch", f);
    const r = await chamar({ cnpj: "00.000.000/0001-91", fonte: "fgts", codigoAcesso: "certo" });
    expect(await r.json()).toMatchObject({
      certidao: { codigo: "2026", validade: "2027-01-08" },
      url: "https://exemplo.com/r",
    });
    expect(f.mock.calls[0][0]).toBe("https://api.infosimples.com/api/v2/consultas/caixa/regularidade");
    expect(f.mock.calls[0][1].body.get("cnpj")).toBe(CNPJ);
  });
});
