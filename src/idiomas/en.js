export default {
  // ---------------------------------------------------------------- botões
  b_ligar: '🔌 Connect to my account',
  b_ligar_de_novo: '🔌 Reconnect',
  b_voltar_a_guardar: '▶️ Start saving again',
  b_copiar: '📋 Copy @{robo}',
  b_abrir_perfil: '⚙️ Open Edit Profile',
  b_ja_liguei: '✅ I’ve connected the bot',
  b_historico: '📚 History',
  b_conversas: '💬 Chats',
  b_grupos: '👥 Groups',
  b_ajustes: '⚙️ Settings',
  b_numeros: '📊 Stats',
  b_dados: '📦 My data',
  b_apoiar: '⭐ Donate',
  b_ajuda: '❓ Help',
  b_idioma: '🌐 Language',
  b_privacidade: '🔒 Privacy',
  b_termos: '📄 Terms',
  b_suporte: '✍️ Contact support',
  b_inicio: '🏠 Home',
  b_voltar: '‹ Back',
  b_cancelar: 'Cancel',
  b_anterior: '‹',
  b_proxima: '›',
  b_esta_conversa: '⚙️ This chat',
  b_versoes: '🕘 View versions',
  b_midias: '📎 Get {n#the media file|the # media files}',
  b_abrir: '💬 Open the bot',
  b_compartilhar: '📤 Share with friends',
  compartilhar_texto: 'See deleted and edited messages on Telegram for free, with no ads and no Premium needed.',

  // ---------------------------------------------------------------- início e ligação
  inicio_novo: `👁 <b>{marca}</b>

I let you know when someone <b>deletes</b> or <b>edits</b> a message and show you what it said before.

🗑 Deleted messages, one by one or the whole chat
✏️ Edited messages, with the before and after
📎 Photos, videos, audio, files and stickers
📚 History with filters and file export

<b>Free, with no ads and no locked features.</b>
To get started, connect me to your account. It takes a minute.`,
  inicio_ligado: `👁 <b>{marca}</b> · connected ✅

{guardando}

🗑 {a#<b>#</b> deleted message recovered|<b>#</b> deleted messages recovered}
✏️ {e#<b>#</b> edit recorded|<b>#</b> edits recorded}`,
  inicio_desligado: `👁 <b>{marca}</b>

🔌 I’m not connected to your private chats. Tap <b>Connect</b> to get alerts for them.

🗑 {a#<b>#</b> deleted message recovered|<b>#</b> deleted messages recovered}
✏️ {e#<b>#</b> edit recorded|<b>#</b> edits recorded}`,
  inicio_selo: '{selo} <b>{nome}</b>. Thanks for keeping the bot running!',
  inicio_pausado: `⏸ <b>{marca}</b> · paused

Your data was deleted and I’m not saving new messages. Want me to start again?`,
  guardando_tudo: 'I’m saving new messages from the chats you gave me access to.',
  guardando_escolhidas: 'I’m only saving the chats marked with 📌.',
  guardando_sem_conteudo:
    'No-content mode: I let you know when something is deleted or edited, without saving what it said.',
  ligar: `🔌 <b>How to connect me to your account</b>

1. Tap <b>📋 Copy</b> to copy my username
2. Tap <b>⚙️ Open Edit Profile</b> (or go to Settings → Edit Profile)
3. Open <b>Chat Automation</b>
4. Paste my username into <b>Bot Username or Link</b> and tap <b>Add</b>
5. Leave <b>All Private Chats Except…</b> selected and confirm

The extra permissions can stay off: I only read and never write for you. You don’t need Premium.

<i>Telegram allows one bot at a time here. If you already use another one, remove it first. Can’t find the menu? Update Telegram.</i>`,
  ligar_ainda_nao:
    'I don’t see the connection yet. Check that you tapped Add and confirmed on the Chat Automation screen.',
  ligar_ja_esta: 'I’m already connected to your account ✅',
  ligado_agora: `✅ <b>All set, {nome}!</b>

I’m now saving new messages from your private chats. If someone deletes or edits one, I’ll let you know here.

<b>Good to know</b>
• I don’t see secret chats or messages sent before now.
• I don’t copy view-once photos or videos.
• I keep everything encrypted for {dias## day|# days}, then delete it. You can change how long in /settings.

By using the bot, you accept the /terms and the /privacy policy.`,
  ligado_agora_sem_conteudo: `✅ <b>All set, {nome}!</b>

I’ll let you know here when someone deletes or edits a message. As you chose, I don’t save what it said.`,
  desligado_agora: `🔌 <b>I’ve been disconnected from your account</b>

I no longer get new messages. What I’ve already saved will be deleted when the time you chose is up, and in 30 days at the latest.

If you prefer, I can delete everything now.`,

  // ---------------------------------------------------------------- avisos
  ap_uma: '🗑 <b>{nome}</b> · message deleted',
  ap_minha: '🗑 Your message to <b>{nome}</b> was deleted',
  ap_varias: '🗑 <b>{nome}</b> · {n#1 message deleted|# messages deleted}',
  ap_grupo: '🗑 <b>{autor}</b> in <b>{nome}</b> · message deleted',
  ap_tempos: '🕒 Sent {a}, deleted {b}',
  ap_tempos_grupo: '🕒 Sent {a}, deleted before {b}',
  ap_tempos_varias: '🕒 From {a} to {b}',
  ap_editada_antes: '✏️ It had been edited {n#once|# times}',
  ap_encaminhada: '↪️ Forwarded from {nome}',
  ap_sem_conteudo: '{tipo} · content not saved, as you chose',
  ap_no_arquivo: '📄 The full text is in this file.',
  ap_eu: 'You',
  ed_uma: '✏️ <b>{nome}</b> · message edited',
  ed_minha: '✏️ Your message to <b>{nome}</b> was edited',
  ed_grupo: '✏️ <b>{autor}</b> in <b>{nome}</b> · message edited',
  ed_tempos: '🕒 Sent {a}, edited {b}',
  ed_antes: '<b>Before</b>',
  ed_agora: '<b>Now</b>',
  ed_vazio: 'no text',
  ed_arquivo_trocado: '📎 The file changed too. The previous one is right below.',
  ed_arquivo_anterior: '📎 File from before the edit',
  ed_versao: '<b>Version {n}</b> · {quando}',
  link_escondido: '🔗 {texto} → {url}',
  arquivo_falhou: '⚠️ Telegram wouldn’t let me resend this: {tipo}.',
  voz_bloqueada:
    '🔒 Your Telegram doesn’t accept voice messages from bots. To get them, open Settings → Privacy and Security → Voice Messages and add @{robo} to Always Allow.',
  nome_arquivo_apagadas: 'deleted-messages.txt',

  tipo_texto: '💬 Text',
  tipo_foto: '📷 Photo',
  tipo_foto_viva: '📷 Live photo',
  tipo_video: '🎬 Video',
  tipo_gif: '🎞 GIF',
  tipo_audio: '🎵 Audio file',
  tipo_arquivo: '📄 File',
  tipo_voz: '🎤 Voice message',
  tipo_redondo: '⏺ Video message',
  tipo_figurinha: '🏷 Sticker',
  tipo_contato: '👤 Contact',
  tipo_local: '📍 Location',
  tipo_lugar: '📍 Place',
  tipo_enquete: '📊 Poll',
  tipo_lista: '☑️ Checklist',
  tipo_dado: '🎲 Dice',
  tipo_jogo: '🎮 Game',
  tipo_historia: '📖 Story',
  tipo_paga: '⭐ Paid media',
  tipo_widget: '🧩 Widget',
  tipo_fatura: '🧾 Invoice',
  tipo_sorteio: '🎁 Giveaway',
  tipo_outro: '❔ Another type of message',

  // ---------------------------------------------------------------- histórico
  hist_titulo: '📚 <b>History</b> · {n#1 message|# messages}',
  hist_de: '💬 {nome}',
  hist_pagina: 'Page {p} of {t}. Tap a number to see the full message.',
  hist_vazio: 'Nothing here yet. When someone deletes or edits a message, it’ll show up in this list.',
  hist_vazio_filtro: 'Nothing found with these filters.',
  hist_minha: 'You → {nome}',
  hist_tudo: 'All',
  hist_apagadas: '🗑 Deleted',
  hist_editadas: '✏️ Edited',
  hist_tipo: 'Type: {tipo}',
  hist_tipo_todos: 'all',
  hist_tipo_textos: 'text',
  hist_tipo_visuais: 'photos and videos',
  hist_tipo_audios: 'audio',
  hist_tipo_arquivos: 'files',
  hist_tipo_outros: 'other',
  hist_periodo: 'Period: {periodo}',
  hist_periodo_tudo: 'all time',
  hist_periodo_dias: '{n#1 day|# days}',
  hist_todas_conversas: '💬 All chats',
  hist_sumiu: 'This message is no longer saved.',

  // ---------------------------------------------------------------- conversas
  conversas: `💬 <b>Your chats</b> · {n}

Tap one to mute it, export it or delete what I’ve saved.
📌 always saved · 🔕 no alerts · 🚫 not saved · ♾ no expiry`,
  conversas_vazio: 'I haven’t seen any chats yet. They’ll show up here when the first message is sent or received.',
  conversa: `💬 <b>{nome}</b>

🗂 {g#1 message saved|# messages saved}
🗑 {a#1 deleted|# deleted} · ✏️ {e#1 edited|# edited}`,
  conversa_sem_prazo: '♾ Messages from this chat don’t expire. They stay until you delete them.',
  conversa_ignorada: '🚫 I don’t save new messages from this chat.',
  cv_avisos: '{v} Get alerts',
  cv_guardar: '{v} Save this chat',
  cv_sem_prazo: '{v} Keep with no expiry ♾',
  cv_historico: '📚 Deleted and edited',
  cv_exportar: '📄 Export as spreadsheet',
  cv_apagar: '🧹 Delete what’s been saved',
  cv_apagar_certeza: `🧹 <b>Delete everything from {nome}?</b>

{n#The message I saved|The # messages I saved} will be removed from here, along with the history. This can’t be undone. The alerts I’ve already sent stay in our chat.`,
  cv_apagar_sim: '🧹 Yes, delete',
  cv_apagada: 'Done, it’s all deleted.',
  cv_sumiu: 'This chat is no longer on the list.',
  cv_nova: 'I haven’t seen any new messages in this chat yet. It’ll join the list when the first one is sent or received.',
  exportar_vazio: 'There’s nothing saved to export.',
  exportar_a_caminho: 'Preparing the spreadsheet. It’ll be here in a moment.',
  exportar_legenda: '📄 <b>{nome}</b> · {n#1 row|# rows}. Times in {fuso}.',
  exportar_parcial: 'The file got too big, so it only has {n#the first row|the first # rows}.',
  exportar_colunas: 'Date;Chat;Sender;Type;Version;Text;Edited at;Deleted at',
  exportar_todas: 'All chats',
  exportar_fuso: 'UTC',

  // ---------------------------------------------------------------- grupos
  grupos: `👥 <b>Groups</b>

Add me to a group and I’ll let you know here, in our private chat, about messages deleted and edited there.

• I tell the group that I’m there. No secrets.
• Edits arrive right away. Deleted messages can take a few minutes, because Telegram doesn’t tell bots about them.
• Only use this in your own groups or with the admin’s OK.`,
  grupos_lista: 'Your groups:',
  b_adicionar_grupo: '➕ Add to a group',
  grupo_ola: `👁 <b>{marca}</b> is in this group at the request of {nome}.

New messages here are saved for a limited time, and the person who added me gets an alert when one is deleted or edited. To stop this, just remove me.`,
  grupo_teste: '🔎 Quick test: this message will disappear on its own.',
  grupo_pronto: '✅ <b>{nome}</b>: I’m saving new messages from this group. You’ll get the alerts here.',
  grupo_so_edicoes:
    '⚠️ <b>{nome}</b>: Telegram doesn’t let me detect deleted messages in this group. I’ll only alert you about edited ones.',
  grupo_sem_leitura:
    '⚠️ <b>{nome}</b>: I can’t read this group’s messages yet. Make me an admin (with no special permissions) or remove me and add me again.',
  grupo_sem_aviso:
    '⚠️ <b>{nome}</b>: I couldn’t write in the group, so I left. I need to be able to tell the group that I’m there.',
  grupo_ocupado: 'Someone is already getting the alerts for {nome}.',
  grupo_saiu: '👋 I left the group <b>{nome}</b>. What I saved from it will be deleted when its time is up.',
  cv_sair_grupo: '👋 Remove the bot from this group',

  // ---------------------------------------------------------------- números
  numeros: `📊 <b>Your stats</b>

🗑 {a#<b>#</b> deleted message recovered|<b>#</b> deleted messages recovered}
✏️ {e#<b>#</b> edit recorded|<b>#</b> edits recorded}
🗂 {g#<b>#</b> message currently saved|<b>#</b> messages currently saved}
📅 With me since {data}`,
  numeros_quem: '<b>Chats with the most deleted or edited messages</b>',
  numeros_oque: '<b>What was deleted the most</b>',

  // ---------------------------------------------------------------- ajustes
  ajustes: '⚙️ <b>Settings</b>\n\nTap to turn on or off.',
  aj_apagadas: '{v} Alerts for deleted messages',
  aj_editadas: '{v} Alerts for edited messages',
  aj_minhas: '{v} Include my messages',
  aj_som: '{v} Alerts with sound',
  aj_escolhidas: '{v} Only save 📌 chats',
  aj_lembrar: '{v} Occasional reminders to donate',
  aj_prazo: '⏳ Keep messages: {prazo}',
  prazo_dias: '{n#1 day|# days}',
  prazo_sem_conteudo: 'no content',
  prazo: `⏳ <b>How long should I keep messages?</b>

When the time is up, messages disappear from here. The alerts I’ve already sent stay in our chat.

<b>No content</b>: I let you know when something is deleted or edited, but I don’t save what it said.`,
  prazo_certeza: `⏳ <b>Change to {prazo}?</b>

{n#1 message I’ve already saved|# messages I’ve already saved} will be deleted now. This can’t be undone.`,
  prazo_sim: 'Yes, change it',
  prazo_mudou: 'Done: {prazo}.',
  escolhidas_ligado: 'From now on, I’ll only save the chats you mark with 📌 in /chats.',
  minhas_ligado: 'From now on, I’ll also save what you write.',
  idioma: '🌐 <b>Language</b>',

  // ---------------------------------------------------------------- dados da pessoa
  dados: `📦 <b>Your data</b>

Download a copy of everything I’ve saved, or delete it all right away.`,
  dados_baixar: '📄 Download my copy',
  dados_apagar: '🧹 Delete everything and stop',
  dados_legenda: '📦 Your data: profile, settings, chats and receipts.',
  dados_certeza: `🧹 <b>Delete everything and stop?</b>

I’ll delete the messages I’ve saved, the history, the chat list and your settings, and I’ll stop saving new messages. This can’t be undone.

Only the Stars receipts are kept, if there are any.`,
  dados_apagar_sim: '🧹 Yes, delete everything',
  dados_apagados: `✅ <b>I’ve deleted everything</b>

I no longer keep anything of yours. To remove me from your account for good: Settings → Edit Profile → Chat Automation.`,

  // ---------------------------------------------------------------- ajuda, privacidade e termos
  ajuda: `❓ <b>Help</b>

<b>I didn’t get an alert. Why?</b>
• The message is from before you connected me.
• The chat is muted or isn’t being saved.
• It was from a secret chat or was view-once: I don’t see or copy those.
• It was yours, and “Include my messages” is off in /settings.

<b>Does Telegram say who deleted it?</b>
No. In a private chat, either of you can delete a message. I only show what’s gone.

<b>Do you reply for me?</b>
Never. I only read.

<b>Commands</b>
/history what was deleted or edited
/chats mute, export, delete
/groups use in groups
/settings alerts, storage time and language
/stats your totals
/mydata download or delete everything
/donate support the bot with Stars
/support talk to us
/privacy and /terms`,
  privacidade: `🔒 <b>Privacy</b>

<b>What I keep</b>
• Your Telegram user ID, name, username and language.
• New messages from the chats and groups you connected: text, date, sender and file ID. Photos, videos and audio aren’t downloaded; they stay on Telegram.
• The names of your chats, even the ones I’m not saving, so you can choose which to save.
• Your settings, support requests and Stars receipts.

<b>What it’s for</b>
Only to show you what was deleted or edited, and to assist you. I don’t sell it, I don’t show ads and I don’t use it to train artificial intelligence.

<b>For how long</b>
• Messages: as long as you choose in /settings (it starts at 30 days).
• If you disconnect or block me: everything is gone within 30 days.
• Support requests: up to 6 months. Stars receipts: up to 5 years, for refunds and taxes.

<b>How I protect it</b>
The content is encrypted, and the key is kept separate from the data. In the admin panel, the person who runs the bot only sees totals, contributions and what you write to support. As with any service, whoever operates the server would have the technical means to access the data; our commitment is not to read your chats. If there’s a data leak, you’ll be notified here.

<b>Your rights</b>
In /mydata you can download or delete everything right away. Questions: /support.

<b>Other people</b>
I don’t notify the people who chat with you. Respect their privacy: don’t publish or pass on messages without permission.

<i>Version dated {data}</i>`,
  termos: `📄 <b>Terms of use</b>

1. {marca} is free. No feature depends on payment.
2. Use it only on your own account and within the law. Using it to stalk, threaten, expose or blackmail anyone is prohibited.
3. I don’t promise to recover everything: messages from before you connected me, secret chats, view-once media and anything that arrives while the service is down may be missing.
4. You can stop and delete your data whenever you want, in /mydata.
5. Anyone who abuses the service may lose access. If the service ends, we’ll let you know and delete the data.
6. {marca} is independent. It doesn’t belong to Telegram and isn’t affiliated with it.

<b>Contributions in Stars</b>
• They’re voluntary. In return, you get the supporter badge, which is digital.
• One-time contributions are charged once. Monthly ones renew every 30 days until you cancel in /donate.
• You can ask for a refund within {dias## day|# days} in /paysupport.
• Telegram support doesn’t handle payments made here: talk to us in /paysupport.

<i>Version dated {data}</i>`,

  // ---------------------------------------------------------------- suporte
  suporte: `✍️ <b>Talk to us</b>

Write your question, problem or idea in <b>one text message</b> and send it here.`,
  suporte_recebido: '✅ Got it! You’ll get the reply right here.',
  suporte_resposta: '💬 <b>Reply from support</b>\n\n{texto}',
  suporte_limite: 'You’ve already sent several messages today. Wait for the reply or try again tomorrow.',
  suporte_pagamentos: `🧾 <b>Payment support</b>

Ask for a refund of a contribution or write to us. Telegram support doesn’t handle payments made in this bot.`,
  b_devolver: '↩️ Refund ⭐ {n} from {data}',
  devolucao_certeza: `↩️ <b>Ask for a refund of ⭐ {n}?</b>

The Stars will go back to your account as soon as the request is approved, and your badge will be recalculated.`,
  devolucao_sim: '↩️ Yes, request it',
  devolucao_pedida: '✅ Request sent. I’ll let you know here when it’s approved.',
  devolucao_ja_pedida: 'This request has already been sent. You’ll get the reply here.',
  devolucao_fora: 'This contribution can no longer be refunded here. Please contact support.',
  devolucao_feita: '↩️ <b>Refund complete</b>\n\n⭐ {n} went back to your account. Thank you for your support!',
  devolucao_recusada: 'Your refund request for ⭐ {n} wasn’t approved. To talk about it, use /support.',

  // ---------------------------------------------------------------- apoio em Stars
  apoiar: `⭐ <b>Support {marca}</b>

Everything here is free and stays free. If the bot has helped you, send as many Stars as you like: that’s what keeps the service running and improving.

In return, you get the <b>supporter badge</b> on the bot’s home screen.`,
  apoiar_ja: '💙 You’ve already contributed <b>⭐ {n}</b>. Thank you so much!',
  apoiar_mensal_ativo: '📅 Monthly contribution of <b>⭐ {n}</b>. Next charge: {data}.',
  apoiar_mensal_cancelado:
    '📅 Monthly contribution canceled: there won’t be another charge. The last payment is valid until {data}.',
  b_valor: '⭐ {n}',
  b_outro_valor: '✍️ Other amount',
  b_mensal: '📅 Monthly contribution',
  b_recibos: '🧾 My contributions',
  b_cancelar_mensal: '📅 Cancel monthly contribution',
  apoio_valor: 'How many Stars would you like to send? Type just the number, from 1 to {max}.',
  apoio_valor_ruim: 'Send just the number of Stars, from 1 to {max}. Example: 75',
  apoio_termos: `📄 <b>Before you contribute</b>

• Contributions are voluntary. You get the supporter badge; no feature is sold.
• One-time contributions are charged once. Monthly ones renew every 30 days until you cancel.
• You can ask for a refund within {dias## day|# days}, in /paysupport.
• Payment issues are handled by us, not by Telegram support.

Read the full texts: /terms and /privacy.`,
  b_concordo: '✅ I’ve read this and I agree',
  fatura_titulo: 'Support {marca}',
  fatura_titulo_mensal: 'Monthly support for {marca}',
  fatura_descricao:
    'Voluntary contribution of {n#1 Star|# Stars}. You get the supporter badge. No bot feature depends on it.',
  fatura_descricao_mensal:
    'Voluntary contribution of {n#1 Star|# Stars} every 30 days, until you cancel. You get the supporter badge.',
  fatura_item: 'Contribution',
  mensal: `📅 <b>Monthly contribution</b>

Telegram charges the amount every 30 days, until you cancel here or in your Telegram Settings. How much per month?`,
  mensal_pronto: '📅 Monthly contribution of <b>⭐ {n}</b>. Tap the button to confirm it in Telegram.',
  b_mensal_ativar: '⭐ Activate for {n} a month',
  mensal_cancelado: 'Monthly contribution canceled. There won’t be another charge.',
  mensal_ja_tem: 'You already have an active monthly contribution. Cancel it before choosing another amount.',
  recibos: '🧾 <b>Your contributions</b>',
  recibos_vazio: 'You haven’t made any contributions yet.',
  recibo_linha: '⭐ {n} · {data} · {situacao}',
  recibo_avulso: 'one-time',
  recibo_mensal: 'monthly',
  recibo_devolvido: 'refunded',
  apoio_obrigado: `💙 <b>Thank you so much, {nome}!</b>

I received <b>⭐ {n}</b>. Your badge is now {selo} <b>{selo_nome}</b>, and it’s already on the bot’s home screen.`,
  apoio_renovado: '💙 Your monthly contribution of <b>⭐ {n}</b> was renewed. Thank you so much!',
  apoio_mensal_falhou:
    '📅 Telegram couldn’t renew your monthly contribution. That’s okay: every feature is still free.',
  apoio_recusado: 'This request has expired. Open /donate and choose the amount again.',
  apoio_indisponivel: 'Telegram couldn’t open the payment right now. Try again in a moment.',
  lembrete: `🎉 I’ve already recovered {n#<b># message</b>|<b># messages</b>} for you!

{marca} is free, has no ads and runs on voluntary support. If it has helped you, any amount of Stars keeps everything running 💙`,
  b_nao_lembrar: '🙈 Don’t remind me again',
  nao_lembrar_feito: 'Okay, I won’t remind you again.',
  selo_1: 'Supporter',
  selo_2: 'Silver Supporter',
  selo_3: 'Gold Supporter',
  selo_4: 'Diamond Supporter',

  // ---------------------------------------------------------------- respostas curtas
  cancelado: 'Canceled.',
  nada_a_cancelar: 'There’s nothing to cancel.',
  so_texto: 'I only understand text here. Write it in a message or tap Cancel.',
  texto_longo: 'That’s too long. Use up to {n} characters.',
  nao_entendi: 'I didn’t get that. Tap a button or see /help.',
  botao_antigo: 'This button is out of date. Use /start to open the current screen.',
  algo_falhou: 'I couldn’t do that right now. Try again in a moment.',
  aviso_geral: '📢 {texto}',
  acesso_encerrado:
    '⛔ <b>Your access was terminated</b> for breaking the terms of use. I deleted what I had saved about you.',

  // ---------------------------------------------------------------- apresentação no Telegram
  perfil_descricao: `👁 See messages that were deleted or edited in your chats.

🗑 Deleted messages, one by one or in bulk
✏️ Edited messages, with the before and after
📎 Photos, videos, audio and files
📚 History with filters and spreadsheet export

Free, with no ads and no locked features. If you’d like to, you can support it with Stars.

Privacy: /privacy
Tap Start.`,
  perfil_curto: 'Shows deleted and edited messages. Free, no ads. Voluntary support with Stars ⭐',
  cmd_start: 'Home screen',
  cmd_historico: 'Deleted and edited messages',
  cmd_conversas: 'Mute, export, delete',
  cmd_grupos: 'Use in groups',
  cmd_ajustes: 'Alerts, storage time and language',
  cmd_numeros: 'Your totals',
  cmd_apoiar: 'Support the bot with Stars',
  cmd_meusdados: 'Download or delete your data',
  cmd_ajuda: 'Questions and commands',
  cmd_privacidade: 'Privacy policy',
  cmd_termos: 'Terms of use',
  cmd_suporte: 'Contact support',
  cmd_paysupport: 'Payment support',
};
