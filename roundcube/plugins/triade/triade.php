<?php

/**
 * TRIADE - recursos de servidor da skin TRIADE.
 *
 * A skin cuida do visual; este plugin cuida do que precisa do servidor:
 * - preferências do usuário em Configurações > Preferências > Aparência;
 * - configuração por cliente (meta.json > config da identidade) exposta ao JS
 *   em rcmail.env.triade, com padrões seguros quando faltar;
 * - leitura "Folha": dados do remetente/destinatários para o cabeçalho
 *   (rcmail.env.triade_msg) e a resposta rápida no fim da mensagem, enviada
 *   pelo mesmo caminho do Roundcube (SMTP, cópia em Enviados, marca de respondida).
 *
 * Regras: não cria tabela no banco (usa as preferências do Roundcube), não faz
 * nada quando a skin ativa não é da família triade, e cada recurso pode ser
 * desligado por cliente em "triade_features".
 *
 * @license GNU GPLv3+
 */
class triade extends rcube_plugin
{
    public $task = '?(?!login|logout).*';

    /** Densidades aceitas; a primeira é o padrão do Elastic. */
    const DENSITIES = ['normal', 'compact'];

    /** @var rcmail */
    private $rc;

    public function init()
    {
        $this->rc = rcmail::get_instance();
        // Sem load_config(): um config.inc.php do plugin é lido depois do meta.json
        // da skin e anularia a configuração do cliente. Padrões ficam no código;
        // o servidor redefine no config principal e cada cliente no meta.json.

        $this->add_hook('startup', [$this, 'startup']);
        $this->add_hook('preferences_sections_list', [$this, 'sections_list']);
        $this->add_hook('preferences_list', [$this, 'prefs_list']);
        $this->add_hook('preferences_save', [$this, 'prefs_save']);
        $this->add_hook('message_load', [$this, 'message_load']);
        $this->register_action('plugin.triade-quick-reply', [$this, 'quick_reply']);
    }

    /** A skin ativa é triade ou uma identidade triade_<cliente>? */
    private function active()
    {
        return (bool) preg_match('/^triade(_[a-z0-9]+)?$/', (string) $this->rc->config->get('skin'));
    }

    /** Recursos ligados para o cliente: padrão do plugin + meta.json da identidade. */
    private function features()
    {
        $defaults = ['density' => true, 'row_actions' => true, 'quick_reply' => true];
        $client = $this->rc->config->get('triade_features');
        $out = $defaults;
        if (is_array($client)) {
            foreach ($defaults as $name => $on) {
                if (array_key_exists($name, $client)) {
                    $out[$name] = (bool) $client[$name];
                }
            }
        }
        return $out;
    }

    /** O usuário pode mudar esta preferência? (recurso ligado e chave não travada) */
    private function can_choose($feature, $pref)
    {
        $locked = (array) $this->rc->config->get('dont_override', []);
        return $this->features()[$feature] && !in_array($pref, $locked, true);
    }

    /** Há alguma opção para mostrar na seção "Aparência"? */
    private function has_options()
    {
        return $this->can_choose('density', 'triade_density') || $this->can_choose('row_actions', 'triade_row_actions');
    }

    private function valid_density($value)
    {
        return in_array($value, self::DENSITIES, true) ? $value : null;
    }

    /** Densidade efetiva: escolha do usuário (se o recurso estiver ligado) ou padrão do cliente. */
    private function density()
    {
        $default = $this->valid_density($this->rc->config->get('triade_density_default')) ?: self::DENSITIES[0];
        if (!$this->features()['density']) {
            return $default;
        }
        return $this->valid_density($this->rc->config->get('triade_density')) ?: $default;
    }

    /** Ações rápidas na linha: ligadas pelo cliente e não desligadas pelo usuário. */
    private function row_actions()
    {
        return $this->features()['row_actions'] && $this->rc->config->get('triade_row_actions', true) !== false;
    }

