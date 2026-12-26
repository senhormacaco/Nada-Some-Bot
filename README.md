# Nada Some · Telegram

[Usar o bot](https://t.me/NadaSomeBot) · [Relatar uma falha](https://github.com/senhormacaco/Nada-Some-Bot/issues)

Veja mensagens apagadas e acompanhe edições nas conversas autorizadas. O bot só pode mostrar conteúdo que recebeu e guardou antes da alteração. Disponível em português, inglês, espanhol e russo.

**English** · View deleted messages and track edits in authorized chats. Only messages saved while the bot had access can be shown.

**Español** · Consulta mensajes eliminados y ediciones en chats autorizados.

**Русский** · Просматривайте удалённые сообщения и историю изменений в подключённых чатах.

## Executar sua própria instância

1. Instale o Node.js 24 ou superior. O projeto usa apenas módulos nativos.
2. Crie seu bot pelo @BotFather. Na raiz do projeto, crie a pasta `segredos` e salve o token em `segredos/token.txt`.
3. Execute `node src/vigia.js`. No Windows, `Ligar.cmd` também configura a inicialização automática.
4. Para registrar o proprietário, use o código de `segredos/codigo-do-dono.txt` no link `https://t.me/SEU_BOT?start=dono_CODIGO`. Abra o link só na sua conta e toque em Iniciar.

## Testes e privacidade

Execute `node --test testes/*.test.js` com o Telegram simulado. Use o bot apenas com autorização e informe os participantes sobre o armazenamento. Proteja as pastas de dados, registros e segredos. Ao abrir uma issue, descreva os passos e o resultado esperado sem publicar mensagens reais, tokens ou dados pessoais.
