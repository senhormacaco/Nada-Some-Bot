export default {
  // ---------------------------------------------------------------- botões
  b_ligar: '🔌 Conectar a mi cuenta',
  b_ligar_de_novo: '🔌 Volver a conectar',
  b_voltar_a_guardar: '▶️ Volver a guardar',
  b_copiar: '📋 Copiar @{robo}',
  b_abrir_perfil: '⚙️ Abrir Editar perfil',
  b_ja_liguei: '✅ Ya lo conecté',
  b_historico: '📚 Historial',
  b_conversas: '💬 Chats',
  b_grupos: '👥 Grupos',
  b_ajustes: '⚙️ Ajustes',
  b_numeros: '📊 Estadísticas',
  b_dados: '📦 Mis datos',
  b_apoiar: '⭐ Apoyar',
  b_ajuda: '❓ Ayuda',
  b_idioma: '🌐 Idioma',
  b_privacidade: '🔒 Privacidad',
  b_termos: '📄 Términos',
  b_suporte: '✍️ Escribir a soporte',
  b_inicio: '🏠 Inicio',
  b_voltar: '‹ Volver',
  b_cancelar: 'Cancelar',
  b_anterior: '‹',
  b_proxima: '›',
  b_esta_conversa: '⚙️ Este chat',
  b_versoes: '🕘 Ver versiones',
  b_midias: '📎 Recibir {n#el archivo|los # archivos}',
  b_abrir: '💬 Abrir el bot',
  b_compartilhar: '📤 Compartir con amigos',
  compartilhar_texto: 'Descubre mensajes eliminados y editados en Telegram gratis, sin anuncios y sin necesitar Premium.',

  // ---------------------------------------------------------------- início e ligação
  inicio_novo: `👁 <b>{marca}</b>

Te aviso cuando alguien <b>elimina</b> o <b>edita</b> un mensaje y te muestro lo que decía antes.

🗑 Eliminados, uno a uno o el chat entero
✏️ Editados, con el antes y el después
📎 Fotos, videos, audios, archivos y stickers
📚 Historial con filtros y copia en archivo

<b>Gratis, sin anuncios y sin funciones bloqueadas.</b>
Para empezar, conéctame a tu cuenta. Te llevará un minuto.`,
  inicio_ligado: `👁 <b>{marca}</b> · conectado ✅

{guardando}

🗑 {a#<b>#</b> mensaje eliminado recuperado|<b>#</b> mensajes eliminados recuperados}
✏️ {e#<b>#</b> edición registrada|<b>#</b> ediciones registradas}`,
  inicio_desligado: `👁 <b>{marca}</b>

🔌 No estoy conectado a tus chats privados. Toca <b>Conectar</b> para recibir los avisos de esos chats.

🗑 {a#<b>#</b> mensaje eliminado recuperado|<b>#</b> mensajes eliminados recuperados}
✏️ {e#<b>#</b> edición registrada|<b>#</b> ediciones registradas}`,
  inicio_selo: '{selo} <b>{nome}</b>. ¡Gracias por mantener el bot en marcha!',
  inicio_pausado: `⏸ <b>{marca}</b> · en pausa

Tus datos se borraron y no estoy guardando mensajes nuevos. ¿Quieres que vuelva?`,
  guardando_tudo: 'Estoy guardando los mensajes nuevos de los chats a los que me diste acceso.',
  guardando_escolhidas: 'Estoy guardando solo los chats marcados con 📌.',
  guardando_sem_conteudo: 'Modo sin contenido: te aviso si algo se elimina o se edita, sin guardar lo que decía.',
  ligar: `🔌 <b>Cómo conectarme a tu cuenta</b>

1. Toca <b>📋 Copiar</b> para copiar mi nombre
2. Toca <b>⚙️ Abrir Editar perfil</b> (o ve a Ajustes de Telegram → Editar perfil)
3. Abre <b>Automatización de chats</b>
4. Pega mi nombre en <b>Nombre de usuario del bot o URL</b> y toca <b>Añadir</b>
5. Deja marcado <b>Todos los privados, excepto…</b> y confirma

Los permisos extra pueden quedar desactivados: yo solo leo, nunca escribo por ti. No hace falta tener Premium.

<i>Telegram solo acepta un bot a la vez en esa pantalla. Si ya usas otro, quítalo antes. ¿No encuentras el menú? Actualiza Telegram.</i>`,
  ligar_ainda_nao:
    'Aún no he recibido la conexión. Comprueba que tocaste Añadir y confirmaste en la pantalla Automatización de chats.',
  ligar_ja_esta: 'Ya estoy conectado a tu cuenta ✅',
  ligado_agora: `✅ <b>¡Todo listo, {nome}!</b>

Desde ahora guardo los mensajes nuevos de tus chats privados. Si alguien elimina o edita alguno, te aviso aquí.

<b>Ten en cuenta</b>
• No veo mensajes anteriores a este momento ni chats secretos.
• No copio las fotos ni los videos que solo se pueden ver una vez.
• Guardo todo cifrado durante {dias## día|# días} y después lo borro. El plazo se cambia en /ajustes.

Al usar el bot, aceptas los /terminos y la /privacidad.`,
  ligado_agora_sem_conteudo: `✅ <b>¡Todo listo, {nome}!</b>

Te aviso aquí cuando alguien elimine o edite un mensaje. Como elegiste, no guardo lo que decía.`,
  desligado_agora: `🔌 <b>Ya no estoy conectado a tu cuenta</b>

Ya no recibo mensajes nuevos. Lo que guardé desaparecerá en el plazo que elegiste y, como máximo, en 30 días.

Si lo prefieres, borro todo ahora.`,

  // ---------------------------------------------------------------- avisos
  ap_uma: '🗑 <b>{nome}</b> · mensaje eliminado',
  ap_minha: '🗑 Se eliminó tu mensaje para <b>{nome}</b>',
  ap_varias: '🗑 <b>{nome}</b> · {n#1 mensaje eliminado|# mensajes eliminados}',
  ap_grupo: '🗑 <b>{autor}</b> en <b>{nome}</b> · mensaje eliminado',
  ap_tempos: '🕒 Enviado: {a} · Eliminado: {b}',
  ap_tempos_grupo: '🕒 Enviado: {a} · Eliminado antes de: {b}',
  ap_tempos_varias: '🕒 De {a} a {b}',
  ap_editada_antes: '✏️ Se había editado {n#1 vez|# veces}',
  ap_encaminhada: '↪️ Reenviado de {nome}',
  ap_sem_conteudo: '{tipo} · contenido no guardado, como elegiste',
  ap_no_arquivo: '📄 El texto completo está en este archivo.',
  ap_eu: 'Tú',
  ed_uma: '✏️ <b>{nome}</b> · mensaje editado',
  ed_minha: '✏️ Se editó tu mensaje para <b>{nome}</b>',
  ed_grupo: '✏️ <b>{autor}</b> en <b>{nome}</b> · mensaje editado',
  ed_tempos: '🕒 Enviado: {a} · Editado: {b}',
  ed_antes: '<b>Antes</b>',
  ed_agora: '<b>Ahora</b>',
  ed_vazio: 'sin texto',
  ed_arquivo_trocado: '📎 El archivo también cambió. Justo abajo tienes el anterior.',
  ed_arquivo_anterior: '📎 Archivo anterior a la edición',
  ed_versao: '<b>Versión {n}</b> · {quando}',
  link_escondido: '🔗 {texto} → {url}',
  arquivo_falhou: '⚠️ Telegram no permitió reenviar: {tipo}.',
  voz_bloqueada:
    '🔒 Tu Telegram no acepta mensajes de voz de bots. Para recibirlos, ve a Ajustes de Telegram → Privacidad y seguridad → Mensajes de voz y añade @{robo} en Permitir.',
  nome_arquivo_apagadas: 'mensajes-eliminados.txt',

  tipo_texto: '💬 Texto',
  tipo_foto: '📷 Foto',
  tipo_foto_viva: '📷 Foto en movimiento',
  tipo_video: '🎬 Video',
  tipo_gif: '🎞 GIF',
  tipo_audio: '🎵 Música',
  tipo_arquivo: '📄 Archivo',
  tipo_voz: '🎤 Mensaje de voz',
  tipo_redondo: '⏺ Videomensaje',
  tipo_figurinha: '🏷 Sticker',
  tipo_contato: '👤 Contacto',
  tipo_local: '📍 Ubicación',
  tipo_lugar: '📍 Lugar',
  tipo_enquete: '📊 Encuesta',
  tipo_lista: '☑️ Lista de verificación',
  tipo_dado: '🎲 Dado',
  tipo_jogo: '🎮 Juego',
  tipo_historia: '📖 Historia',
  tipo_paga: '⭐ Contenido de pago',
  tipo_widget: '🧩 Widget',
  tipo_fatura: '🧾 Factura',
  tipo_sorteio: '🎁 Sorteo',
  tipo_outro: '❔ Otro tipo de mensaje',

  // ---------------------------------------------------------------- histórico
  hist_titulo: '📚 <b>Historial</b> · {n#1 mensaje|# mensajes}',
  hist_de: '💬 {nome}',
  hist_pagina: 'Página {p} de {t}. Toca el número para ver el mensaje completo.',
  hist_vazio: 'Aquí todavía no hay nada. Cuando alguien elimine o edite un mensaje, aparecerá en esta lista.',
  hist_vazio_filtro: 'No encontré nada con esos filtros.',
  hist_minha: 'Tú → {nome}',
  hist_tudo: 'Todos',
  hist_apagadas: '🗑 Eliminados',
  hist_editadas: '✏️ Editados',
  hist_tipo: 'Tipo: {tipo}',
  hist_tipo_todos: 'todos',
  hist_tipo_textos: 'textos',
  hist_tipo_visuais: 'fotos y videos',
  hist_tipo_audios: 'audios',
  hist_tipo_arquivos: 'archivos',
  hist_tipo_outros: 'otros',
  hist_periodo: 'Periodo: {periodo}',
  hist_periodo_tudo: 'todo',
  hist_periodo_dias: '{n#1 día|# días}',
  hist_todas_conversas: '💬 Todos los chats',
  hist_sumiu: 'Ese mensaje ya no está guardado.',

  // ---------------------------------------------------------------- conversas
  conversas: `💬 <b>Tus chats</b> · {n}

Toca uno para silenciarlo, exportarlo o borrar lo que guardé.
📌 se guarda siempre · 🔕 sin avisos · 🚫 no se guarda · ♾ sin caducidad`,
  conversas_vazio: 'Todavía no he visto ningún chat. Aparecerán aquí cuando llegue o salga el primer mensaje.',
  conversa: `💬 <b>{nome}</b>

🗂 {g#1 mensaje guardado|# mensajes guardados}
🗑 {a#1 eliminado|# eliminados} · ✏️ {e#1 editado|# editados}`,
  conversa_sem_prazo: '♾ Los mensajes de este chat no caducan. Se quedan hasta que los borres.',
  conversa_ignorada: '🚫 No guardo mensajes nuevos de este chat.',
  cv_avisos: '{v} Recibir avisos',
  cv_guardar: '{v} Guardar este chat',
  cv_sem_prazo: '{v} Guardar sin caducidad ♾',
  cv_historico: '📚 Eliminados y editados',
  cv_exportar: '📄 Exportar a hoja de cálculo',
  cv_apagar: '🧹 Borrar lo que guardé',
  cv_apagar_certeza: `🧹 <b>¿Borrar todo lo de {nome}?</b>

{n#1 mensaje guardado desaparecerá|# mensajes guardados desaparecerán} de aquí, junto con el historial. No se puede deshacer. Los avisos que ya envié seguirán en nuestro chat.`,
  cv_apagar_sim: '🧹 Sí, borrar',
  cv_apagada: 'Listo, ya lo borré.',
  cv_sumiu: 'Ese chat ya no está en la lista.',
  cv_nova: 'Todavía no he visto mensajes nuevos en ese chat. Entrará en la lista cuando llegue o salga el primero.',
  exportar_vazio: 'No hay mensajes guardados para exportar.',
  exportar_a_caminho: 'Preparando la hoja de cálculo. Te llegará aquí en un momento.',
  exportar_legenda: '📄 <b>{nome}</b> · {n#1 fila|# filas}. Horas en {fuso}.',
  exportar_parcial: 'El archivo era demasiado grande y solo trae {n#la primera fila|las primeras # filas}.',
  exportar_colunas: 'Fecha;Chat;Autor;Tipo;Versión;Texto;Editado el;Eliminado el',
  exportar_todas: 'Todos los chats',
  exportar_fuso: 'UTC',

  // ---------------------------------------------------------------- grupos
  grupos: `👥 <b>Grupos</b>

Añádeme a un grupo y te avisaré, aquí en privado, de los mensajes eliminados y editados de ese grupo.

• Aviso en el grupo de que estoy presente. Sin secretos.
• Las ediciones llegan al instante. Los eliminados pueden tardar unos minutos, porque Telegram no informa a los bots sobre ellos.
• Úsame solo en grupos tuyos o con el visto bueno de quien los administra.`,
  grupos_lista: 'Tus grupos:',
  b_adicionar_grupo: '➕ Añadir a un grupo',
  grupo_ola: `👁 <b>{marca}</b> está en este grupo a petición de {nome}.

Los mensajes nuevos de aquí se guardan durante un tiempo limitado, y quien me añadió recibe un aviso cuando alguno se elimina o se edita. Para que pare, basta con quitarme del grupo.`,
  grupo_teste: '🔎 Prueba rápida: este mensaje desaparece solo.',
  grupo_pronto: '✅ <b>{nome}</b>: estoy guardando los mensajes nuevos de este grupo. Te aviso aquí.',
  grupo_so_edicoes:
    '⚠️ <b>{nome}</b>: en este grupo Telegram no me deja detectar los mensajes eliminados. Solo te avisaré de los editados.',
  grupo_sem_leitura:
    '⚠️ <b>{nome}</b>: todavía no puedo leer los mensajes de este grupo. Hazme administrador (sin ningún permiso especial) o quítame y vuelve a añadirme.',
  grupo_sem_aviso:
    '⚠️ <b>{nome}</b>: no pude escribir en el grupo, así que salí de él. Necesito poder avisar de que estoy presente.',
  grupo_ocupado: 'En {nome} ya hay alguien que recibe los avisos.',
  grupo_saiu: '👋 Salí del grupo <b>{nome}</b>. Lo que guardé de ese grupo desaparecerá al cumplirse el plazo.',
  cv_sair_grupo: '👋 Quitar el bot de este grupo',

  // ---------------------------------------------------------------- números
  numeros: `📊 <b>Tus estadísticas</b>

🗑 {a#<b>#</b> mensaje eliminado recuperado|<b>#</b> mensajes eliminados recuperados}
✏️ {e#<b>#</b> edición registrada|<b>#</b> ediciones registradas}
🗂 {g#<b>#</b> mensaje guardado ahora|<b>#</b> mensajes guardados ahora}
📅 Conmigo desde el {data}`,
  numeros_quem: '<b>Chats con más mensajes eliminados o editados</b>',
  numeros_oque: '<b>Lo que más se eliminó</b>',

  // ---------------------------------------------------------------- ajustes
  ajustes: '⚙️ <b>Ajustes</b>\n\nToca para activar o desactivar.',
  aj_apagadas: '{v} Avisos de mensajes eliminados',
  aj_editadas: '{v} Avisos de mensajes editados',
  aj_minhas: '{v} Incluir mis mensajes',
  aj_som: '{v} Avisos con sonido',
  aj_escolhidas: '{v} Guardar solo los chats 📌',
  aj_lembrar: '{v} Recordatorio ocasional de apoyo',
  aj_prazo: '⏳ Guardar mensajes: {prazo}',
  prazo_dias: '{n#1 día|# días}',
  prazo_sem_conteudo: 'sin contenido',
  prazo: `⏳ <b>¿Cuánto tiempo guardo los mensajes?</b>

Cuando se cumple el plazo, el mensaje desaparece de aquí. Los avisos que ya envié siguen en nuestro chat.

<b>Sin contenido</b>: te aviso de que algo se eliminó o se editó, pero no guardo lo que decía.`,
  prazo_certeza: `⏳ <b>¿Cambiar a “{prazo}”?</b>

{n#Se borrará ahora 1 mensaje ya guardado|Se borrarán ahora # mensajes ya guardados}. No se puede deshacer.`,
  prazo_sim: 'Sí, cambiar',
  prazo_mudou: 'Listo: {prazo}.',
  escolhidas_ligado: 'Ahora solo guardo los chats que marques con 📌 en /chats.',
  minhas_ligado: 'Ahora también guardo lo que tú escribes.',
  idioma: '🌐 <b>Idioma</b>',

  // ---------------------------------------------------------------- dados da pessoa
  dados: `📦 <b>Tus datos</b>

Descarga una copia de todo lo que guardé o bórralo todo al instante.`,
  dados_baixar: '📄 Descargar mi copia',
  dados_apagar: '🧹 Borrar todo y parar',
  dados_legenda: '📦 Tus datos: perfil, ajustes, chats y recibos.',
  dados_certeza: `🧹 <b>¿Borrar todo y parar?</b>

Borraré los mensajes guardados, el historial, la lista de chats y los ajustes, y dejaré de guardar mensajes nuevos. No se puede deshacer.

Solo quedarán los recibos de estrellas, si los hay.`,
  dados_apagar_sim: '🧹 Sí, borrar todo',
  dados_apagados: `✅ <b>Todo borrado</b>

Ya no guardo nada tuyo. Para quitarme por completo de tu cuenta: Ajustes de Telegram → Editar perfil → Automatización de chats.`,

  // ---------------------------------------------------------------- ajuda, privacidade e termos
  ajuda: `❓ <b>Ayuda</b>

<b>No recibí un aviso. ¿Por qué?</b>
• El mensaje es de antes de que me conectaras.
• El chat está silenciado o no está entre los que guardo.
• Era de un chat secreto o solo se podía ver una vez: esos mensajes no los veo ni los copio.
• Era tuyo, y “Incluir mis mensajes” está desactivado en /ajustes.

<b>¿Telegram dice quién lo eliminó?</b>
No. En un chat privado, cualquiera de los dos puede eliminar un mensaje. Yo solo muestro lo que desapareció.

<b>¿El bot responde mensajes por mí?</b>
Nunca. Yo solo leo.

<b>Comandos</b>
/historial lo que se eliminó o se editó
/chats silenciar, exportar, borrar
/grupos usar en grupos
/ajustes avisos, plazo e idioma
/estadisticas tus totales
/misdatos descargar o borrar todo
/apoyar ayudar con estrellas
/soporte hablar con nosotros
/privacidad y /terminos`,
  privacidade: `🔒 <b>Privacidad</b>

<b>Qué guardo</b>
• Tu número de usuario, nombre, @ e idioma en Telegram.
• Los mensajes nuevos de los chats y grupos que conectaste: texto, fecha, quién los envió y el código del archivo. Las fotos, los videos y los audios no se descargan; siguen en Telegram.
• El nombre de los chats, incluso el de los que no guardo, para que elijas cuáles guardar.
• Tus ajustes, solicitudes de soporte y recibos de estrellas.

<b>Para qué</b>
Solo para mostrarte lo que se eliminó o se editó y para atenderte. No vendo tus datos ni los uso para entrenar inteligencia artificial, y no muestro anuncios.

<b>Durante cuánto tiempo</b>
• Mensajes: el plazo que elijas en /ajustes (30 días si no lo cambias).
• Si me desconectas o me bloqueas: todo desaparece en un máximo de 30 días.
• Solicitudes de soporte: hasta 6 meses. Recibos de estrellas: hasta 5 años, para reembolsos e impuestos.

<b>Cómo lo protejo</b>
El contenido queda cifrado, y la clave se guarda separada de los datos. En el panel, quien administra el bot solo ve totales, los apoyos y lo que escribas a soporte. Como en cualquier servicio, quien opera el servidor tendría medios técnicos de acceso; el compromiso es no leer tus chats. Si hay una filtración, te avisaremos aquí.

<b>Tus derechos</b>
En /misdatos puedes descargar o borrar todo al instante. Dudas: /soporte.

<b>Las demás personas</b>
Yo no aviso a quienes hablan contigo. Respeta su privacidad: no publiques ni compartas mensajes sin autorización.

<i>Versión del {data}</i>`,
  termos: `📄 <b>Términos de uso</b>

1. {marca} es gratuito. Ninguna función depende de un pago.
2. Úsalo solo en tu propia cuenta y dentro de la ley. Está prohibido usarlo para acosar, amenazar, exponer o chantajear a alguien.
3. No prometo recuperar todo: pueden faltar los mensajes anteriores a la conexión, los chats secretos, el contenido que solo se puede ver una vez y lo que llegue mientras el servicio no esté disponible.
4. Puedes parar y borrar tus datos cuando quieras, en /misdatos.
5. Quien abuse puede perder el acceso. Si el servicio se cierra, avisaremos y borraremos los datos.
6. {marca} es independiente. No es de Telegram ni tiene vínculos con él.

<b>Apoyo con estrellas de Telegram</b>
• Es voluntario. A cambio recibes la insignia de apoyo, que es digital.
• El apoyo único se cobra una vez. El mensual se renueva cada 30 días hasta que lo canceles en /apoyar.
• Tienes {dias## día|# días} para pedir el reembolso en /paysupport.
• El soporte de Telegram no se ocupa de los pagos hechos aquí: escríbenos en /paysupport.

<i>Versión del {data}</i>`,

  // ---------------------------------------------------------------- suporte
  suporte: `✍️ <b>Habla con nosotros</b>

Escribe tu duda, problema o idea en <b>un mensaje de texto</b> y envíalo aquí.`,
  suporte_recebido: '✅ ¡Recibido! La respuesta llegará aquí mismo.',
  suporte_resposta: '💬 <b>Respuesta de soporte</b>\n\n{texto}',
  suporte_limite: 'Ya enviaste varios mensajes hoy. Espera la respuesta o inténtalo mañana.',
  suporte_pagamentos: `🧾 <b>Soporte de pagos</b>

Pide el reembolso de un apoyo o escríbenos. El soporte de Telegram no se ocupa de los pagos hechos en este bot.`,
  b_devolver: '↩️ Reembolsar ⭐ {n} del {data}',
  devolucao_certeza: `↩️ <b>¿Pedir el reembolso de ⭐ {n}?</b>

Las estrellas vuelven a tu cuenta en cuanto se apruebe la solicitud, y la insignia se recalcula.`,
  devolucao_sim: '↩️ Sí, pedirlo',
  devolucao_pedida: '✅ Solicitud enviada. Te avisaré aquí cuando se apruebe.',
  devolucao_ja_pedida: 'Esa solicitud ya se envió. La respuesta llegará aquí.',
  devolucao_fora: 'Ese apoyo ya no se puede reembolsar por aquí. Escribe a soporte.',
  devolucao_feita: '↩️ <b>Reembolso hecho</b>\n\nYa tienes ⭐ {n} de vuelta en tu cuenta. ¡Gracias por tu apoyo!',
  devolucao_recusada: 'Tu solicitud de reembolso de ⭐ {n} no se aprobó. Si quieres hablarlo, usa /soporte.',

  // ---------------------------------------------------------------- apoio em Stars
  apoiar: `⭐ <b>Apoyar a {marca}</b>

Aquí todo es gratis y seguirá siéndolo. Si el bot te ayudó, envía las estrellas de Telegram que quieras: eso es lo que hace que el servicio siga en marcha y mejorando.

A cambio, recibes la <b>insignia de apoyo</b> en la pantalla de inicio.`,
  apoiar_ja: '💙 Ya apoyaste con <b>⭐ {n}</b>. ¡Muchas gracias!',
  apoiar_mensal_ativo: '📅 Apoyo mensual de <b>⭐ {n}</b>. Próximo cobro: {data}.',
  apoiar_mensal_cancelado: '📅 Apoyo mensual cancelado: no habrá más cobros. El último pago vale hasta el {data}.',
  b_valor: '⭐ {n}',
  b_outro_valor: '✍️ Otra cantidad',
  b_mensal: '📅 Apoyo mensual',
  b_recibos: '🧾 Mis apoyos',
  b_cancelar_mensal: '📅 Cancelar el apoyo mensual',
  apoio_valor: '¿Cuántas estrellas quieres enviar? Escribe solo el número, del 1 al {max}.',
  apoio_valor_ruim: 'Envía solo el número de estrellas, del 1 al {max}. Ejemplo: 75',
  apoio_termos: `📄 <b>Antes de apoyar</b>

• El apoyo es voluntario. Recibes la insignia de apoyo; no se vende ninguna función.
• El apoyo único se cobra una vez. El mensual se renueva cada 30 días hasta que lo canceles.
• Tienes {dias## día|# días} para pedir el reembolso en /paysupport.
• De esto nos ocupamos nosotros, no el soporte de Telegram.

Textos completos: /terminos y /privacidad.`,
  b_concordo: '✅ He leído y acepto',
  fatura_titulo: 'Apoyo a {marca}',
  fatura_titulo_mensal: 'Apoyo mensual a {marca}',
  fatura_descricao:
    'Apoyo voluntario de {n#1 estrella|# estrellas}. Recibes la insignia de apoyo. Ninguna función del bot depende de esto.',
  fatura_descricao_mensal:
    'Apoyo voluntario de {n#1 estrella|# estrellas} cada 30 días, hasta que lo canceles. Recibes la insignia de apoyo.',
  fatura_item: 'Apoyo',
  mensal: `📅 <b>Apoyo mensual</b>

Telegram cobra la cantidad cada 30 días, hasta que lo canceles aquí o en los Ajustes de Telegram. ¿Cuánto al mes?`,
  mensal_pronto: '📅 Apoyo mensual de <b>⭐ {n}</b>. Toca el botón para confirmarlo en Telegram.',
  b_mensal_ativar: '⭐ Activar por {n} al mes',
  mensal_cancelado: 'Apoyo mensual cancelado. No habrá más cobros.',
  mensal_ja_tem: 'Ya tienes un apoyo mensual activo. Cancélalo antes de elegir otra cantidad.',
  recibos: '🧾 <b>Tus apoyos</b>',
  recibos_vazio: 'Todavía no has enviado ningún apoyo.',
  recibo_linha: '⭐ {n} · {data} · {situacao}',
  recibo_avulso: 'único',
  recibo_mensal: 'mensual',
  recibo_devolvido: 'reembolsado',
  apoio_obrigado: `💙 <b>¡Muchas gracias, {nome}!</b>

Recibí <b>⭐ {n}</b>. Tu insignia ahora es {selo} <b>{selo_nome}</b>, y ya aparece en tu pantalla de inicio.`,
  apoio_renovado: '💙 Se renovó tu apoyo mensual de <b>⭐ {n}</b>. ¡Muchas gracias!',
  apoio_mensal_falhou:
    '📅 Telegram no pudo renovar tu apoyo mensual. No pasa nada: todas las funciones siguen siendo gratis.',
  apoio_recusado: 'Esta solicitud de pago ya caducó. Abre /apoyar y elige la cantidad de nuevo.',
  apoio_indisponivel: 'Telegram no pudo abrir el pago ahora. Inténtalo de nuevo en un momento.',
  lembrete: `🎉 ¡Ya recuperé {n#<b># mensaje</b>|<b># mensajes</b>} para ti!

{marca} es gratis, no tiene anuncios y vive del apoyo voluntario. Si te ayudó, cualquier cantidad de estrellas mantiene todo en marcha 💙`,
  b_nao_lembrar: '🙈 No recordármelo más',
  nao_lembrar_feito: 'De acuerdo, no te lo recordaré más.',
  selo_1: 'Apoyo',
  selo_2: 'Apoyo Plata',
  selo_3: 'Apoyo Oro',
  selo_4: 'Apoyo Diamante',

  // ---------------------------------------------------------------- respostas curtas
  cancelado: 'Cancelado.',
  nada_a_cancelar: 'No hay nada que cancelar.',
  so_texto: 'Aquí solo entiendo texto. Escríbelo en un mensaje o toca Cancelar.',
  texto_longo: 'Es demasiado largo. Usa {n} caracteres como máximo.',
  nao_entendi: 'No te entendí. Toca un botón o mira la /ayuda.',
  botao_antigo: 'Ese botón es antiguo. Usa /start para abrir la pantalla actual.',
  algo_falhou: 'No pude hacerlo ahora. Inténtalo de nuevo en un momento.',
  aviso_geral: '📢 {texto}',
  acesso_encerrado: '⛔ <b>Se cerró tu acceso</b> por incumplir los términos de uso. Borré lo que había guardado de ti.',

  // ---------------------------------------------------------------- apresentação no Telegram
  perfil_descricao: `👁 Mira los mensajes que se eliminaron o se editaron en tus chats.

🗑 Eliminados, uno a uno o varios a la vez
✏️ Editados, con el antes y el después
📎 Fotos, videos, audios y archivos
📚 Historial con filtros y hoja de cálculo

Gratis, sin anuncios y sin funciones bloqueadas. Quien quiera puede apoyar con estrellas de Telegram.

Privacidad: /privacidad
Toca Iniciar.`,
  perfil_curto: 'Muestra mensajes eliminados y editados. Gratis, sin anuncios. Apoyo voluntario con estrellas ⭐',
  cmd_start: 'Pantalla de inicio',
  cmd_historico: 'Eliminados y editados',
  cmd_conversas: 'Silenciar, exportar, borrar',
  cmd_grupos: 'Usar en grupos',
  cmd_ajustes: 'Avisos, plazo e idioma',
  cmd_numeros: 'Tus totales',
  cmd_apoiar: 'Apoyar con estrellas',
  cmd_meusdados: 'Descargar o borrar tus datos',
  cmd_ajuda: 'Preguntas y comandos',
  cmd_privacidade: 'Política de privacidad',
  cmd_termos: 'Términos de uso',
  cmd_suporte: 'Escribir a soporte',
  cmd_paysupport: 'Soporte de pagos',
};
