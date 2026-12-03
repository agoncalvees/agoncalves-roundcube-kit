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

    // Ações rápidas na linha (plugin triade, rcmail.env.triade.row_actions).
    // Arquivar, lida/não lida, sinalizar e excluir agem só sobre a linha do botão:
    // não mudam a seleção nem abrem a mensagem. A barra de cima continua igual.
    function rowActions(table) {
        var NAMES = ['archive', 'read', 'flag', 'delete'];
        var list = function () { return rc.message_list; };

        function inArchive() {
            var a = rc.env.archive_folder, m = String(rc.env.mailbox || '');
            return !a || m === a || m.indexOf(a + rc.env.delimiter) === 0;
        }

        function uidOf(el) {
            var tr = el.closest('tr');
            return tr && tr.uid ? String(tr.uid) : tr && tr.id ? tr.id.replace(/^rcmrow/, '') : null;
        }

        function build(tr) {
            var td = tr && tr.querySelector('td.subject');
            if (!td || td.querySelector('.triade-row-actions')) {
                return;
            }
            var box = document.createElement('span');
            box.className = 'triade-row-actions';
            box.setAttribute('role', 'group');
            box.setAttribute('aria-label', label('triade_ra_group'));
            NAMES.forEach(function (name) {
                var b = document.createElement('button');
                b.type = 'button';
                b.tabIndex = -1;
                b.className = 'triade-ra triade-ra-' + name;
                b.setAttribute('data-action', name);
                box.appendChild(b);
            });
            td.appendChild(box);
        }

        // Rótulo de cada botão conforme o estado atual da linha.
        function refresh(tr) {
            var row = tr && list() && list().rows[uidOf(tr)];
            var box = tr && tr.querySelector('.triade-row-actions');
            if (!row || !box) {
                return;
            }
            var names = {
                archive: 'triade_ra_archive',
                read: row.unread ? 'triade_ra_read' : 'triade_ra_unread',
                flag: row.flagged ? 'triade_ra_unflag' : 'triade_ra_flag',
                'delete': 'triade_ra_delete'
            };
            box.querySelectorAll('button').forEach(function (b) {
                var text = label(names[b.getAttribute('data-action')]);
                b.setAttribute('aria-label', text);
                b.title = text;
            });
            box.querySelector('.triade-ra-archive').hidden = inArchive();
        }

        // Tira a linha da lista e manda o pedido ao servidor, como o Roundcube faz
        // com a seleção, mas sem selecionar a próxima nem limpar a seleção do usuário.
        function removeRow(uid, action, data, httpAction) {
            var l = list();
            if (rc.env.threading) {
                rc.with_selected_messages(action, rc.selection_post_data($.extend({ _uid: [uid] }, data)), null, httpAction);
                return;
            }
            var post = rc.selection_post_data($.extend({ _uid: [uid] }, data));
            delete post._next_uid;
            var wasPreview = String(rc.preview_id || '') === uid || String(rc.env.uid || '') === uid;
            l.remove_row(uid);
            if (l.selection.indexOf(uid) > -1) {
                l.clear_selection(uid);
            }
            if (wasPreview) {
                rc.show_contentframe(false);
            }
            rc.http_post(httpAction || action, post, rc.display_message(action === 'move' ? 'movingmessage' : 'deletingmessage', 'loading'));
        }

        function act(name, uid, tr) {
            var row = list() && list().rows[uid], env = rc.env;
            if (!row) {
                return;
            }
            if (name === 'read') {
                rc.mark_message(row.unread ? 'read' : 'unread', uid);
            } else if (name === 'flag') {
                rc.mark_message(row.flagged ? 'unflagged' : 'flagged', uid);
            } else if (name === 'archive' && !inArchive()) {
                removeRow(uid, 'move', {}, 'plugin.move2archive');
            } else if (name === 'delete') {
                if (env.flag_for_deletion) {
                    rc.mark_message('delete', uid);
                } else if (!env.trash_mailbox || env.mailbox === env.trash_mailbox
                    || (env.delete_junk && env.junk_mailbox && env.mailbox === env.junk_mailbox)) {
                    // Exclusão definitiva pede confirmação (o botão fica fácil de alcançar).
                    rc.confirm_dialog(rc.get_label('deletemessagesconfirm'), 'delete', function () {
                        removeRow(uid, 'delete', {});
                    });
                } else {
                    removeRow(uid, 'move', { _target_mbox: env.trash_mailbox });
                }
            }
            refresh(tr);
        }

        // Teclado: Tab a partir da lista entra nos botões da linha em foco.
        // A linha "armada" mantém os botões visíveis durante o Tab: o Roundcube
        // tira o foco da lista no mesmo Tab e, sem isso, eles sumiriam antes de
        // o navegador passar o foco para o primeiro botão.
        function disarm() {
            table.querySelectorAll('tr.triade-ra-armed').forEach(function (tr) { tr.classList.remove('triade-ra-armed'); });
            table.querySelectorAll('.triade-ra').forEach(function (b) { b.tabIndex = -1; });
        }

        function armFocusedRow() {
            disarm();
            var tr = table.querySelector('tbody tr.focused') || table.querySelector('tbody tr.selected');
            if (tr) {
                tr.classList.add('triade-ra-armed');
                refresh(tr);
                tr.querySelectorAll('.triade-ra:not([hidden])').forEach(function (b) { b.tabIndex = 0; });
            }
        }

        // Devolve o foco à lista (o Roundcube o põe na célula da linha em foco).
        function backToList() {
            var l = list();
            if (l) {
                l.focused = false; // o Roundcube já a deu como sem foco no Tab
                l.focus();
            }
        }

        function inBox(e) {
            return e.target.closest && e.target.closest('.triade-row-actions');
        }

        // Fase de captura na tabela: o clique nos botões não chega à linha
        // (não seleciona, não abre, não arrasta).
        ['mousedown', 'mouseup', 'dblclick', 'touchstart', 'touchend'].forEach(function (type) {
            table.addEventListener(type, function (e) {
                if (inBox(e)) {
                    e.stopPropagation();
                    if (type === 'mousedown') {
                        e.preventDefault(); // o foco fica na lista
                    }
                }
            }, true);
        });
        table.addEventListener('click', function (e) {
            var b = e.target.closest && e.target.closest('.triade-ra');
            if (b) {
                e.stopPropagation();
                e.preventDefault();
                act(b.getAttribute('data-action'), uidOf(b), b.closest('tr'));
            }
        }, true);
        // A linha em foco só mostra os botões enquanto se navega pelo teclado;
        // com o mouse, só a linha sob o ponteiro.
        ['mousedown', 'mousemove'].forEach(function (type) {
            table.addEventListener(type, function () { table.classList.remove('triade-kbd'); }, true);
        });
        table.addEventListener('focusout', function (e) {
            var to = e.relatedTarget;
            if (inBox(e) && !(to && to.closest && to.closest('.triade-row-actions'))) {
                disarm();
            }
        });
        table.addEventListener('keydown', function (e) {
            var b = e.target.closest && e.target.closest('.triade-ra');
            table.classList.add('triade-kbd');
            if (!b) {
                if (e.key === 'Tab' && !e.shiftKey) {
                    armFocusedRow();
                }
                return;
            }
            if (e.key === 'Tab') {
                return;
            }
            e.stopPropagation(); // a lista não reage a teclas dentro dos botões
            if (e.key === 'Escape') {
                e.preventDefault();
                backToList();
            } else if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                var tr = b.closest('tr');
                act(b.getAttribute('data-action'), uidOf(b), tr);
                // mark_message() devolve o foco à lista; quem usa o teclado continua
                // no botão. Se a linha saiu (arquivar/excluir), volta para a lista.
                if (tr.style.display !== 'none' && !b.hidden) {
                    tr.classList.add('triade-ra-armed');
                    b.tabIndex = 0;
                    b.focus();
                } else {
                    backToList();
                }
            }
        }, true);
        table.addEventListener('mouseover', function (e) {
            var tr = e.target.closest && e.target.closest('tbody tr');
            if (tr && tr !== table._triadeHover) {
                table._triadeHover = tr;
                refresh(tr);
            }
        });
        table.addEventListener('focusin', function (e) {
            if (inBox(e)) {
                refresh(e.target.closest('tr'));
            }
        });

        rc.addEventListener('insertrow', function (e) {
            build(e.row && e.row.obj);
        });
        table.querySelectorAll('tbody tr').forEach(build);
        document.documentElement.classList.add('triade-row-actions-on');
    }

    // Acessibilidade: nomes que faltam no markup do Elastic, sem editar o Elastic.
    // (Os papéis ARIA da barra e das listas ficam como estão: o Roundcube os usa
    // para fechar menus e navegar; ver tests/e2e/08-acessibilidade.spec.js.)
    function a11yNames() {
        // Setas "Opções de responder a todos/encaminhar": o texto existe, mas escondido.
        document.querySelectorAll('a.dropdown:not([aria-label])').forEach(function (a) {
            var text = (a.textContent || '').trim() || a.title || label('options');
            if (text) {
                a.setAttribute('aria-label', text);
            }
        });
        // Espaçador da barra: decorativo.
        document.querySelectorAll('.toolbar li.spacer[role="menuitem"]').forEach(function (li) {
            li.setAttribute('role', 'none');
        });
        // Escrever: campos de destinatário (o rótulo aponta para o textarea escondido)
        // e corpo da mensagem (rótulo só para leitor de tela, mas oculto).
        document.querySelectorAll('.recipient-input input:not([aria-label])').forEach(function (input) {
            var row = input.closest('.form-group');
            var lbl = row && row.querySelector('label');
            if (lbl && lbl.textContent.trim()) {
                input.setAttribute('aria-label', lbl.textContent.trim());
            }
        });
        var body = document.getElementById('composebody');
        var bodyLabel = document.querySelector('label[for="composebody"]');
        if (body && bodyLabel && !body.getAttribute('aria-label')) {
            body.setAttribute('aria-label', bodyLabel.textContent.trim());
        }
    }

    if (rc && rc.env && rc.env.task !== 'login') {
        rc.addEventListener('init', function () { window.setTimeout(a11yNames, 0); });
    }

    if (rc && rc.env && rc.env.task === 'mail' && document.getElementById('messagelist')) {
        emptyState(document.getElementById('messagelist'), function () { return rc.message_list; },
            ['triade_list_empty', 'triade_filter_empty', 'triade_search_empty', 'triade_search_empty_all']);
        hideNotices(['nomessagesfound', 'searchnomatch']);
        if (rc.env.triade && rc.env.triade.row_actions) {
            rowActions(document.getElementById('messagelist'));
        }
    }

    if (rc && rc.env && rc.env.task === 'addressbook' && document.getElementById('contacts-table')) {
        // A busca de contatos do core sempre percorre todos os catálogos.
        emptyState(document.getElementById('contacts-table'), function () { return rc.contact_list; },
            ['triade_contacts_empty', 'triade_contacts_filter_empty', 'triade_contacts_search_empty_all', 'triade_contacts_search_empty_all']);
        hideNotices(['nocontactsfound', 'contactsearchsuccessful']);
    }

    window.TRIADE = {
        version: '0.8.0',
        brand: brand,
        skin: rc && rc.env ? rc.env.skin : null
    };
})(window, document);