    public function startup($args)
    {
        if ($this->active() && $this->rc->output) {
            $this->rc->output->set_env('triade', [
                'features' => $this->features(),
                'density' => $this->density(),
                'row_actions' => $this->row_actions(),
                // Anexos da resposta rápida: limites efetivos do servidor (ver upload_limits()).
                'upload' => array_intersect_key($this->upload_limits(), array_flip(['file', 'total', 'count'])),
            ]);
            // Lido por includes/layout.html da skin para a classe do <body>.
            $this->rc->output->set_env('triade_density', $this->density());
        }
        return $args;
    }

    public function sections_list($args)
    {
        if ($this->active() && $this->has_options()) {
            $this->add_texts('localization/');
            $args['list']['triade'] = ['id' => 'triade', 'section' => $this->gettext('appearance')];
        }
        return $args;
    }

    public function prefs_list($args)
    {
        if ($args['section'] != 'triade' || !$this->active()) {
            return $args;
        }
        $this->add_texts('localization/');
        $options = [];

        if ($this->can_choose('density', 'triade_density')) {
            $select = new html_select(['name' => '_triade_density', 'id' => 'rcmfd_triade_density']);
            foreach (self::DENSITIES as $value) {
                $select->add($this->gettext('density_' . $value), $value);
            }
            $options['triade_density'] = [
                'title' => html::label('rcmfd_triade_density', rcube::Q($this->gettext('density'))),
                'content' => $select->show($this->density()),
            ];
        }

        if ($this->can_choose('row_actions', 'triade_row_actions')) {
            $check = new html_checkbox(['name' => '_triade_row_actions', 'id' => 'rcmfd_triade_row_actions', 'value' => 1]);
            $options['triade_row_actions'] = [
                'title' => html::label('rcmfd_triade_row_actions', rcube::Q($this->gettext('row_actions'))),
                'content' => $check->show($this->row_actions() ? 1 : 0),
            ];
        }

        if ($options) {
            $args['blocks']['list'] = ['name' => rcube::Q($this->gettext('messagelist')), 'options' => $options];
        }
        return $args;
    }

    public function prefs_save($args)
    {
        if ($args['section'] != 'triade' || !$this->active()) {
            return $args;
        }
        if ($this->can_choose('density', 'triade_density')) {
            $value = $this->valid_density(rcube_utils::get_input_string('_triade_density', rcube_utils::INPUT_POST));
            if ($value) {
                $args['prefs']['triade_density'] = $value;
            }
        }
        if ($this->can_choose('row_actions', 'triade_row_actions')) {
            $args['prefs']['triade_row_actions'] = !empty($_POST['_triade_row_actions']);
        }
        return $args;
    }

    // ------------------------------------------------------------------
    // Leitura "Folha"
    // ------------------------------------------------------------------

    /** Endereços das identidades do usuário (minúsculos). */
    private function my_addresses()
    {
        $out = [];
        foreach ((array) $this->rc->user->list_emails() as $row) {
            $out[] = strtolower($row['email']);
        }
        return $out;
    }

    /** Lista de endereços do cabeçalho como [['name'=>, 'email'=>, 'me'=>bool], ...]. */
    private function people($value, $charset)
    {
        $mine = $this->my_addresses();
        $out = [];
        foreach ((array) rcube_mime::decode_address_list((string) $value, null, true, $charset) as $a) {
            if (empty($a['mailto'])) {
                continue;
            }
            $out[] = [
                'name' => trim((string) ($a['name'] ?? '')),
                'email' => $a['mailto'],
                'me' => in_array(strtolower($a['mailto']), $mine, true),
            ];
        }
        return $out;
    }

    /**
     * Destinatários da resposta: [to => [...], cc => [...]] (strings "Nome <email>").
     * Responder: Reply-To ou remetente. Todos: + Para e Cc. Os endereços do próprio
     * usuário saem; se a mensagem é do próprio usuário (Enviados), responde ao Para.
     */
    private function reply_recipients($headers, $all)
    {
        $charset = $headers->charset;
        $primary = $headers->get('mail-reply-to') ?: ($headers->replyto ?: $headers->from);
        $seen = [];
        $pick = function ($list) use (&$seen) {
            $out = [];
            foreach ($list as $p) {
                $key = strtolower($p['email']);
                if ($p['me'] || isset($seen[$key])) {
                    continue;
                }
                $seen[$key] = true;
                $out[] = format_email_recipient($p['email'], $p['name']);
            }
            return $out;
        };

        $to = $pick($this->people($primary, $charset));
        if (!$to) {
            $to = $pick($this->people($headers->to, $charset));
        }
        if (!$to) { // mensagem de si para si: responde a si mesmo, como o Roundcube
            foreach ($this->people($primary, $charset) as $p) {
                $to[] = format_email_recipient($p['email'], $p['name']);
                $seen[strtolower($p['email'])] = true;
            }
        }
        $cc = $all ? $pick(array_merge($this->people($headers->to, $charset), $this->people($headers->cc, $charset))) : [];

        return ['to' => $to, 'cc' => $cc];
    }

