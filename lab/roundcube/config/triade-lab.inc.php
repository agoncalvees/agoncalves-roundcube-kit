<?php
/*
 * TRIADE Webmail - configuração do LABORATÓRIO local.
 *
 * Incluída automaticamente pelo entrypoint da imagem oficial
 * (todo *.php em /var/roundcube/config/ é incluído após config.docker.inc.php).
 * Não contém nenhuma configuração copiada da produção.
 */

// Idioma e fuso
$config['language'] = 'pt_BR';
$config['timezone'] = 'America/Sao_Paulo';
$config['date_format'] = 'd/m/Y';

// Nome do produto padrão (as skins de identidade podem sobrescrever via meta.json)
$config['product_name'] = 'TRIADE Webmail';
$config['display_product_info'] = 1;

// Login sempre pelo e-mail completo; servidor IMAP fixo (GreenMail interno)
$config['login_autocomplete'] = 0;
$config['username_domain'] = '';

// SMTP do GreenMail com autenticação do próprio usuário
$config['smtp_user'] = '%u';
$config['smtp_pass'] = '%p';

// Pastas especiais
$config['create_default_folders'] = true;
$config['drafts_mbox'] = 'Drafts';
$config['sent_mbox'] = 'Sent';
$config['junk_mbox'] = 'Junk';
$config['trash_mbox'] = 'Trash';
// Plugin archive: pasta de arquivo (usada pelo botão "Arquivar" e pelas ações
// rápidas na linha da skin TRIADE). Sem esta chave o botão não aparece.
$config['archive_mbox'] = 'Archive';
$config['default_folders'] = ['INBOX', 'Drafts', 'Sent', 'Junk', 'Trash', 'Archive'];
$config['skip_deleted'] = true;
$config['flag_for_deletion'] = false;

// Sem serviços externos: corretor ortográfico local (pspell) desativado,
// sem verificação de atualizações, sem imagens remotas por padrão.
$config['enable_spellcheck'] = false;
$config['show_images'] = 0;

// Permite alternar entre skins no laboratório (Configurações > Preferências > Interface)
$config['skins_allowed'] = ['triade', 'triade_gobpb', 'triade_tern', 'triade_danaus', 'elastic'];

// Laboratório: mensagens de erro detalhadas nos logs (stdout do container)
$config['log_driver'] = 'stdout';
$config['debug_level'] = 1;

// Recarregamento de CSS/JS a cada alteração: o Roundcube já anexa ?s=<mtime>
// às URLs dos arquivos da skin. devel_mode compila LESS no navegador (opcional):
$config['devel_mode'] = getenv('LAB_DEVEL_MODE') === '1';

// Plugin password (core): habilitado apenas para validar a interface sob a skin
// TRIADE. O GreenMail não permite troca de senha; o driver abaixo é um stub
// local que sempre recusa a operação. NÃO reflete a configuração de produção.
$config['password_driver'] = 'sql';
$config['password_db_dsn'] = '';
$config['password_query'] = 'SELECT 1 FROM DUAL WHERE 1 = 0';
$config['password_minimum_length'] = 12;

// Igual à produção: tamanho máximo da mensagem final (anexos já codificados).
$config['max_message_size'] = '150M';

// Multiempresa como o servidor de produção: o isolamento por cliente é feito com blocos if por
// HTTP_HOST neste mesmo arquivo (include_host_config fica desligado, como em produção).
// localhost = demais clientes; 127.0.0.1 = webmail.tern.com.br.
$config['include_host_config'] = false;

// TERN_AUTH (simula o bloco já existente em produção): login só com o usuário,
// o servidor completa o domínio.
if (strtolower(explode(':', $_SERVER['HTTP_HOST'] ?? '', 2)[0]) === '127.0.0.1') {
    $config['username_domain'] = 'triade.test';
    $config['username_domain_forced'] = false;
    $config['product_name'] = 'Webmail TERN';
}

// TERN_TRIADE_SKIN - mesmo trecho do pacote (scripts/package.ps1 -Identidade tern),
// trocando só o host. Fica DEPOIS das definições globais de plugins e skins.
if (strtolower(explode(':', $_SERVER['HTTP_HOST'] ?? '', 2)[0]) === '127.0.0.1') {
    $config['skin'] = 'triade_tern';
    $config['skins_allowed'] = ['triade_tern'];
    $config['dont_override'] = array_values(array_unique(array_merge((array) ($config['dont_override'] ?? []), ['skin'])));
    $config['plugins'] = array_values(array_unique(array_merge((array) ($config['plugins'] ?? []), ['triade'])));
}
