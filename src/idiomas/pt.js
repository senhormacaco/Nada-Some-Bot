export default {
  // ---------------------------------------------------------------- botões
  b_ligar: '🔌 Ligar à minha conta',
  b_ligar_de_novo: '🔌 Ligar de novo',
  b_voltar_a_guardar: '▶️ Voltar a guardar',
  b_copiar: '📋 Copiar @{robo}',
  b_abrir_perfil: '⚙️ Abrir Editar Perfil',
  b_ja_liguei: '✅ Já liguei',
  b_historico: '📚 Histórico',
  b_conversas: '💬 Conversas',
  b_grupos: '👥 Grupos',
  b_ajustes: '⚙️ Ajustes',
  b_numeros: '📊 Números',
  b_dados: '📦 Meus dados',
  b_apoiar: '⭐ Apoiar',
  b_ajuda: '❓ Ajuda',
  b_idioma: '🌐 Idioma',
  b_privacidade: '🔒 Privacidade',
  b_termos: '📄 Termos',
  b_suporte: '✍️ Falar com o suporte',
  b_inicio: '🏠 Início',
  b_voltar: '‹ Voltar',
  b_cancelar: 'Cancelar',
  b_anterior: '‹',
  b_proxima: '›',
  b_esta_conversa: '⚙️ Esta conversa',
  b_versoes: '🕘 Ver versões',
  b_midias: '📎 Receber {n#a mídia|as # mídias}',
  b_abrir: '💬 Abrir o robô',
  b_compartilhar: '📤 Compartilhar com amigos',
  compartilhar_texto: 'Descubra mensagens apagadas e editadas no Telegram de graça, sem anúncios e sem precisar de Premium.',

  // ---------------------------------------------------------------- início e ligação
  inicio_novo: `👁 <b>{marca}</b>

Aviso você quando alguém <b>apaga</b> ou <b>edita</b> uma mensagem e mostro o que estava escrito antes.

🗑 Apagadas, uma a uma ou a conversa inteira
✏️ Editadas, com o antes e o depois
📎 Fotos, vídeos, áudios, arquivos e figurinhas
📚 Histórico com filtros e cópia em arquivo

<b>Grátis, sem anúncios e sem função bloqueada.</b>
Para começar, me ligue à sua conta. Leva um minuto.`,
  inicio_ligado: `👁 <b>{marca}</b> · ligado ✅

{guardando}

🗑 {a#<b>#</b> apagada recuperada|<b>#</b> apagadas recuperadas}
✏️ {e#<b>#</b> edição registrada|<b>#</b> edições registradas}`,
  inicio_desligado: `👁 <b>{marca}</b>

🔌 Não estou ligado às suas conversas privadas. Toque em <b>Ligar</b> para receber os avisos delas.

🗑 {a#<b>#</b> apagada recuperada|<b>#</b> apagadas recuperadas}
✏️ {e#<b>#</b> edição registrada|<b>#</b> edições registradas}`,
  inicio_selo: '{selo} <b>{nome}</b>. Obrigado por manter o robô no ar!',
  inicio_pausado: `⏸ <b>{marca}</b> · parado

Seus dados foram apagados e não estou guardando mensagens novas. Quer que eu volte?`,
  guardando_tudo: 'Estou guardando as mensagens novas das conversas que você liberou.',
  guardando_escolhidas: 'Estou guardando só as conversas marcadas com 📌.',
  guardando_sem_conteudo:
    'Modo sem conteúdo: aviso que algo foi apagado ou editado, sem guardar o que estava escrito.',
  ligar: `🔌 <b>Como me ligar à sua conta</b>

1. Toque em <b>📋 Copiar</b> para copiar meu nome
2. Toque em <b>⚙️ Abrir Editar Perfil</b> (ou vá em Configurações → Editar Perfil)
3. Entre em <b>Automação de Chats</b>
4. Cole meu nome em <b>Usuário ou Link do Bot</b> e toque em <b>Adicionar</b>
5. Deixe marcado <b>Todos os Chats Privados, Menos…</b> e confirme

As permissões extras podem ficar desligadas: eu só leio, nunca escrevo por você. Não precisa ter Premium.

<i>O Telegram aceita um robô por vez nesse lugar. Se você já usa outro, remova-o antes. Não achou o menu? Atualize o Telegram.</i>`,
  ligar_ainda_nao:
    'Ainda não recebi a ligação. Confira se você tocou em Adicionar e confirmou na tela Automação de Chats.',
  ligar_ja_esta: 'Já estou ligado à sua conta ✅',
  ligado_agora: `✅ <b>Tudo pronto, {nome}!</b>

Começo agora a guardar as mensagens novas das suas conversas privadas. Se alguém apagar ou editar alguma, aviso aqui.

<b>Bom saber</b>
• Não vejo mensagens de antes deste momento nem chats secretos.
• Não copio fotos e vídeos de visualização única.
• Guardo tudo cifrado por {dias## dia|# dias} e depois apago. O prazo muda em Ajustes.

Ao usar, você aceita os /termos e a /privacidade.`,
  ligado_agora_sem_conteudo: `✅ <b>Tudo pronto, {nome}!</b>

Aviso aqui quando alguém apagar ou editar uma mensagem. Como você escolheu, não guardo o que estava escrito.`,
  desligado_agora: `🔌 <b>Fui desligado da sua conta</b>

Não recebo mais mensagens novas. O que já guardei some no prazo que você escolheu e, no máximo, em 30 dias.

Se preferir, apago tudo agora.`,

  // ---------------------------------------------------------------- avisos
  ap_uma: '🗑 <b>{nome}</b> · mensagem apagada',
  ap_minha: '🗑 Sua mensagem para <b>{nome}</b> foi apagada',
  ap_varias: '🗑 <b>{nome}</b> · {n#1 mensagem apagada|# mensagens apagadas}',
  ap_grupo: '🗑 <b>{autor}</b> em <b>{nome}</b> · mensagem apagada',
  ap_tempos: '🕒 Enviada {a}, apagada {b}',
  ap_tempos_grupo: '🕒 Enviada {a}, apagada antes de {b}',
  ap_tempos_varias: '🕒 De {a} até {b}',
  ap_editada_antes: '✏️ Tinha sido editada {n#1 vez|# vezes}',
  ap_encaminhada: '↪️ Encaminhada de {nome}',
  ap_sem_conteudo: '{tipo} · conteúdo não guardado, como você escolheu',
  ap_no_arquivo: '📄 O texto completo está neste arquivo.',
  ap_eu: 'Você',
  ed_uma: '✏️ <b>{nome}</b> · mensagem editada',
  ed_minha: '✏️ Sua mensagem para <b>{nome}</b> foi editada',
  ed_grupo: '✏️ <b>{autor}</b> em <b>{nome}</b> · mensagem editada',
  ed_tempos: '🕒 Enviada {a}, editada {b}',
  ed_antes: '<b>Antes</b>',
  ed_agora: '<b>Agora</b>',
  ed_vazio: 'sem texto',
  ed_arquivo_trocado: '📎 O arquivo também mudou. O anterior vem logo abaixo.',
  ed_arquivo_anterior: '📎 Arquivo de antes da edição',
  ed_versao: '<b>Versão {n}</b> · {quando}',
  link_escondido: '🔗 {texto} → {url}',
  arquivo_falhou: '⚠️ O Telegram não deixou reenviar: {tipo}.',
  voz_bloqueada:
    '🔒 Seu Telegram não aceita áudios de robôs. Para receber, abra Configurações → Privacidade e Segurança → Mensagens de Voz e coloque @{robo} em Sempre Permitir.',
  nome_arquivo_apagadas: 'mensagens-apagadas.txt',

  tipo_texto: '💬 Texto',
  tipo_foto: '📷 Foto',
  tipo_foto_viva: '📷 Foto animada',
  tipo_video: '🎬 Vídeo',
  tipo_gif: '🎞 GIF',
  tipo_audio: '🎵 Música',
  tipo_arquivo: '📄 Arquivo',
  tipo_voz: '🎤 Áudio',
  tipo_redondo: '⏺ Vídeo redondo',
  tipo_figurinha: '🏷 Figurinha',
  tipo_contato: '👤 Contato',
  tipo_local: '📍 Localização',
  tipo_lugar: '📍 Lugar',
  tipo_enquete: '📊 Enquete',
  tipo_lista: '☑️ Lista de tarefas',
  tipo_dado: '🎲 Dado',
  tipo_jogo: '🎮 Jogo',
  tipo_historia: '📖 Story',
  tipo_paga: '⭐ Mídia paga',
  tipo_widget: '🧩 Widget',
  tipo_fatura: '🧾 Cobrança',
  tipo_sorteio: '🎁 Sorteio',
  tipo_outro: '❔ Mensagem de outro tipo',

  // ---------------------------------------------------------------- histórico
  hist_titulo: '📚 <b>Histórico</b> · {n#1 mensagem|# mensagens}',
  hist_de: '💬 {nome}',
  hist_pagina: 'Página {p} de {t}. Toque no número para ver inteira.',
  hist_vazio: 'Nada por aqui ainda. Quando alguém apagar ou editar uma mensagem, ela aparece nesta lista.',
  hist_vazio_filtro: 'Nada encontrado com esses filtros.',
  hist_minha: 'Você → {nome}',
  hist_tudo: 'Tudo',
  hist_apagadas: '🗑 Apagadas',
  hist_editadas: '✏️ Editadas',
  hist_tipo: 'Tipo: {tipo}',
  hist_tipo_todos: 'todos',
  hist_tipo_textos: 'textos',
  hist_tipo_visuais: 'fotos e vídeos',
  hist_tipo_audios: 'áudios',
  hist_tipo_arquivos: 'arquivos',
  hist_tipo_outros: 'outros',
  hist_periodo: 'Período: {periodo}',
  hist_periodo_tudo: 'tudo',
  hist_periodo_dias: '{n#1 dia|# dias}',
  hist_todas_conversas: '💬 Todas as conversas',
  hist_sumiu: 'Essa mensagem não está mais guardada.',

  // ---------------------------------------------------------------- conversas
  conversas: `💬 <b>Suas conversas</b> · {n}

Toque em uma para silenciar, exportar ou apagar o que guardei.
📌 guardando sempre · 🔕 sem avisos · 🚫 não guardo · ♾ sem prazo`,
  conversas_vazio: 'Ainda não vi nenhuma conversa. Elas aparecem aqui quando chega ou sai a primeira mensagem.',
  conversa: `💬 <b>{nome}</b>

🗂 {g#1 mensagem guardada|# mensagens guardadas}
🗑 {a#1 apagada|# apagadas} · ✏️ {e#1 editada|# editadas}`,
  conversa_sem_prazo: '♾ As mensagens daqui não vencem. Ficam até você apagar.',
  conversa_ignorada: '🚫 Não guardo mensagens novas daqui.',
  cv_avisos: '{v} Receber avisos',
  cv_guardar: '{v} Guardar esta conversa',
  cv_sem_prazo: '{v} Guardar sem prazo ♾',
  cv_historico: '📚 Apagadas e editadas',
  cv_exportar: '📄 Exportar em planilha',
  cv_apagar: '🧹 Apagar o que guardei',
  cv_apagar_certeza: `🧹 <b>Apagar tudo de {nome}?</b>

{n#1 mensagem guardada some|# mensagens guardadas somem} daqui, com o histórico. Não dá para desfazer. Os avisos que já mandei continuam na nossa conversa.`,
  cv_apagar_sim: '🧹 Sim, apagar',
  cv_apagada: 'Pronto, apaguei.',
  cv_sumiu: 'Essa conversa não está mais na lista.',
  cv_nova: 'Ainda não vi mensagens novas nessa conversa. Ela entra na lista quando chegar ou sair a primeira.',
  exportar_vazio: 'Não há mensagens guardadas para exportar.',
  exportar_a_caminho: 'Preparando a planilha. Ela chega aqui em instantes.',
  exportar_legenda: '📄 <b>{nome}</b> · {n#1 linha|# linhas}. Horários de {fuso}.',
  exportar_parcial: 'O arquivo ficou grande demais e traz só as primeiras {n#1 linha|# linhas}.',
  exportar_colunas: 'Data;Conversa;Autor;Tipo;Versão;Texto;Editada em;Apagada em',
  exportar_todas: 'Todas as conversas',
  exportar_fuso: 'Brasília',

  // ---------------------------------------------------------------- grupos
  grupos: `👥 <b>Grupos</b>

Me adicione a um grupo e aviso você, aqui no privado, sobre as mensagens apagadas e editadas de lá.

• Aviso no grupo que estou presente. Sem segredo.
• Edições chegam na hora. Apagadas podem demorar alguns minutos, porque o Telegram não avisa robôs sobre elas.
• Use só em grupos seus ou com o ok de quem administra.`,
  grupos_lista: 'Seus grupos:',
  b_adicionar_grupo: '➕ Adicionar a um grupo',
  grupo_ola: `👁 <b>{marca}</b> está neste grupo, a pedido de {nome}.

As mensagens novas daqui ficam guardadas por tempo limitado, e quem me adicionou é avisado quando uma for apagada ou editada. Para parar, é só me remover.`,
  grupo_teste: '🔎 Teste rápido: esta mensagem some sozinha.',
  grupo_pronto: '✅ <b>{nome}</b>: estou guardando as mensagens novas deste grupo. Aviso você aqui.',
  grupo_so_edicoes:
    '⚠️ <b>{nome}</b>: neste grupo o Telegram não me deixa perceber mensagens apagadas. Vou avisar só sobre as editadas.',
  grupo_sem_leitura:
    '⚠️ <b>{nome}</b>: ainda não consigo ler as mensagens deste grupo. Me coloque como administrador (sem nenhuma permissão especial) ou me remova e adicione de novo.',
  grupo_sem_aviso:
    '⚠️ <b>{nome}</b>: não consegui escrever no grupo, então saí de lá. Preciso poder mandar o aviso de presença.',
  grupo_ocupado: '{nome} já tem alguém recebendo os avisos.',
  grupo_saiu: '👋 Saí do grupo <b>{nome}</b>. O que guardei de lá some no prazo.',
  cv_sair_grupo: '👋 Sair deste grupo',

  // ---------------------------------------------------------------- números
  numeros: `📊 <b>Seus números</b>

🗑 {a#<b>#</b> apagada recuperada|<b>#</b> apagadas recuperadas}
✏️ {e#<b>#</b> edição registrada|<b>#</b> edições registradas}
🗂 {g#<b>#</b> mensagem guardada agora|<b>#</b> mensagens guardadas agora}
📅 Comigo desde {data}`,
  numeros_quem: '<b>Onde mais apagaram ou editaram</b>',
  numeros_oque: '<b>O que mais apagaram</b>',

  // ---------------------------------------------------------------- ajustes
  ajustes: '⚙️ <b>Ajustes</b>\n\nToque para ligar ou desligar.',
  aj_apagadas: '{v} Avisar apagadas',
  aj_editadas: '{v} Avisar editadas',
  aj_minhas: '{v} Incluir as minhas mensagens',
  aj_som: '{v} Avisos com som',
  aj_escolhidas: '{v} Guardar só as conversas 📌',
  aj_lembrar: '{v} Lembrar às vezes de apoiar',
  aj_prazo: '⏳ Guardar por: {prazo}',
  prazo_dias: '{n#1 dia|# dias}',
  prazo_sem_conteudo: 'sem conteúdo',
  prazo: `⏳ <b>Por quanto tempo guardar?</b>

Passado o prazo, a mensagem some daqui. Os avisos que já mandei continuam na nossa conversa.

<b>Sem conteúdo</b>: aviso que algo foi apagado ou editado, mas não guardo o que estava escrito.`,
  prazo_certeza: `⏳ <b>Mudar para {prazo}?</b>

{n#1 mensagem já guardada será apagada|# mensagens já guardadas serão apagadas} agora. Não dá para desfazer.`,
  prazo_sim: 'Sim, mudar',
  prazo_mudou: 'Pronto: {prazo}.',
  escolhidas_ligado: 'Agora só guardo as conversas que você marcar com 📌 em /conversas.',
  minhas_ligado: 'Agora também guardo o que você escreve.',
  idioma: '🌐 <b>Idioma</b>',

  // ---------------------------------------------------------------- dados da pessoa
  dados: `📦 <b>Seus dados</b>

Baixe uma cópia de tudo o que guardei ou apague tudo na hora.`,
  dados_baixar: '📄 Baixar minha cópia',
  dados_apagar: '🧹 Apagar tudo e parar',
  dados_legenda: '📦 Seus dados: perfil, ajustes, conversas e recibos.',
  dados_certeza: `🧹 <b>Apagar tudo e parar?</b>

Apago as mensagens guardadas, o histórico, as conversas e os ajustes, e paro de guardar mensagens novas. Não dá para desfazer.

Ficam só os recibos de Stars, se houver.`,
  dados_apagar_sim: '🧹 Sim, apagar tudo',
  dados_apagados: `✅ <b>Apaguei tudo</b>

Não guardo mais nada seu. Para me tirar de vez da sua conta: Configurações → Editar Perfil → Automação de Chats.`,

  // ---------------------------------------------------------------- ajuda, privacidade e termos
  ajuda: `❓ <b>Ajuda</b>

<b>Não recebi um aviso. Por quê?</b>
• A mensagem é de antes de você me ligar.
• A conversa está silenciada ou fora das guardadas.
• Era de chat secreto ou de visualização única: essas eu não vejo nem copio.
• Era sua, e “minhas mensagens” está desligado em /ajustes.

<b>O Telegram diz quem apagou?</b>
Não. Numa conversa privada, qualquer um dos dois pode apagar. Eu só mostro o que sumiu.

<b>Vocês respondem por mim?</b>
Nunca. Eu só leio.

<b>Comandos</b>
/historico o que foi apagado ou editado
/conversas silenciar, exportar, apagar
/grupos usar em grupos
/ajustes avisos, prazo e idioma
/numeros seus totais
/meusdados baixar ou apagar tudo
/apoiar ajudar com Stars
/suporte falar com a gente
/privacidade e /termos`,
  privacidade: `🔒 <b>Privacidade</b>

<b>O que guardo</b>
• Seu número de usuário, nome, @ e idioma no Telegram.
• As mensagens novas das conversas e grupos que você ligou: texto, data, quem enviou e o código do arquivo. Fotos, vídeos e áudios não são baixados; continuam no Telegram.
• O nome das conversas, para você escolher quais guardar, mesmo as que estão fora.
• Seus ajustes, pedidos de suporte e recibos de Stars.

<b>Para quê</b>
Só para mostrar a você o que foi apagado ou editado e para atender você. Não vendo, não mostro anúncios e não uso para treinar inteligência artificial.

<b>Por quanto tempo</b>
• Mensagens: o prazo que você escolher em /ajustes (começa em 30 dias).
• Se você me desligar ou bloquear: tudo some em até 30 dias.
• Pedidos de suporte: até 6 meses. Recibos de Stars: até 5 anos, para devoluções e impostos.

<b>Como protejo</b>
O conteúdo fica cifrado, e a chave fica separada dos dados. No painel, quem cuida do robô vê só totais, os apoios e o que você escrever para o suporte. Como em qualquer serviço, quem opera o servidor teria meios técnicos de acesso; o compromisso é não ler suas conversas. Se houver vazamento, você será avisado aqui.

<b>Seus direitos</b>
Em /meusdados você baixa ou apaga tudo na hora. Dúvidas: /suporte.

<b>As outras pessoas</b>
Eu não aviso quem conversa com você. Respeite a privacidade delas: não publique nem repasse mensagens sem autorização.

<i>Versão de {data}</i>`,
  termos: `📄 <b>Termos de uso</b>

1. O {marca} é gratuito. Nenhuma função depende de pagamento.
2. Use só na sua própria conta e dentro da lei. É proibido usar para perseguir, ameaçar, expor ou chantagear alguém.
3. Não prometo recuperar tudo: mensagens de antes da ligação, chats secretos, mídias de visualização única e o que chegar com o serviço fora do ar podem faltar.
4. Você pode parar e apagar seus dados quando quiser, em /meusdados.
5. Quem abusar pode perder o acesso. Se o serviço acabar, avisamos e apagamos os dados.
6. O {marca} é independente. Não é do Telegram nem tem ligação com ele.

<b>Apoio em Stars</b>
• É voluntário. Em troca você recebe o selo de apoiador, que é digital.
• O apoio avulso é cobrado uma vez. O mensal se renova a cada 30 dias até você cancelar em /apoiar.
• Você pode pedir a devolução em até {dias## dia|# dias} em /paysupport.
• O suporte do Telegram não resolve pagamentos feitos aqui: fale com a gente em /paysupport.

<i>Versão de {data}</i>`,

  // ---------------------------------------------------------------- suporte
  suporte: `✍️ <b>Fale com a gente</b>

Escreva sua dúvida, problema ou ideia em <b>uma mensagem de texto</b> e envie aqui.`,
  suporte_recebido: '✅ Recebido! A resposta chega aqui mesmo.',
  suporte_resposta: '💬 <b>Resposta do suporte</b>\n\n{texto}',
  suporte_limite: 'Você já mandou várias mensagens hoje. Espere a resposta ou tente amanhã.',
  suporte_pagamentos: `🧾 <b>Suporte de pagamentos</b>

Peça a devolução de um apoio ou escreva para nós. O suporte do Telegram não resolve pagamentos feitos neste robô.`,
  b_devolver: '↩️ Devolver ⭐ {n} de {data}',
  devolucao_certeza: `↩️ <b>Pedir a devolução de ⭐ {n}?</b>

As Stars voltam para sua conta assim que o pedido for aprovado, e o selo é recalculado.`,
  devolucao_sim: '↩️ Sim, pedir',
  devolucao_pedida: '✅ Pedido enviado. Aviso você aqui quando for aprovado.',
  devolucao_ja_pedida: 'Esse pedido já foi enviado. A resposta chega aqui.',
  devolucao_fora: 'Esse apoio não pode mais ser devolvido por aqui. Escreva para o suporte.',
  devolucao_feita: '↩️ <b>Devolução feita</b>\n\n⭐ {n} voltaram para sua conta. Obrigado por ter apoiado!',
  devolucao_recusada: 'Seu pedido de devolução de ⭐ {n} não foi aprovado. Para conversar, use /suporte.',

  // ---------------------------------------------------------------- apoio em Stars
  apoiar: `⭐ <b>Apoiar o {marca}</b>

Tudo aqui é grátis e continua grátis. Se o robô ajudou você, mande quantas Stars quiser: é isso que mantém o serviço no ar e melhorando.

Em troca, você ganha o <b>selo de apoiador</b> na tela de início.`,
  apoiar_ja: '💙 Você já apoiou com <b>⭐ {n}</b>. Muito obrigado!',
  apoiar_mensal_ativo: '📅 Apoio mensal de <b>⭐ {n}</b>. Próxima cobrança: {data}.',
  apoiar_mensal_cancelado: '📅 Apoio mensal cancelado: não haverá nova cobrança. O último pagamento vale até {data}.',
  b_valor: '⭐ {n}',
  b_outro_valor: '✍️ Outro valor',
  b_mensal: '📅 Apoio mensal',
  b_recibos: '🧾 Meus apoios',
  b_cancelar_mensal: '📅 Cancelar o apoio mensal',
  apoio_valor: 'Quantas Stars você quer mandar? Escreva só o número, de 1 a {max}.',
  apoio_valor_ruim: 'Mande só o número de Stars, de 1 a {max}. Exemplo: 75',
  apoio_termos: `📄 <b>Antes de apoiar</b>

• O apoio é voluntário. Você recebe o selo de apoiador; nenhuma função é vendida.
• O avulso é cobrado uma vez. O mensal se renova a cada 30 dias até você cancelar.
• Dá para pedir devolução em até {dias## dia|# dias}, em /paysupport.
• Quem resolve somos nós, não o suporte do Telegram.

Textos completos: /termos e /privacidade.`,
  b_concordo: '✅ Li e concordo',
  fatura_titulo: 'Apoio ao {marca}',
  fatura_titulo_mensal: 'Apoio mensal ao {marca}',
  fatura_descricao:
    'Apoio voluntário de {n#1 Star|# Stars}. Você recebe o selo de apoiador. Nenhuma função do robô depende disso.',
  fatura_descricao_mensal:
    'Apoio voluntário de {n#1 Star|# Stars} a cada 30 dias, até você cancelar. Você recebe o selo de apoiador.',
  fatura_item: 'Apoio',
  mensal: `📅 <b>Apoio mensal</b>

O Telegram cobra o valor a cada 30 dias, até você cancelar aqui ou nas suas Configurações. Quanto por mês?`,
  mensal_pronto: '📅 Apoio mensal de <b>⭐ {n}</b>. Toque no botão para confirmar no Telegram.',
  b_mensal_ativar: '⭐ Ativar por {n} ao mês',
  mensal_cancelado: 'Apoio mensal cancelado. Não haverá nova cobrança.',
  mensal_ja_tem: 'Você já tem um apoio mensal ativo. Cancele o atual antes de escolher outro valor.',
  recibos: '🧾 <b>Seus apoios</b>',
  recibos_vazio: 'Você ainda não fez nenhum apoio.',
  recibo_linha: '⭐ {n} · {data} · {situacao}',
  recibo_avulso: 'avulso',
  recibo_mensal: 'mensal',
  recibo_devolvido: 'devolvido',
  apoio_obrigado: `💙 <b>Muito obrigado, {nome}!</b>

Recebi <b>⭐ {n}</b>. Seu selo agora é {selo} <b>{selo_nome}</b>, e ele já aparece na sua tela de início.`,
  apoio_renovado: '💙 Seu apoio mensal de <b>⭐ {n}</b> foi renovado. Muito obrigado!',
  apoio_mensal_falhou:
    '📅 O Telegram não conseguiu renovar seu apoio mensal. Está tudo bem: todas as funções continuam grátis.',
  apoio_recusado: 'Este pedido venceu. Abra /apoiar e escolha o valor de novo.',
  apoio_indisponivel: 'O Telegram não abriu o pagamento agora. Tente de novo em instantes.',
  lembrete: `🎉 Já recuperei {n#<b># mensagem</b>|<b># mensagens</b>} para você!

O {marca} é grátis, sem anúncios, e vive de apoio voluntário. Se ele ajudou você, qualquer quantia em Stars mantém tudo no ar 💙`,
  b_nao_lembrar: '🙈 Não lembrar mais',
  nao_lembrar_feito: 'Combinado, não lembro mais.',
  selo_1: 'Apoiador',
  selo_2: 'Apoiador Prata',
  selo_3: 'Apoiador Ouro',
  selo_4: 'Apoiador Diamante',

  // ---------------------------------------------------------------- respostas curtas
  cancelado: 'Cancelado.',
  nada_a_cancelar: 'Não há nada para cancelar.',
  so_texto: 'Aqui eu só entendo texto. Escreva em uma mensagem ou toque em Cancelar.',
  texto_longo: 'Ficou longo demais. Use até {n} caracteres.',
  nao_entendi: 'Não entendi. Toque em um botão ou veja a /ajuda.',
  botao_antigo: 'Esse botão é antigo. Use /start para abrir a tela atual.',
  algo_falhou: 'Não consegui agora. Tente de novo em instantes.',
  aviso_geral: '📢 {texto}',
  acesso_encerrado: '⛔ <b>Seu acesso foi encerrado</b> por descumprir os termos de uso. Apaguei o que guardei de você.',

  // ---------------------------------------------------------------- apresentação no Telegram
  perfil_descricao: `👁 Veja as mensagens que apagaram ou editaram nas suas conversas.

🗑 Apagadas, uma a uma ou em lote
✏️ Editadas, com o antes e o depois
📎 Fotos, vídeos, áudios e arquivos
📚 Histórico com filtros e planilha

Grátis, sem anúncios e sem função bloqueada. Quem quiser apoia com Stars.

Privacidade: /privacidade
Toque em Iniciar.`,
  perfil_curto: 'Mostra mensagens apagadas e editadas. Grátis, sem anúncios. Apoio voluntário em Stars ⭐',
  cmd_start: 'Tela de início',
  cmd_historico: 'Apagadas e editadas',
  cmd_conversas: 'Silenciar, exportar, apagar',
  cmd_grupos: 'Usar em grupos',
  cmd_ajustes: 'Avisos, prazo e idioma',
  cmd_numeros: 'Seus totais',
  cmd_apoiar: 'Apoiar com Stars',
  cmd_meusdados: 'Baixar ou apagar seus dados',
  cmd_ajuda: 'Perguntas e comandos',
  cmd_privacidade: 'Política de privacidade',
  cmd_termos: 'Termos de uso',
  cmd_suporte: 'Falar com o suporte',
  cmd_paysupport: 'Suporte de pagamentos',
};