    /** A resposta rápida vale para esta mensagem? */
    private function quick_reply_allowed($mbox)
    {
        return $this->active() && $this->features()['quick_reply']
            && $mbox !== (string) $this->rc->config->get('drafts_mbox');
    }

    /** Ao abrir uma mensagem: dados para o cabeçalho e para a resposta rápida. */
    public function message_load($args)
    {
        $message = $args['object'] ?? null;
        if (!$this->active() || empty($message->headers) || !in_array($this->rc->action, ['show', 'preview'], true)) {
            return $args;
        }
        $h = $message->headers;
        $from = $this->people($h->from, $h->charset);
        $all = $this->reply_recipients($h, true);
        $this->add_texts('localization/', true);
        $this->rc->output->set_env('triade_msg', [
            'from' => $from[0] ?? null,
            'to' => $this->people($h->to, $h->charset),
            'cc' => $this->people($h->cc, $h->charset),
            'timestamp' => (int) $h->timestamp,
            'quick_reply' => $this->quick_reply_allowed((string) $message->folder),
            'reply_all' => count($all['to']) + count($all['cc']) > 1,
        ]);
        return $args;
    }

    /** Corpo em texto simples: texto do usuário, assinatura e citação conforme reply_mode. */
    private function reply_body($message, $text, $ident)
    {
        $rc = $this->rc;
        $text = rtrim(str_replace("\r\n", "\n", $text));

        $sig = '';
        if (in_array((int) $rc->config->get('show_sig', 1), [1, 3], true) && !empty($ident)) {
            $raw = !empty($ident['html_signature']) && !empty($ident['signature'])
                ? $rc->html2text($ident['signature'], ['width' => 0, 'links' => false])
                : (string) ($ident['signature'] ?? '');
            $raw = trim(str_replace("\r\n", "\n", $raw));
            if ($raw !== '') {
                $sig = ($rc->config->get('sig_separator', true) ? "-- \n" : '') . $raw;
            }
        }

        $mode = (int) $rc->config->get('reply_mode', 0);
        if ($mode === -1) {
            return $text . ($sig ? "\n\n" . $sig : '');
        }

        $h = $message->headers;
        $from = $this->people($h->from, $h->charset);
        $sender = $from ? ($from[0]['name'] ?: $from[0]['email']) : '';
        $intro = $rc->gettext(['name' => 'mailreplyintro', 'vars' => [
            'date' => $rc->format_date($h->date, $rc->config->get('date_long')),
            'sender' => $sender,
        ]]);
        $original = trim(str_replace("\r\n", "\n", (string) $message->first_text_part()));
        $quoted = implode("\n", array_map(function ($line) {
            return ($line !== '' && $line[0] === '>') ? '>' . $line : rtrim('> ' . $line);
        }, explode("\n", $original)));
        $quote = $intro . "\n" . $quoted;

        if ($mode > 0) { // resposta acima da citação
            return $text . ($sig ? "\n\n" . $sig : '') . "\n\n" . $quote;
        }
        return $quote . "\n\n" . $text . ($sig ? "\n\n" . $sig : ''); // padrão do Roundcube: abaixo
    }

    /** Reserva para cabeçalhos e partes MIME da mensagem (os anexos são somados à parte). */
    const MIME_RESERVE = 65536;

