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

    window.TRIADE = {
        version: '0.1.0',
        brand: brand,
        skin: window.rcmail && window.rcmail.env ? window.rcmail.env.skin : null
    };
})(window, document);
