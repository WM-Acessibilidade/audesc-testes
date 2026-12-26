# Consultoria — integração em preparação

Esta branch reúne o painel compartilhado, controles por função, mensagens privadas e públicas e os fluxos de substituição e retomada. Depende da integração correspondente no backend audesc-events-api, branch feat/consultoria-testes-20261226, e da aplicação do schema de sessões exclusivamente no banco de testes.

Novas credenciais: R + 5 caracteres alfanuméricos para audiodescritor e C + 5 para consultor. O backend valida a credencial completa; senhas antigas de transmissor começando com C mantêm o acesso correto. Minúsculas são aceitas no novo padrão.

Quatro testes de DOM passaram em test-consultoria-dom.cjs (requer linkedom 0.18.12). O ensaio ensaio-consultoria-chromium.cjs requer Playwright e Chromium instalados e ainda não foi executado com sucesso: o ambiente tinha somente o lançador do Chromium e o download oficial do navegador foi bloqueado por HTTP 403. Testes de DOM não substituem validação em navegador, leitor de tela ou escuta real.

Esta branch não está publicada. Não apontar produção para ela. Antes da disponibilização: concluir revisão do ciclo de sessões, aplicar e verificar o schema de testes, publicar backend e frontend de testes, conferir a versão servida e testar três participantes com áudio fictício.
