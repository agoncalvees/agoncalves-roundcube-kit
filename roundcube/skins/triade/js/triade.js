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

    // Parede de marca: o nome ocupa a largura da parede como um letreiro,
    // qualquer que seja o tamanho do nome do cliente.
    function fitWallMark() {
        var wall = document.querySelector('.triade-wall');
        var mark = document.querySelector('.triade-wall-mark');

        if (!wall || !mark) {
            return;
        }

        mark.style.fontSize = '';
        mark.classList.remove('is-fitted');

        // No celular a parede vira faixa (display: contents) e o CSS decide o tamanho.
        if (window.getComputedStyle(wall).display === 'contents') {
            return;
        }

        var cs = window.getComputedStyle(wall);
        var available = wall.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        var base = parseFloat(window.getComputedStyle(mark).fontSize);
        var width = mark.getBoundingClientRect().width;

        if (!available || !width) {
            return;
        }

        var size = Math.min(base * (available * 0.9) / width, 160, wall.clientHeight * 0.3);

        if (size >= 48) {
            mark.style.fontSize = size + 'px';
            mark.classList.add('is-fitted');
        }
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

        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(fitWallMark);
        }
        fitWallMark();

        if (window.ResizeObserver) {
            var wall = document.querySelector('.triade-wall');
            var lastWidth = 0;
            if (wall) {
                // Só a largura importa; ignorar mudanças de altura evita laço de ajuste.
                new window.ResizeObserver(function () {
                    if (wall.clientWidth !== lastWidth) {
                        lastWidth = wall.clientWidth;
                        fitWallMark();
                    }
                }).observe(wall);
            }
        }
    }

    window.TRIADE = {
        version: '0.3.0',
        brand: brand,
        skin: rc && rc.env ? rc.env.skin : null
    };
})(window, document);
