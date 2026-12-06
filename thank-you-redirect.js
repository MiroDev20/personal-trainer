(function () {
    'use strict';

    document.addEventListener('submit', function (event) {
        const form = event.target;

        if (event.defaultPrevented
            || !form.matches('form[action^="https://formsubmit.co/"]')
            || !['http:', 'https:'].includes(window.location.protocol)) {
            return;
        }

        let next = form.querySelector('input[name="_next"]');

        if (!next) {
            next = document.createElement('input');
            next.type = 'hidden';
            next.name = '_next';
            form.append(next);
        }

        next.value = new URL('thank-you.html', window.location.href).href;
    });
}());
