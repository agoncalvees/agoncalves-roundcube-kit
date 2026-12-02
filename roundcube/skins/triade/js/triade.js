/**
 * TRIADE skin - JavaScript complementar
 *
 * Carregado após ui.js do Elastic (ver templates/includes/footer.html).
 * Mantenha este arquivo pequeno: o comportamento padrão vem do Elastic.
 */
(function (window, document) {
    'use strict';

    var root = document.documentElement;
    var brand = (window.getComputedStyle(root).getPropertyValue('--triade-brand') || '')
        .trim().replace(/^["']|["']$/g, '') || 'triade';

    root.classList.add('triade-skin');
    root.setAttribute('data-triade-brand', brand);

    var rc = window.rcmail;

    function label(name) {
        var text = rc.get_label(name);
        return text && text !== name ? text : '';
    }

    // Login: erros aparecem junto ao formulário, com texto que diz o que fazer.
    function showLoginAlert(message) {
        var box = document.getElementById('triade-login-alert');

        if (!box) {
            return false;
        }

        var failed = label('loginfailed');
        box.textContent = failed && message === failed ? (label('triade_login_failed') || message) : message;
        box.hidden = false;

        ['rcmloginuser', 'rcmloginpwd'].forEach(function (id) {
            var input = document.getElementById(id);
            if (input) {
                input.setAttribute('aria-invalid', 'true');
                input.setAttribute('aria-describedby', 'triade-login-alert');
            }
        });

        return true;
    }

    if (rc && rc.env && rc.env.task === 'login') {
        var userLabel = document.querySelector('label[for="rcmloginuser"]');
        var userInput = document.getElementById('rcmloginuser');

        // O acesso é sempre pelo e-mail completo: o rótulo "Usuário" do core vira "E-mail".
        if (userLabel && label('triade_login_username')) {
            userLabel.textContent = label('triade_login_username');
        }
        if (userInput) {
            userInput.setAttribute('autocomplete', 'username');
            userInput.setAttribute('inputmode', 'email');
        }

        rc.addEventListener('message', function (e) {
            if ((e.type === 'error' || e.type === 'warning') && showLoginAlert(String(e.message))) {
                rc.hide_message(e.object);
            }
        });
    }

    // Nomes cortados com reticências (pastas fundas ou longas, conta no topo das
    // pastas, linhas de contatos e identidades): o nome completo aparece ao passar o mouse ou focar pelo teclado.
    var TRUNCATED = '#mailboxlist li > a, .treelist li > a, .header-title, #contacts-table td.name, #identities-table td.mail';

    function ownText(el) {
        var text = '';
        el.childNodes.forEach(function (node) {
            if (node.nodeType === 3) {
                text += node.nodeValue;
            }
        });
        return text.trim() || el.textContent.trim();
    }

    function fullNameTitle(e) {
        var el = e.target.closest ? e.target.closest(TRUNCATED) : null;

        if (!el || (el.title && !el.hasAttribute('data-triade-title'))) {
            return; // título próprio do Roundcube: não mexe
        }

        if (el.scrollWidth > el.clientWidth + 1) {
            el.title = ownText(el);
            el.setAttribute('data-triade-title', '');
        } else if (el.hasAttribute('data-triade-title')) {
            el.removeAttribute('title');
            el.removeAttribute('data-triade-title');
        }
    }

    if (rc && rc.env && rc.env.task !== 'login') {
        document.addEventListener('mouseover', fullNameTitle);
        document.addEventListener('focusin', fullNameTitle);
    }

    // Lista vazia ("Discreto"), em mensagens e contatos: uma linha no topo da lista
    // com o nome da pasta, catálogo ou grupo, também na busca sem resultado (em que o
    // Elastic não mostra nada). Substitui o "A lista está vazia." e o aviso flutuante.
    function fillLabel(el, name, values) {
        el.textContent = '';
        label(name).split(/(\$folder|\$query)/).forEach(function (part) {
            if (part === '$folder' || part === '$query') {
                var b = document.createElement('b');
                b.textContent = values[part.slice(1)];
                el.appendChild(b);
            } else if (part) {
                el.appendChild(document.createTextNode(part));
            }
        });
    }

    // Nome da pasta, catálogo ou grupo em uso (para "Nenhuma mensagem em X").
    function placeName() {
        var a = document.querySelector('#mailboxlist li.selected > a, #directorylist li.selected > a');
        var env = rc.env;

        if (a) {
            return ownText(a);
        }
        if (env.task === 'addressbook') {
            var group = env.group && env.contactgroups ? env.contactgroups['G' + env.source + env.group] : null;
            var source = env.address_sources ? env.address_sources[env.source] : null;
            return group ? group.name : source ? source.name : '';
        }
        return String(env.mailbox || '');
    }

    // labels: [vazia, busca sem texto (filtro/avançada), busca, busca em tudo]
    function emptyState(table, list, labels) {
        var note = null;

        rc.addEventListener('listupdate', function (e) {
            if (!e || e.list !== list()) {
                return;
            }

            if (!note) {
                note = document.createElement('p');
                note.className = 'triade-list-empty';
                note.setAttribute('role', 'status');
                table.parentNode.insertBefore(note, table.nextSibling);
            }

            if (e.rowcount > 0) {
                note.hidden = true;
                return;
            }

            var searching = !!rc.env.search_request;
            var input = rc.gui_objects.qsearchbox;
            var query = searching && input ? input.value.trim() : '';
            var name = !searching ? labels[0]
                : !query ? labels[1]
                : rc.env.search_scope === 'all' ? labels[3] : labels[2];

            fillLabel(note, name, { folder: placeName(), query: query });

            if (searching) {
                var reset = document.createElement('button');
                reset.type = 'button';
                reset.className = 'triade-list-empty-reset';
                reset.textContent = label('resetsearch');
                reset.addEventListener('click', function () { rc.command('reset-search', '', reset); });
                note.appendChild(document.createTextNode(' '));
                note.appendChild(reset);
            }

            note.hidden = false;
        });
    }

    // A linha na lista (ou o rodapé "1 - 3 de 3") já diz isso; o aviso flutuante só repetia.
    function hideNotices(names) {
        var patterns = names.map(function (name) {
            var text = label(name);
            return text ? new RegExp('^' + text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\$nr/g, '\\d+') + '$') : null;
        }).filter(Boolean);

        rc.addEventListener('message', function (e) {
            var text = String(e.message);
            if ((e.type === 'notice' || e.type === 'confirmation') && patterns.some(function (re) { return re.test(text); })) {
                rc.hide_message(e.object);
            }
        });
    }

    if (rc && rc.env && rc.env.task === 'mail' && document.getElementById('messagelist')) {
        emptyState(document.getElementById('messagelist'), function () { return rc.message_list; },
            ['triade_list_empty', 'triade_filter_empty', 'triade_search_empty', 'triade_search_empty_all']);
        hideNotices(['nomessagesfound', 'searchnomatch']);
    }

    if (rc && rc.env && rc.env.task === 'addressbook' && document.getElementById('contacts-table')) {
        // A busca de contatos do core sempre percorre todos os catálogos.
        emptyState(document.getElementById('contacts-table'), function () { return rc.contact_list; },
            ['triade_contacts_empty', 'triade_contacts_filter_empty', 'triade_contacts_search_empty_all', 'triade_contacts_search_empty_all']);
        hideNotices(['nocontactsfound', 'contactsearchsuccessful']);
    }

    window.TRIADE = {
        version: '0.7.0',
        brand: brand,
        skin: rc && rc.env ? rc.env.skin : null
    };
})(window, document);
