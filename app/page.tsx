import Busca from "./Busca";

export const dynamic = "force-dynamic";

export default function Pagina() {
  return <Busca configurado={Boolean(process.env.INFOSIMPLES_TOKEN && process.env.CODIGO_ACESSO)} />;
}
