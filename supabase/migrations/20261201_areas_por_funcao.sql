-- =====================================================================================================
-- Áreas de acesso por função (01/12/2026)
--
-- Regra única de quem entra em cada área (leitor facial e check-in por área):
--   1. Pessoa COM pulseira (pessoas.tipo_pulseira_id): só as áreas do tipo de pulseira
--      (pulseira_areas_permitidas). Nada mais.
--   2. Pessoa SEM pulseira: as áreas da função dela (esta tabela) + as de "todas as funções" ('*').
--   Não há liberação avulsa por pessoa: exceção vira uma função própria.
--
-- Esta migration:
--   - cria evento_areas_funcao (função normalizada em MAIÚSCULAS, igual a evento_documentos_funcao);
--   - cria salvar_areas_funcao(evento, regras): troca as regras do evento numa transação só;
--   - fila dos leitores: mudar a função de alguém, ou as regras de uma função, atualiza os leitores
--     de quem está sem pulseira.
--
-- Idempotente: pode rodar mais de uma vez. Recusa (sem alterar nada) se faltar algo de que depende.
-- =====================================================================================================

DO $$
BEGIN
    IF to_regclass('public.evento_areas') IS NULL THEN
        RAISE EXCEPTION 'Migration 20261201_areas_por_funcao recusada: tabela public.evento_areas não existe. Nada foi alterado.';
    END IF;
    IF to_regclass('public.fila_sync_leitores') IS NULL THEN
        RAISE EXCEPTION 'Migration 20261201_areas_por_funcao recusada: aplique antes 20261119_fila_sync_leitores.sql. Nada foi alterado.';
    END IF;
END $$;