    /**
     * Limites de anexo da resposta rápida, lidos do ambiente (nada fixo no código):
     * - file:    upload_max_filesize (PHP) - por arquivo;
     * - post:    post_max_size (PHP) - tudo o que o formulário envia de uma vez;
     * - message: max_message_size (Roundcube) - mensagem final, já codificada;
     * - count:   max_file_uploads (PHP) - quantidade de arquivos por envio;
     * - total:   soma dos arquivos (tamanho original) que cabe nos dois limites de
     *            conjunto, descontando a reserva MIME e a expansão do base64 (+33%).
     * Zero significa "sem limite".
     */
    private function upload_limits()
    {
        $file = (int) parse_bytes(ini_get('upload_max_filesize'));
        $post = (int) parse_bytes(ini_get('post_max_size'));
        $message = (int) parse_bytes($this->rc->config->get('max_message_size'));
        $totals = array_filter([
            $post ? $post - self::MIME_RESERVE : 0,
            $message ? (int) floor(($message - self::MIME_RESERVE) / 1.33) : 0,
        ], function ($v) { return $v > 0; });
        return [
            'file' => $file,
            'post' => $post,
            'message' => $message,
            'count' => (int) ini_get('max_file_uploads'),
            'total' => $totals ? (int) min($totals) : 0,
        ];
    }

    /** Tamanho que um anexo ocupa na mensagem: base64 (+33%), exceto message/rfc822 (8bit). */
    private static function encoded_size(array $file)
    {
        return $file['mimetype'] == 'message/rfc822' ? $file['size'] : (int) ceil($file['size'] * 1.33);
    }

    /**
     * Arquivos enviados com a resposta rápida (_files[]), já validados por arquivo e
     * por quantidade, no formato de anexo do Roundcube (path, name, size, mimetype).
     * O limite da mensagem inteira é conferido depois, quando o corpo já existe.
     */
    private function uploaded_files(callable $fail, array $limits)
    {
        $files = [];
        $up = $_FILES['_files'] ?? null;
        if (!$up || !is_array($up['name'])) {
            return $files;
        }
        foreach ($up['name'] as $i => $name) {
            $err = (int) $up['error'][$i];
            $name = trim(rcube_charset::clean(basename(str_replace('\\', '/', (string) $name))));
            $name = $name !== '' ? $name : 'anexo';
            if ($err === UPLOAD_ERR_NO_FILE) {
                continue;
            }
            if ($err === UPLOAD_ERR_INI_SIZE || $err === UPLOAD_ERR_FORM_SIZE) {
                $fail('triade.qr_file_too_big', ['name' => $name, 'size' => $this->rc->show_bytes($limits['file'])]);
            }
            $tmp = $up['tmp_name'][$i];
            if ($err !== UPLOAD_ERR_OK || !is_uploaded_file($tmp)) {
                $fail('fileuploaderror');
            }
            $files[] = [
                'path' => $tmp,
                'name' => $name,
                'size' => (int) filesize($tmp),
                'mimetype' => rcube_mime::file_content_type($tmp, $name, (string) $up['type'][$i]),
            ];
        }
        // O PHP descarta, sem erro, os arquivos além de max_file_uploads.
        $sent = (int) ($_POST['_files_count'] ?? count($files));
        if ($limits['count'] && $sent > $limits['count']) {
            $fail('triade.qr_too_many', ['n' => $limits['count']]);
        }
        return $files;
    }

