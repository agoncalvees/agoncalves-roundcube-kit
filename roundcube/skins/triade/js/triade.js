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
        // Com username_domain configurado o servidor completa o domínio: "Usuário ou e-mail".
        var shortLogin = !!document.querySelector('.triade-desk[data-username-domain]');
        var userText = label(shortLogin ? 'triade_login_username_short' : 'triade_login_username');
        if (userLabel && userText) {
            userLabel.textContent = userText;
        }
        if (userInput) {
            userInput.setAttribute('autocomplete', 'username');
            if (!shortLogin) userInput.setAttribute('inputmode', 'email');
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


    // ------------------------------------------------------------------
    // Leitura "Folha" (templates/message.html): cabeçalho resumido, anexos em
    // miniatura e resposta rápida. Cabeçalho e resposta dependem do plugin
    // triade (rcmail.env.triade_msg); sem ele fica o cabeçalho do Elastic.
    // ------------------------------------------------------------------

    function el(tag, attrs, children) {
        var node = document.createElement(tag);
        Object.keys(attrs || {}).forEach(function (k) {
            if (k === 'text') node.textContent = attrs[k];
            else if (k === 'className') node.className = attrs[k];
            else node.setAttribute(k, attrs[k]);
        });
        (children || []).forEach(function (c) { if (c) node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
        return node;
    }

    function label(name, vars) {
        var text = rc.gettext(name);
        Object.keys(vars || {}).forEach(function (k) { text = text.split('$' + k).join(vars[k]); });
        return text;
    }

    function locale() {
        return String(rc.env.locale || document.documentElement.lang || 'pt_BR').replace('_', '-');
    }

    function initials(person) {
        var name = (person.name || '').replace(/["'(].*$/, '').trim();
        var words = name ? name.split(/\s+/).filter(function (w) { return /^\p{L}/u.test(w); }) : [];
        if (words.length >= 2) return (words[0][0] + words[words.length - 1][0]).toUpperCase();
        if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
        return (person.email || '?')[0].toUpperCase();
    }

    function when(ts) {
        var d = new Date(ts * 1000), now = new Date(), loc = locale();
        var sameYear = d.getFullYear() === now.getFullYear();
        var short = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short', year: sameYear ? undefined : 'numeric', hour: '2-digit', minute: '2-digit' }).format(d);
        var full = new Intl.DateTimeFormat(loc, { dateStyle: 'full', timeStyle: 'short' }).format(d);
        var rel = '';
        if (window.Intl && Intl.RelativeTimeFormat) {
            var rtf = new Intl.RelativeTimeFormat(loc, { numeric: 'auto' });
            var diff = (d - now) / 1000, abs = Math.abs(diff);
            if (abs < 3600) rel = rtf.format(Math.round(diff / 60), 'minute');
            else if (abs < 86400) rel = rtf.format(Math.round(diff / 3600), 'hour');
            else if (abs < 86400 * 45) rel = rtf.format(Math.round(diff / 86400), 'day');
        }
        return { short: short, full: full, rel: rel };
    }

    function readingHeader(msg) {
        var header = document.querySelector('#message-header > .header');
        var content = header && header.querySelector('.header-content');
        if (!content || !msg || !msg.from) return;
        document.documentElement.classList.add('triade-reading-on');

        // Avatar com iniciais no lugar da silhueta genérica (foto real do contato fica).
        // A foto começa apontando para o servidor e, sem foto, o onerror do Roundcube a troca
        // pela silhueta: por isso conferimos agora e de novo quando a imagem carregar/falhar.
        var photo = header.querySelector('img.contactphoto');
        function useInitials() {
            if (!photo || photo.hidden || !/contactpic\.svg$/.test(photo.getAttribute('src') || '')) return;
            photo.hidden = true;
            header.insertBefore(el('span', { className: 'triade-avatar', 'aria-hidden': 'true', text: initials(msg.from) }), photo);
        }
        if (photo) {
            photo.addEventListener('load', useInitials);
            photo.addEventListener('error', function () { window.setTimeout(useInitials, 0); });
            useInitials();
        }

        var summary = el('div', { className: 'triade-summary' });
        var nameLine = el('div', { className: 'triade-from' });
        var original = content.querySelector('.header-summary .adr');
        if (original) {
            nameLine.appendChild(original); // mantém o link do Roundcube (menu do endereço)
        } else {
            nameLine.appendChild(el('span', { className: 'triade-from-name', text: msg.from.name || msg.from.email }));
        }
        if (msg.from.name) nameLine.appendChild(el('span', { className: 'triade-from-addr', text: msg.from.email }));
        summary.appendChild(nameLine);

        var people = (msg.to || []).concat(msg.cc || []);
        if (people.length) {
            var me = people.filter(function (p) { return p.me; });
            var others = people.filter(function (p) { return !p.me; }).map(function (p) { return p.name || p.email; });
            var shown = (me.length ? [label('triade.you')] : []).concat(others).slice(0, 2);
            var rest = people.length - shown.length;
            var line = el('div', { className: 'triade-to' });
            line.appendChild(document.createTextNode(label('triade.to_people', { list: shown.join(', ') }) + (rest > 0 ? ' ' : ' · ')));
            var toggle = el('button', { type: 'button', className: 'triade-recips-toggle', 'aria-expanded': 'false', title: label('triade.show_all_recipients') });
            var sync = function () {
                var open = content.classList.contains('details-view');
                toggle.setAttribute('aria-expanded', String(open));
                toggle.textContent = open ? label('triade.hide_recipients') : (rest > 0 ? label('triade.and_more', { n: rest }) : label('details').toLowerCase());
            };
            toggle.addEventListener('click', function () { window.UI && UI.headers_show(true); sync(); });
            new MutationObserver(sync).observe(content, { attributes: true, attributeFilter: ['class'] });
            sync();
            line.appendChild(toggle);
            summary.appendChild(line);
        }
        content.insertBefore(summary, content.firstChild);

        if (msg.timestamp) {
            var w = when(msg.timestamp);
            var tools = header.querySelector('.triade-msg-tools');
            var time = el('time', { className: 'triade-when', datetime: new Date(msg.timestamp * 1000).toISOString(), title: w.full },
                [w.short, w.rel ? el('span', { className: 'triade-when-rel', text: ' · ' + w.rel }) : null]);
            tools.insertBefore(time, tools.firstChild);
        }
    }

    var KINDS = {
        pdf: 'pdf', csv: 'sheet', xls: 'sheet', xlsx: 'sheet', ods: 'sheet',
        doc: 'doc', docx: 'doc', odt: 'doc', rtf: 'doc', txt: 'doc', md: 'doc',
        ppt: 'slides', pptx: 'slides', odp: 'slides',
        zip: 'archive', rar: 'archive', gz: 'archive', '7z': 'archive', tar: 'archive',
        ics: 'calendar', vcf: 'contact', eml: 'mail'
    };

    function readingAttachments() {
        var list = document.getElementById('attachment-list');
        var items = list ? list.querySelectorAll(':scope > li') : [];
        if (!items.length) return;
        var col = list.closest('.leftcol');
        col.classList.add('triade-att-on');
        document.documentElement.classList.add('triade-att-tiles');
        col.insertBefore(el('div', { className: 'triade-att-head', text: items.length === 1 ? label('triade_att_one') : label('triade_att_many', { n: items.length }) }), list);

        items.forEach(function (li) {
            var link = li.querySelector('a.filename');
            var part = (li.id || '').replace(/^attach/, '');
            if (!link || !part) return;
            var name = (li.querySelector('.attachment-name') || link).textContent.trim();
            var size = li.querySelector('.attachment-size');
            if (size) size.textContent = size.textContent.replace(/^\s*\(\s*~?\s*|\s*\)\s*$/g, '');
            var ext = (name.match(/\.([a-z0-9]{1,5})$/i) || [, ''])[1].toLowerCase();
            var mime = (rc.env.attachments || {})[part] || '';
            var isImage = /^image\//.test(mime) || li.classList.contains('image');
            var canView = isImage || (rc.env.mimetypes || []).indexOf(mime) >= 0;
            var prev = el('span', { className: 'triade-att-prev', 'aria-hidden': 'true' });
            if (isImage) {
                prev.appendChild(el('img', { src: link.href + '&_thumb=1', alt: '', loading: 'lazy' }));
            } else {
                prev.appendChild(el('span', { className: 'triade-ftype triade-ftype-' + (KINDS[ext] || 'other'), text: (ext || '?').slice(0, 4).toUpperCase() }));
            }
            var over = el('span', { className: 'triade-att-over' });
            if (canView) {
                var view = el('button', { type: 'button', className: 'triade-att-act triade-att-view', text: label('triade_att_view'), 'aria-label': label('triade_att_view') + ': ' + name });
                view.addEventListener('click', function () { rc.command('load-attachment', part, link); });
                over.appendChild(view);
            }
            var dl = el('button', { type: 'button', className: 'triade-att-act triade-att-dl', text: label('triade_att_download'), 'aria-label': label('triade_att_download') + ': ' + name });
            dl.addEventListener('click', function () { rc.command('download-attachment', part, link); });
            over.appendChild(dl);
            li.insertBefore(over, li.firstChild);
            li.insertBefore(prev, li.firstChild);
            li.classList.add('triade-att');
        });
    }

    var QR_DELAY = 5;

    function quickReply(msg) {
        var sheet = document.querySelector('.triade-sheet');
        if (!sheet || !msg || !msg.quick_reply || !(rc.env.triade && rc.env.triade.features && rc.env.triade.features.quick_reply)) return;
        var key = 'triade_qr:' + rc.env.mailbox + ':' + rc.env.uid;
        var store = window.sessionStorage;
        var fromName = msg.from.name || msg.from.email;
        var everyone = (msg.to || []).concat(msg.cc || []).concat([msg.from]).filter(function (p) { return !p.me; })
            .map(function (p) { return p.name || p.email; })
            .filter(function (v, i, a) { return a.indexOf(v) === i; });
        var all = false, timer = null, left = 0;

        var openBtn = el('button', { type: 'button', className: 'triade-qr-open', text: label('triade.qr_placeholder', { name: fromName }) });
        var allBtn = msg.reply_all ? el('button', { type: 'button', className: 'btn btn-secondary triade-qr-all', text: label('triade.qr_all'), title: label('triade.qr_all_title') }) : null;
        var fwdBtn = el('button', { type: 'button', className: 'btn btn-secondary triade-qr-fwd', text: label('triade.qr_forward') });
        var row = el('div', { className: 'triade-qr-row' }, [openBtn, allBtn, fwdBtn]);

        var toLine = el('span', { className: 'triade-qr-to-list' });
        var full = el('button', { type: 'button', className: 'triade-qr-full', text: label('triade.qr_full') });
        var ta = el('textarea', { 'aria-label': label('triade.qr_text'), rows: '4' });
        var discard = el('button', { type: 'button', className: 'btn btn-secondary triade-qr-discard', text: label('triade.qr_discard') });
        var send = el('button', { type: 'submit', className: 'btn btn-primary triade-qr-send', text: label('triade.qr_send') });
        // Anexos: botão + arrastar e soltar; a lista mostra nome, tamanho e remover.
        var files = [];
        var fileInput = el('input', { type: 'file', multiple: 'multiple', className: 'triade-qr-file-input', tabindex: '-1', 'aria-hidden': 'true' });
        var attach = el('button', { type: 'button', className: 'btn btn-secondary triade-qr-attach', text: label('triade.qr_attach'), title: label('triade.qr_attach_title') });
        var fileList = el('ul', { className: 'triade-qr-files', 'aria-label': label('triade.qr_files'), hidden: 'hidden' });
        var box = el('form', { className: 'triade-qr-box', hidden: 'hidden' }, [
            el('div', { className: 'triade-qr-to' }, [toLine, ' · ', full]),
            ta,
            fileList,
            fileInput,
            el('div', { className: 'triade-qr-actions' }, [
                el('span', { className: 'triade-qr-tools' }, [attach, el('span', { className: 'triade-qr-hint', text: label('triade.qr_hint') })]),
                el('span', { className: 'triade-qr-buttons' }, [discard, send])
            ])
        ]);
        var status = el('div', { className: 'triade-qr-status', role: 'status', 'aria-live': 'polite' });
        var section = el('section', { className: 'triade-qr', 'aria-label': label('triade.qr_region') }, [row, box, status]);
        sheet.appendChild(section);

        function setState(state) { section.setAttribute('data-state', state); }
        // Tamanho legível no idioma do usuário (o JS do Roundcube 1.6 não tem show_bytes).
        function bytes(n) {
            var units = ['B', 'KB', 'MB', 'GB'], i = 0;
            while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
            var lang = (rc.env.locale || 'pt_BR').replace('_', '-');
            return new Intl.NumberFormat(lang, { maximumFractionDigits: i && n < 10 ? 1 : 0 }).format(n) + ' ' + units[i];
        }
        function renderFiles() {
            fileList.textContent = '';
            files.forEach(function (f, i) {
                var remove = el('button', { type: 'button', className: 'triade-qr-file-remove', 'aria-label': label('triade.qr_remove_file', { name: f.name }), title: label('triade.qr_remove_file', { name: f.name }) });
                remove.addEventListener('click', function () {
                    files.splice(i, 1); renderFiles();
                    (fileList.querySelector('.triade-qr-file-remove') || attach).focus();
                });
                fileList.appendChild(el('li', { className: 'triade-qr-file' }, [
                    el('span', { className: 'triade-qr-file-name', text: f.name, title: f.name }),
                    el('span', { className: 'triade-qr-file-size', text: bytes(f.size) }),
                    remove
                ]));
            });
            fileList.hidden = !files.length;
        }
        // Limites efetivos do servidor (plugin triade: upload_max_filesize, post_max_size,
        // max_message_size e max_file_uploads). O servidor confere de novo com o corpo real.
        function addFiles(list) {
            var lim = (rc.env.triade && rc.env.triade.upload) || {};
            var total = files.reduce(function (s, f) { return s + f.size; }, 0);
            var problem = '';
            Array.prototype.forEach.call(list || [], function (f) {
                if (files.some(function (g) { return g.name === f.name && g.size === f.size; })) return;
                if (lim.file && f.size > lim.file) {
                    problem = label('triade.qr_file_too_big', { name: f.name, size: bytes(lim.file) }); return;
                }
                if (lim.count && files.length >= lim.count) {
                    problem = label('triade.qr_too_many', { n: lim.count }); return;
                }
                if (lim.total && total + f.size > lim.total) {
                    problem = label('triade.qr_too_big', { size: bytes(lim.total) }); return;
                }
                total += f.size; files.push(f);
            });
            renderFiles();
            status.textContent = problem;
        }
        function clearFiles() { files = []; renderFiles(); }
        function open(replyAll) {
            all = !!replyAll;
            toLine.textContent = label('triade.qr_to', { list: all ? everyone.join(', ') : fromName });
            row.hidden = true; box.hidden = false; status.textContent = '';
            setState('open');
            ta.focus();
        }
        function close() {
            box.hidden = true; row.hidden = false; ta.value = ''; store && store.removeItem(key);
            clearFiles();
            setState('idle');
        }
        function cancelPending() {
            window.clearInterval(timer); timer = null;
            ta.disabled = send.disabled = discard.disabled = attach.disabled = false;
            status.textContent = '';
            setState('open');
            ta.focus();
        }
        function post() {
            window.clearInterval(timer); timer = null;
            setState('sending');
            status.textContent = rc.gettext('sendingmessage');
            // multipart (FormData) para levar os anexos; a resposta é tratada pelo Roundcube como um POST comum.
            var lock = rc.set_busy(true, 'sendingmessage');
            var fd = new FormData();
            fd.append('_uid', rc.env.uid);
            fd.append('_mbox', rc.env.mailbox);
            fd.append('_text', ta.value);
            fd.append('_all', all ? '1' : '');
            fd.append('_remote', '1');
            fd.append('_unlock', lock);
            files.forEach(function (f) { fd.append('_files[]', f, f.name); });
            fd.append('_files_count', String(files.length)); // o PHP descarta, sem avisar, o que passar de max_file_uploads
            window.jQuery.ajax({
                type: 'POST', url: rc.url('plugin.triade-quick-reply'), data: fd,
                processData: false, contentType: false, dataType: 'json',
                headers: { 'X-Roundcube-Request': rc.env.request_token },
                success: function (response) { rc.http_response(response); },
                error: function (xhr, status, err) {
                    rc.http_error(xhr, status, err, lock, 'plugin.triade-quick-reply');
                    rc.triggerEvent('plugin.triade_qr_failed', {});
                }
            });
        }
        function submit() {
            if (!ta.value.trim()) { status.textContent = label('triade.qr_empty'); ta.focus(); return; }
            ta.disabled = send.disabled = discard.disabled = attach.disabled = true;
            setState('pending');
            left = QR_DELAY;
            var undo = el('button', { type: 'button', className: 'triade-qr-undo', text: label('triade.qr_undo') });
            undo.addEventListener('click', cancelPending);
            var count = el('span', { text: label('triade.qr_sending', { s: left }) });
            status.textContent = '';
            status.appendChild(count); status.appendChild(document.createTextNode(' ')); status.appendChild(undo);
            undo.focus();
            timer = window.setInterval(function () {
                left -= 1;
                if (left <= 0) post(); else count.textContent = label('triade.qr_sending', { s: left });
            }, 1000);
        }

        openBtn.addEventListener('click', function () { open(false); });
        allBtn && allBtn.addEventListener('click', function () { open(true); });
        fwdBtn.addEventListener('click', function () { rc.command('forward'); });
        discard.addEventListener('click', close);
        attach.addEventListener('click', function () { fileInput.click(); });
        fileInput.addEventListener('change', function () { addFiles(fileInput.files); fileInput.value = ''; attach.focus(); });
        // Arrastar arquivos para a caixa de resposta.
        var dragDepth = 0;
        box.addEventListener('dragenter', function (e) {
            if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') < 0) return;
            e.preventDefault(); dragDepth++; box.classList.add('is-dragging');
        });
        box.addEventListener('dragover', function (e) { if (box.classList.contains('is-dragging')) e.preventDefault(); });
        box.addEventListener('dragleave', function () { if (--dragDepth <= 0) { dragDepth = 0; box.classList.remove('is-dragging'); } });
        box.addEventListener('drop', function (e) {
            if (!box.classList.contains('is-dragging')) return;
            e.preventDefault(); dragDepth = 0; box.classList.remove('is-dragging');
            if (!ta.disabled) addFiles(e.dataTransfer.files);
        });
        box.addEventListener('submit', function (e) { e.preventDefault(); submit(); });
        function openFull() {
            store && store.setItem('triade_qr_handoff', JSON.stringify({ at: Date.now(), text: ta.value }));
            store && store.removeItem(key);
            rc.command(all ? 'reply-all' : 'reply');
        }
        full.addEventListener('click', function () {
            if (!files.length) { openFull(); return; }
            // O texto vai para o editor completo, mas os arquivos não: avisa antes de sair.
            var go = el('button', { type: 'button', className: 'triade-qr-undo', text: label('triade.qr_full_anyway') });
            var stay = el('button', { type: 'button', className: 'triade-qr-full', text: label('triade.qr_full_stay') });
            go.addEventListener('click', openFull);
            stay.addEventListener('click', function () { status.textContent = ''; ta.focus(); });
            status.textContent = '';
            status.appendChild(el('span', { text: files.length === 1 ? label('triade.qr_full_file') : label('triade.qr_full_files', { n: files.length }) }));
            status.appendChild(document.createTextNode(' '));
            status.appendChild(go);
            status.appendChild(document.createTextNode(' · '));
            status.appendChild(stay);
            go.focus();
        });
        ta.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); }
            else if (e.key === 'Escape' && !ta.value.trim()) { e.preventDefault(); close(); openBtn.focus(); }
        });
        // Rascunho da sessão: trocar de mensagem não perde o que foi escrito.
        ta.addEventListener('input', function () { store && store.setItem(key, JSON.stringify({ text: ta.value, all: all })); });
        var saved = store && store.getItem(key);
        if (saved) {
            try { saved = JSON.parse(saved); open(saved.all); ta.value = saved.text || ''; } catch (e) { store.removeItem(key); }
        } else {
            setState('idle');
        }

        rc.addEventListener('plugin.triade_qr_sent', function () {
            store && store.removeItem(key);
            box.hidden = true; ta.value = ''; ta.disabled = send.disabled = discard.disabled = attach.disabled = false;
            clearFiles();
            setState('sent');
            status.textContent = label('triade.qr_sent', { list: all ? everyone.join(', ') : fromName });
            row.hidden = false;
            try {
                if (window.parent !== window && parent.rcmail && parent.rcmail.message_list && parent.rcmail.set_message) {
                    parent.rcmail.set_message(rc.env.uid, 'replied', true);
                }
            } catch (e) { /* outra origem */ }
        });
        rc.addEventListener('plugin.triade_qr_failed', function () {
            ta.disabled = send.disabled = discard.disabled = attach.disabled = false;
            setState('open');
            status.textContent = label('triade.qr_failed');
            ta.focus();
        });
    }

    // Escrever aberto por "abrir editor completo": leva o texto já digitado.
    function quickReplyHandoff() {
        var store = window.sessionStorage, raw = store && store.getItem('triade_qr_handoff');
        if (!raw) return;
        var data;
        try { data = JSON.parse(raw); } catch (e) { store.removeItem('triade_qr_handoff'); return; }
        // O Roundcube redireciona o Escrever para ?_id=...: vale o pedido recente (1 min).
        store.removeItem('triade_qr_handoff');
        if (!data.at || Date.now() - data.at > 60000) return;
        var tries = 0;
        (function put() {
            var ready = rc.editor && (rc.editor.editor || document.getElementById('composebody'));
            if (ready && (!rc.editor.is_html() || rc.editor.editor)) {
                rc.editor.replace({ text: data.text });
            } else if (tries++ < 30) {
                window.setTimeout(put, 100);
            }
        })();
    }

    if (rc && rc.env && rc.env.task !== 'login') {
        rc.addEventListener('init', function () { window.setTimeout(a11yNames, 0); });
    }

    if (rc && rc.env && rc.env.task === 'mail' && document.querySelector('.triade-reading')) {
        rc.addEventListener('init', function () {
            readingHeader(rc.env.triade_msg);
            readingAttachments();
            quickReply(rc.env.triade_msg);
        });
    }

    if (rc && rc.env && rc.env.task === 'mail' && rc.env.action === 'compose') {
        rc.addEventListener('init', function () { window.setTimeout(quickReplyHandoff, 0); });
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
        version: '0.9.0',
        brand: brand,
        skin: rc && rc.env ? rc.env.skin : null
    };
})(window, document);
