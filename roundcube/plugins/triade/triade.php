<?php

/**
 * TRIADE - recursos de servidor da skin TRIADE.
 *
 * A skin cuida do visual; este plugin cuida do que precisa do servidor:
 * - preferências do usuário em Configurações > Preferências > Aparência;
 * - configuração por cliente (meta.json > config da identidade) exposta ao JS
 *   em rcmail.env.triade, com padrões seguros quando faltar.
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
    }

    /** A skin ativa é triade ou uma identidade triade_<cliente>? */
    private function active()
    {
        return (bool) preg_match('/^triade(_[a-z0-9]+)?$/', (string) $this->rc->config->get('skin'));
    }

    /** Recursos ligados para o cliente: padrão do plugin + meta.json da identidade. */
    private function features()
    {
        $defaults = ['density' => true, 'row_actions' => true];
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
}
