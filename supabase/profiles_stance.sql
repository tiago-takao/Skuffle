-- Verificação / migração opcional para public.profiles.stance
-- ATENÇÃO: Não altera nem apaga dados existentes.

-- 1. Verifique se a coluna existe e quais valores já existem em profiles.stance
select stance, count(*) as total
from public.profiles
group by stance
order by stance nulls first;

-- 2. Caso a coluna stance ainda não exista em public.profiles, crie-a como text anulável:
alter table public.profiles
  add column if not exists stance text;

-- 3. Opcional: SOMENTE se a consulta do passo 1 mostrar apenas NULL, 'regular' ou 'goofy',
--    você pode ativar a constraint abaixo para garantir a validação também no banco.
--    (Se houver algum valor antigo diferente, revise antes de criar a constraint.)
-- alter table public.profiles
--   add constraint profiles_stance_check
--   check (stance is null or stance in ('regular', 'goofy'));
