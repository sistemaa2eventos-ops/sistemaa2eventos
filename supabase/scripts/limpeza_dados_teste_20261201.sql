-- =====================================================================================================
-- Limpeza de dados de teste visíveis no painel (Fase 1, 01/12/2026)
--
-- NÃO é migration. Rode à mão no SQL Editor do Supabase, por partes:
--   1. Rode só a PARTE A (conferência). Leia o resultado.
--   2. Rode a PARTE B inteira. Ela termina em ROLLBACK: nada é gravado, só mostra o que mudaria.
--   3. Se estiver tudo certo, troque o ROLLBACK do fim por COMMIT e rode a PARTE B de novo.
--
-- Princípios:
--   - Desativar em vez de apagar (auditoria, acessos e históricos apontam para essas linhas).
--   - Nada que tenha dependente é mexido (as condições conferem isso).
--   - Empresa desativada (ativo = false) SUSPENDE os funcionários dela nos leitores (gatilho da fila):
--     por isso só entram empresas de CNPJ zerado SEM nenhuma pessoa.
--   - "Robô de Teste" é o admin_master que os robôs de teste usam (backend/api-nodejs/scripts/robos/
--     preparar-producao.js). Desativá-lo quebra os robôs: está comentado; descomente só se decidir.
-- =====================================================================================================


-- ============================================== PARTE A: conferência (só leitura) ====================

-- A1. Função "PERTUBAR AS PESSOAS": pessoas que a usam e regras configuradas para ela
SELECT 'pessoas com a função' AS o_que, p.evento_id, count(*) AS quantidade
  FROM public.pessoas p
 WHERE public.normalizar_funcao(p.funcao) = 'PERTUBAR AS PESSOAS'
 GROUP BY p.evento_id
UNION ALL
SELECT 'regras de áreas da função', e.evento_id, count(*)
  FROM public.evento_areas_funcao e WHERE e.funcao = 'PERTUBAR AS PESSOAS' GROUP BY e.evento_id
UNION ALL
SELECT 'regras de documentos da função', d.evento_id, count(*)
  FROM public.evento_documentos_funcao d
 WHERE upper(btrim(d.funcao)) = 'PERTUBAR AS PESSOAS' GROUP BY d.evento_id;

-- A2. Operadores de teste: situação atual
SELECT id, nome_completo, email, nivel_acesso, status, evento_id, created_at
  FROM public.perfis
 WHERE nome_completo IN ('Robô de Teste', 'Usuário Teste')
 ORDER BY nome_completo;

-- A3. Empresas com CNPJ zerado e quantas pessoas cada uma tem
SELECT e.id, e.nome, e.cnpj, e.evento_id, e.ativo,
       (SELECT count(*) FROM public.pessoas p WHERE p.empresa_id = e.id) AS pessoas
  FROM public.empresas e
 WHERE regexp_replace(COALESCE(e.cnpj, ''), '\D', '', 'g') ~ '^0+$'
 ORDER BY e.nome;

-- A4. Agentes "PC IA Facial do Evento": último contato e aparelhos ligados a cada um
SELECT a.id, a.nome, a.evento_id, a.ativo, a.created_at, a.last_connected_at,
       (SELECT count(*) FROM public.dispositivos_acesso d WHERE d.agent_id = a.id) AS aparelhos_ligados
  FROM public.agent_tokens a
 WHERE a.nome ILIKE 'PC IA Facial do Evento%'
 ORDER BY a.last_connected_at DESC NULLS LAST;


-- ============================================== PARTE B: alterações (termina em ROLLBACK) ============
BEGIN;

-- B1. Função de teste: remove as regras dela SÓ se nenhuma pessoa usa a função naquele evento
DELETE FROM public.evento_areas_funcao e
 WHERE e.funcao = 'PERTUBAR AS PESSOAS'
   AND NOT EXISTS (SELECT 1 FROM public.pessoas p
                    WHERE p.evento_id = e.evento_id AND public.normalizar_funcao(p.funcao) = 'PERTUBAR AS PESSOAS')
RETURNING 'regra de área removida' AS o_que, e.evento_id, e.area_id;

DELETE FROM public.evento_documentos_funcao d
 WHERE upper(btrim(d.funcao)) = 'PERTUBAR AS PESSOAS'
   AND NOT EXISTS (SELECT 1 FROM public.pessoas p
                    WHERE p.evento_id = d.evento_id AND public.normalizar_funcao(p.funcao) = 'PERTUBAR AS PESSOAS')
RETURNING 'regra de documento removida' AS o_que, d.evento_id, d.tipo_documento_id;
-- Se a A1 mostrou pessoas com essa função, elas ficam como estão: troque a função delas no painel antes.

-- B2. "Usuário Teste": desativa (não entra mais no painel; histórico mantido)
UPDATE public.perfis
   SET status = 'inativo'
 WHERE nome_completo = 'Usuário Teste'
   AND nivel_acesso <> 'admin_master'
RETURNING 'operador desativado' AS o_que, id, nome_completo, email;

-- B2b. "Robô de Teste": SÓ se você não for mais usar os robôs de teste em produção.
-- UPDATE public.perfis SET status = 'inativo'
--  WHERE nome_completo = 'Robô de Teste'
-- RETURNING 'robô desativado' AS o_que, id, email;

-- B3. Empresas de CNPJ zerado SEM nenhuma pessoa: desativa
UPDATE public.empresas e
   SET ativo = false
 WHERE regexp_replace(COALESCE(e.cnpj, ''), '\D', '', 'g') ~ '^0+$'
   AND e.ativo IS DISTINCT FROM false
   AND NOT EXISTS (SELECT 1 FROM public.pessoas p WHERE p.empresa_id = e.id)
RETURNING 'empresa desativada' AS o_que, e.id, e.nome, e.evento_id;
-- Empresas de CNPJ zerado COM pessoas ficam como estão: corrija o CNPJ no painel.

-- B4. Agentes duplicados: desativa os que estão sem conexão há mais de 7 dias (ou nunca conectaram),
--     não têm aparelho ligado e não são o mais recente de cada evento
WITH ranqueados AS (
    SELECT a.id,
           row_number() OVER (PARTITION BY a.evento_id ORDER BY a.last_connected_at DESC NULLS LAST, a.created_at DESC) AS ordem
      FROM public.agent_tokens a
     WHERE a.nome ILIKE 'PC IA Facial do Evento%'
)
UPDATE public.agent_tokens a
   SET ativo = false
  FROM ranqueados r
 WHERE r.id = a.id
   AND r.ordem > 1
   AND a.ativo IS DISTINCT FROM false
   AND (a.last_connected_at IS NULL OR a.last_connected_at < now() - interval '7 days')
   AND NOT EXISTS (SELECT 1 FROM public.dispositivos_acesso d WHERE d.agent_id = a.id)
RETURNING 'agente desativado' AS o_que, a.id, a.nome, a.evento_id, a.last_connected_at;

ROLLBACK;  -- troque por COMMIT depois de conferir