-- ----------------------------------------------------------------------------- função normalizada
-- Mesma regra do backend (utils/funcao.js): sem espaços nas pontas, espaços simples, maiúsculas
CREATE OR REPLACE FUNCTION public.normalizar_funcao(p_funcao TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
    SELECT upper(regexp_replace(btrim(COALESCE(p_funcao, '')), '\s+', ' ', 'g'));
$$;

-- ----------------------------------------------------------------------------- tabela
CREATE TABLE IF NOT EXISTS public.evento_areas_funcao (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    evento_id  UUID        NOT NULL REFERENCES public.eventos(id) ON DELETE CASCADE,
    funcao     VARCHAR(100) NOT NULL,   -- normalizada; '*' = todas as funções
    area_id    UUID        NOT NULL REFERENCES public.evento_areas(id) ON DELETE CASCADE,
    criado_em  TIMESTAMPTZ NOT NULL DEFAULT now(),
    criado_por UUID,
    UNIQUE (evento_id, funcao, area_id),
    CONSTRAINT evento_areas_funcao_normalizada CHECK (funcao = '*' OR (funcao <> '' AND funcao = public.normalizar_funcao(funcao)))
);
CREATE INDEX IF NOT EXISTS idx_evento_areas_funcao_evento ON public.evento_areas_funcao (evento_id, funcao);
CREATE INDEX IF NOT EXISTS idx_evento_areas_funcao_area ON public.evento_areas_funcao (area_id);

-- Só a API (service role) lê e grava
ALTER TABLE public.evento_areas_funcao ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.evento_areas_funcao FROM anon, authenticated;

-- ----------------------------------------------------------------------------- salvar (transação única)
-- p_regras: [{"funcao": "SEGURANÇA", "area_ids": ["uuid", ...]}, ...]
-- Áreas de outro evento são ignoradas. Só remove/insere o que mudou (menos trabalho para a fila).
CREATE OR REPLACE FUNCTION public.salvar_areas_funcao(p_evento_id UUID, p_regras JSONB, p_usuario UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_total INTEGER;
BEGIN
    IF p_evento_id IS NULL THEN
        RAISE EXCEPTION 'evento obrigatório';
    END IF;

    IF jsonb_typeof(COALESCE(p_regras, '[]'::jsonb)) <> 'array' THEN
        RAISE EXCEPTION 'regras devem ser uma lista';
    END IF;

    WITH novas AS (
        SELECT DISTINCT
               CASE WHEN btrim(r->>'funcao') = '*' THEN '*' ELSE public.normalizar_funcao(r->>'funcao') END AS funcao,
               a.id AS area_id
          FROM jsonb_array_elements(COALESCE(p_regras, '[]'::jsonb)) r
          CROSS JOIN LATERAL jsonb_array_elements_text(COALESCE(r->'area_ids', '[]'::jsonb)) aid(valor)
          JOIN public.evento_areas a ON a.id::text = aid.valor AND a.evento_id = p_evento_id
         WHERE public.normalizar_funcao(r->>'funcao') <> '' OR btrim(r->>'funcao') = '*'
    ), removidas AS (
        DELETE FROM public.evento_areas_funcao e
         WHERE e.evento_id = p_evento_id
           AND NOT EXISTS (SELECT 1 FROM novas n WHERE n.funcao = e.funcao AND n.area_id = e.area_id)
        RETURNING 1
    )
    INSERT INTO public.evento_areas_funcao (evento_id, funcao, area_id, criado_por)
    SELECT p_evento_id, n.funcao, n.area_id, p_usuario FROM novas n
    ON CONFLICT (evento_id, funcao, area_id) DO NOTHING;

    SELECT count(*) INTO v_total FROM public.evento_areas_funcao WHERE evento_id = p_evento_id;
    RETURN v_total;
END;
$$;

-- ----------------------------------------------------------------------------- fila: pessoa
-- Igual à 20261119_fila_sync_leitores, mais: mudança de função
CREATE OR REPLACE FUNCTION public.fila_sync_leitores_pessoa()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_motivo TEXT;
BEGIN
    IF TG_OP = 'INSERT' THEN
        v_motivo := 'cadastro';
    ELSIF NEW.status_acesso IS DISTINCT FROM OLD.status_acesso
       OR NEW.bloqueado IS DISTINCT FROM OLD.bloqueado
       OR NEW.ativo IS DISTINCT FROM OLD.ativo THEN
        v_motivo := 'status';
    ELSIF NEW.tipo_pulseira_id IS DISTINCT FROM OLD.tipo_pulseira_id THEN
        v_motivo := 'pulseira';
    ELSIF NEW.areas_autorizadas IS DISTINCT FROM OLD.areas_autorizadas THEN
        v_motivo := 'areas';
    ELSIF public.normalizar_funcao(NEW.funcao) IS DISTINCT FROM public.normalizar_funcao(OLD.funcao) THEN
        v_motivo := 'funcao';
    ELSIF NEW.foto_url IS DISTINCT FROM OLD.foto_url THEN
        v_motivo := 'foto';
    ELSIF NEW.evento_id IS DISTINCT FROM OLD.evento_id THEN
        v_motivo := 'evento';
    ELSE
        RETURN NEW; -- mudança que não afeta os leitores (telefone, observação...)
    END IF;

    INSERT INTO public.fila_sync_leitores (pessoa_id, evento_id, evento_anterior, motivo)
    VALUES (NEW.id, NEW.evento_id,
            CASE WHEN TG_OP = 'UPDATE' AND NEW.evento_id IS DISTINCT FROM OLD.evento_id THEN OLD.evento_id END,
            v_motivo)
    ON CONFLICT (pessoa_id) WHERE processado_em IS NULL
    DO UPDATE SET evento_anterior = COALESCE(public.fila_sync_leitores.evento_anterior, EXCLUDED.evento_anterior),
                  evento_id = EXCLUDED.evento_id;
    RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------- fila: regras de função
-- Só quem está SEM pulseira usa a função; '*' alcança todos os sem pulseira do evento
CREATE OR REPLACE FUNCTION public.fila_sync_leitores_area_funcao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_evento UUID := COALESCE(NEW.evento_id, OLD.evento_id);
    v_funcao TEXT := COALESCE(NEW.funcao, OLD.funcao);
BEGIN
    INSERT INTO public.fila_sync_leitores (pessoa_id, evento_id, motivo)
    SELECT p.id, p.evento_id, 'areas_da_funcao'
      FROM public.pessoas p
     WHERE p.evento_id = v_evento
       AND p.tipo_pulseira_id IS NULL
       AND (v_funcao = '*' OR public.normalizar_funcao(p.funcao) = v_funcao)
    ON CONFLICT (pessoa_id) WHERE processado_em IS NULL DO NOTHING;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_fila_sync_leitores_area_funcao ON public.evento_areas_funcao;
CREATE TRIGGER trg_fila_sync_leitores_area_funcao
    AFTER INSERT OR UPDATE OR DELETE ON public.evento_areas_funcao
    FOR EACH ROW EXECUTE FUNCTION public.fila_sync_leitores_area_funcao();

-- Funções só para o backend e os gatilhos
REVOKE ALL ON FUNCTION public.salvar_areas_funcao(UUID, JSONB, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.salvar_areas_funcao(UUID, JSONB, UUID) TO service_role;
REVOKE ALL ON FUNCTION public.fila_sync_leitores_pessoa() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fila_sync_leitores_area_funcao() FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';
