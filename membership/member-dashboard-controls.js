
/* Bright Light Church — Member Management Dashboard Controls */

(() => {
    'use strict';

    function init() {

        const byId = id => document.getElementById(id);

        const dashboard = byId('dashboard');
        const filter = byId('filter');
        const search = byId('search');
        const form = byId('addForm');

        if (
            !dashboard ||
            !filter ||
            !search ||
            !form ||
            byId('blcMemberDashboardActions')
        ) return;

        const panel = form.closest('section.panel');

        const definitions = [
            ['total', 'all', 'View all profiles'],
            ['pending', 'pending', 'View pending review'],
            ['active', 'active', 'View active members']
        ];

        const summary = definitions.map(
            ([id, value, label]) => ({
                count: byId(id),
                value,
                label,
                card: byId(id)?.closest('.panel')
            })
        );

        // Preserve the original page if the markup differs.

        if (
            !panel ||
            panel === dashboard ||
            !dashboard.contains(panel) ||
            summary.some(s =>
                !s.card ||
                !dashboard.contains(s.card) ||
                s.card.contains(form) ||
                !Array.from(filter.options).some(
                    o => o.value === s.value
                )
            ) ||
            new Set(
                summary.map(s => s.card)
            ).size !== summary.length
        ) {
            console.warn(
                'Member dashboard controls: expected markup not found.'
            );
            return;
        }

        const cards = [];

        const motion = () =>
            window.matchMedia(
                '(prefers-reduced-motion: reduce)'
            ).matches ? 'auto' : 'smooth';

        // ==========================================
        // SUMMARY CARD SELECTION
        // ==========================================

        function sync() {

            for (const item of cards) {

                const selected =
                    filter.value === item.value;

                item.button.setAttribute(
                    'aria-pressed',
                    String(selected)
                );

                item.card.classList.toggle(
                    'blc-summary-selected',
                    selected
                );

            }

        }

        function applyCategory(value) {

            search.value = '';
            filter.value = value;

            const all = byId('memberAlphabetNav')
                ?.querySelector(
                    'button[data-letter="All"]'
                );

            if (
                all &&
                all.getAttribute('aria-pressed') !== 'true'
            ) {
                all.click();
            }

            filter.dispatchEvent(
                new Event('change', {
                    bubbles: true
                })
            );

            sync();

            search.scrollIntoView({
                behavior: motion(),
                block: 'center'
            });

        }

        // ==========================================
        // CLICKABLE SUMMARY FILTERS
        // ==========================================

        for (const item of summary) {

            item.card.classList.add(
                'blc-summary-card'
            );

            const button =
                document.createElement('button');

            button.type = 'button';

            button.className =
                'blc-summary-filter';

            button.textContent =
                item.label + ' →';

            button.setAttribute(
                'aria-label',
                item.label
            );

            button.addEventListener(
                'click',
                () => applyCategory(item.value)
            );

            item.card.append(button);

            cards.push({
                ...item,
                button
            });

        }

        filter.addEventListener('change', sync);

        sync();

        // ==========================================
        // COLLAPSIBLE ADD MEMBER FORM
        // ==========================================

        panel.classList.add(
            'blc-add-member-panel'
        );

        if (!panel.id) {
            panel.id = 'blcAddMemberPanel';
        }

        const toolbar =
            document.createElement('div');

        toolbar.id =
            'blcMemberDashboardActions';

        const note =
            document.createElement('div');

        const title =
            document.createElement('strong');

        title.textContent =
            'Member directory';

        const description =
            document.createElement('small');

        description.textContent =
            'Select a summary card to filter records, ' +
            'or add a new member.';

        note.append(
            title,
            description
        );

        const toggle =
            document.createElement('button');

        toggle.type = 'button';

        toggle.className =
            'blc-add-member-toggle';

        toggle.setAttribute(
            'aria-controls',
            panel.id
        );

        toolbar.append(
            note,
            toggle
        );

        panel.before(toolbar);

        // ==========================================
        // CLOSE FORM BUTTON
        // ==========================================

        const bottomClose =
            document.createElement('button');

        bottomClose.type = 'button';

        bottomClose.className =
            'blc-add-member-close';

        bottomClose.textContent =
            'Close form';

        form.append(bottomClose);

        function setOpen(
            open,
            moveFocus = false
        ) {

            panel.hidden = !open;

            toggle.setAttribute(
                'aria-expanded',
                String(open)
            );

            toggle.textContent = open
                ? '− Close Add Member'
                : '+ Add Member';

            if (moveFocus) {

                if (open) {

                    panel.scrollIntoView({
                        behavior: motion(),
                        block: 'start'
                    });

                    form.elements
                        .namedItem('first_name')
                        ?.focus({
                            preventScroll: true
                        });

                } else {

                    toggle.focus({
                        preventScroll: true
                    });

                }

            }

        }

        // Hide the registration form by default.

        setOpen(false);

        toggle.addEventListener(
            'click',
            () => setOpen(panel.hidden, true)
        );

        bottomClose.addEventListener(
            'click',
            () => setOpen(false, true)
        );

        // ==========================================
        // PRESERVE ADD HOUSEHOLD MEMBER FUNCTION
        // ==========================================

        form.addEventListener('reset', () => {

            if (
                panel.hidden &&
                !dashboard.hidden &&
                !dashboard.classList.contains('hidden')
            ) {

                setOpen(true);

            }

        });

        // ==========================================
        // COLLAPSE FORM UPON SIGN OUT
        // ==========================================

        new MutationObserver(() => {

            if (
                dashboard.hidden ||
                dashboard.classList.contains('hidden')
            ) {

                setOpen(false);

            }

        }).observe(dashboard, {

            attributes: true,

            attributeFilter: [
                'class',
                'hidden'
            ]

        });

    }

    // ==========================================
    // INITIALIZE DASHBOARD CONTROLS
    // ==========================================

    if (document.readyState === 'loading') {

        document.addEventListener(
            'DOMContentLoaded',
            init,
            { once: true }
        );

    } else {

        init();

    }

})();
