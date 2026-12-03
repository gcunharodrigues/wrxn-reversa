# Convenções de interação e persistência

Use este checklist em qualquer nível de documentação quando houver UI.
Registre o comportamento do projeto, não uma recomendação genérica.

| ID | Convenção | Comportamento observado | Cobertura | Exceções | Evidência | Confiança | Aplicável a trabalho novo |
|---|---|---|---|---|---|---|---|
| IC-01 | Gatilho de persistência | | | | | | |
| IC-02 | Granularidade e operação de persistência | | | | | | |
| IC-03 | Alterações não salvas e proteção ao sair | | | | | | |
| IC-04 | Momento da validação | | | | | | |
| IC-05 | Feedback de erro | | | | | | |
| IC-06 | Feedback de sucesso | | | | | | |
| IC-07 | Atualização otimista e reversão | | | | | | |
| IC-08 | Confirmações | | | | | | |
| IC-09 | Navegação | | | | | | |
| IC-10 | Listas: paginação, ordenação e filtros | | | | | | |
| IC-11 | Teclado e foco | | | | | | |
| IC-12 | Indicadores de carregamento | | | | | | |
| IC-13 | Concorrência | | | | | | |
| IC-14 | Desfazer | | | | | | |
| IC-15 | Formatação e máscaras | | | | | | |
| IC-16 | Localização | | | | | | |
| IC-17 | Acessibilidade | | | | | | |

Não deixe células sem resposta.
Use `Desconhecido` quando a evidência não basta e `Não se aplica` apenas com justificativa.
Em cobertura, informe a amostra, por exemplo `3 de 5 formulários`, ou `não medida`.
Em exceções, identifique a tela ou fluxo e cite sua fonte; não transforme a maioria em regra para uma tela contrária.
Em evidência, cite `arquivo:linha`, gravação com trecho ou relato do usuário, distinguindo essas fontes.
Use 🟢 para uma convenção transversal se houver implementação compartilhada com consumidores observados, ou três ocorrências citadas com exceções revisadas.
Use 🟡 para inferência e 🔴 para lacuna.
Uma imagem estática não confirma quando a tela salva ou valida.
Em trabalho novo, indique onde o padrão se aplica e reutilize o ID na spec; exija aprovação para um desvio.