    /** Ação AJAX: envia a resposta rápida (com anexos opcionais, em multipart). */
    public function quick_reply()
    {
        $rc = $this->rc;
        $out = $rc->output;
        $this->add_texts('localization/');
        $fail = function ($label, $vars = []) use ($out) {
            $out->command('plugin.triade_qr_failed', []);
            $out->show_message($label, 'error', $vars);
            $out->send();
            exit;
        };

        $limits = $this->upload_limits();

        // Envio maior que post_max_size: o PHP descarta o POST inteiro (texto incluído).
        if (empty($_POST) && !empty($_SERVER['CONTENT_LENGTH'])) {
            $fail('triade.qr_too_big', ['size' => $rc->show_bytes($limits['total'])]);
        }

        $uid = (string) rcube_utils::get_input_string('_uid', rcube_utils::INPUT_POST);
        $mbox = (string) rcube_utils::get_input_string('_mbox', rcube_utils::INPUT_POST, true);
        $text = (string) rcube_utils::get_input_string('_text', rcube_utils::INPUT_POST, true);
        $all = !empty($_POST['_all']);

        if (!$this->quick_reply_allowed($mbox)) {
            $fail('triade.qr_unavailable');
        }
        if (!preg_match('/^\d+$/', $uid) || $mbox === '' || trim($text) === '') {
            $fail('triade.qr_empty');
        }

        $files = $this->uploaded_files($fail, $limits);

        $rc->storage->set_folder($mbox);
        $message = new rcube_message($uid, $mbox);
        if (empty($message->headers)) {
            $fail('messageopenerror');
        }
        $h = $message->headers;
        $recipients = $this->reply_recipients($h, $all);
        if (!$recipients['to']) {
            $fail('norecipientwarning');
        }
        $ident = rcmail_sendmail::identity_select($message, null, rcmail_sendmail::MODE_REPLY);
        if (empty($ident['identity_id'])) {
            $fail('nofromaddress');
        }

        $subject = trim((string) $h->subject);
        if (!preg_match('/^(re|aw|sv|antw|res)\s*:/i', $subject)) {
            $subject = 'Re: ' . $subject;
        }

        // rcmail_sendmail lê os campos do POST, como no envio pelo Escrever.
        foreach (['_cc', '_bcc', '_mdn', '_dsn', '_priority', '_store_target', '_replyto', '_followupto', '_charset'] as $k) {
            unset($_POST[$k]);
        }
        $_POST['_to'] = implode(', ', $recipients['to']);
        $_POST['_cc'] = implode(', ', $recipients['cc']);
        $_POST['_subject'] = $subject;
        $_POST['_from'] = $ident['identity_id'];

        $error = null;
        $sendmail = new rcmail_sendmail([
            'mode' => rcmail_sendmail::MODE_REPLY,
            'reply_uid' => $uid,
            'mailbox' => $mbox,
            'reply_msgid' => $h->messageID,
            'references' => trim(trim((string) $h->references) . ' ' . $h->messageID),
        ], [
            'sendmail' => true,
            'error_handler' => function ($label = 'sendingfailed', $type = 'error', $vars = []) use (&$error) {
                $error = [$label, (array) $vars];
                return false;
            },
        ]);

        $headers = $sendmail->headers_input();
        if (!$headers) {
            $fail($error[0] ?? 'sendingfailed', $error[1] ?? []);
        }
        $body = $this->reply_body($message, $text, $ident);
        // Mensagem final (corpo com a citação + anexos codificados) dentro do max_message_size,
        // a mesma conta que o Roundcube faz ao anexar pelo Escrever.
        if ($limits['message'] && $files) {
            $size = strlen($body) + self::MIME_RESERVE;
            foreach ($files as $file) {
                $size += self::encoded_size($file);
            }
            if ($size > $limits['message']) {
                $room = max(0, (int) floor(($limits['message'] - strlen($body) - self::MIME_RESERVE) / 1.33));
                $fail('triade.qr_too_big', ['size' => $rc->show_bytes($room)]);
            }
        }
        $mime = $sendmail->create_message($headers, $body, false, $files);
        // Anexos do mesmo jeito que o Escrever (program/actions/mail/send.php).
        $folding = (int) $rc->config->get('mime_param_folding');
        foreach ($files as $file) {
            $mime->addAttachment($file['path'], $file['mimetype'], $file['name'], true,
                $file['mimetype'] == 'message/rfc822' ? '8bit' : 'base64', 'attachment', null, '', '',
                $folding ? 'quoted-printable' : null, $folding == 2 ? 'quoted-printable' : null, '', RCUBE_CHARSET);
        }
        if (!$sendmail->deliver_message($mime)) { // também marca a original como respondida
            $fail($error[0] ?? 'sendingfailed', $error[1] ?? []);
        }
        if (!$sendmail->save_message($mime) && !$rc->config->get('no_save_sent_messages')) {
            $out->show_message('errorsavingsent', 'warning');
        }

        $out->command('plugin.triade_qr_sent', ['uid' => $uid]);
        $out->send();
    }
}
