import { autenticar, responder } from "../../lib/sincronizar.mjs";

export async function onRequestGet({ request, env }) {
  // A lista sai das entrevistas da equipe: território existe quando alguém entrevistou nele.
  if (!env.DB) return responder({ erro: "Banco não está configurado." }, 503);
  if (!(await autenticar(env.DB, request.headers.get("authorization")))) return responder({ erro: "Credencial inválida." }, 401);
  const { results } = await env.DB.prepare(`
    SELECT trim(json_extract(dados, '$.respostas.municipio')) AS nome, max(recebida_em) AS recente
    FROM entrevistas
    WHERE apagada_em IS NULL AND json_type(dados, '$.respostas.municipio') = 'text'
    GROUP BY nome HAVING nome <> '' ORDER BY recente DESC LIMIT 500
  `).all();
  return responder({ territorios: results.map((r) => r.nome) });
}
