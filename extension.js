import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import {QuickMenuToggle, SystemIndicator} from 'resource:///org/gnome/shell/ui/quickSettings.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const UUID = 'screen-timeout@zorin.local';
const SESSION_SCHEMA = 'org.gnome.desktop.session';
const SCREENSAVER_SCHEMA = 'org.gnome.desktop.screensaver';
const POWER_SCHEMA = 'org.gnome.settings-daemon.plugins.power';
const OWN_SCHEMA = 'org.gnome.shell.extensions.screen-timeout';

const locale = (GLib.getenv('LC_ALL') ||
    GLib.getenv('LC_MESSAGES') ||
    GLib.getenv('LANG') ||
    'es').toLowerCase();
const isSpanish = locale.startsWith('es');

const text = isSpanish
    ? {
        title: 'Apagado pantalla',
        header: 'Apagado de pantalla',
        headerSubtitle: 'Inactividad antes de apagar',
        never: 'Nunca',
        neverOption: 'Nunca (Desactivado)',
        hour: 'hora',
        hours: 'horas',
        minutes: 'min',
        time: 'Tiempo',
        custom: 'Ajuste personalizado',
        timeLabel: 'Tiempo',
        customLabel: 'Personalizado',
        subtractHour: 'Restar 1 hora',
        subtract30: 'Restar 30 minutos',
        subtract15: 'Restar 15 minutos',
        add15: 'Sumar 15 minutos',
        add30: 'Sumar 30 minutos',
        addHour: 'Sumar 1 hora',
        lock: 'Bloquear al apagar',
        screenOnly: 'Solo apagar pantalla',
        lockAction: 'Apagar y bloquear',
        hibernate: 'Hibernar',
        preset: {
            900: '15 minutos',
            1800: '30 minutos',
            2700: '45 minutos',
            3600: '1 hora',
            5400: '1 hora 30 minutos',
            7200: '2 horas',
            10800: '3 horas',
            14400: '4 horas',
            18000: '5 horas',
            21600: '6 horas',
            28800: '8 horas',
            43200: '12 horas',
            64800: '18 horas',
            86400: '24 horas',
        },
    }
    : {
        title: 'Screen timeout',
        header: 'Screen timeout',
        headerSubtitle: 'Inactivity before turning off',
        never: 'Never',
        neverOption: 'Never (Disabled)',
        hour: 'hour',
        hours: 'hours',
        minutes: 'min',
        time: 'Time',
        custom: 'Custom setting',
        timeLabel: 'Time',
        customLabel: 'Custom',
        subtractHour: 'Subtract 1 hour',
        subtract30: 'Subtract 30 minutes',
        subtract15: 'Subtract 15 minutes',
        add15: 'Add 15 minutes',
        add30: 'Add 30 minutes',
        addHour: 'Add 1 hour',
        lock: 'Lock when turning off',
        screenOnly: 'Screen only',
        lockAction: 'Turn off and lock',
        hibernate: 'Hibernate',
        preset: {
            900: '15 minutes',
            1800: '30 minutes',
            2700: '45 minutes',
            3600: '1 hour',
            5400: '1 hour 30 minutes',
            7200: '2 hours',
            10800: '3 hours',
            14400: '4 hours',
            18000: '5 hours',
            21600: '6 hours',
            28800: '8 hours',
            43200: '12 hours',
            64800: '18 hours',
            86400: '24 hours',
        },
    };

// Convierte la configuración regional detectada en texto bilingüe.
// Convierte segundos en el texto mostrado junto al control.
function formatIdleDelay(seconds) {
    if (seconds <= 0)
        return text.never;

    if (seconds % 3600 === 0) {
        const hours = seconds / 3600;
        return `${hours} ${hours === 1 ? text.hour : text.hours}`;
    }

    const minutes = seconds / 60;
    return `${minutes} ${text.minutes}`;
}

export const ScreenTimeoutToggle = GObject.registerClass(
class ScreenTimeoutToggle extends QuickMenuToggle {
    _init() {
        super._init({
            title: text.title,
            subtitle: text.never,
            iconName: 'preferences-desktop-screensaver-symbolic',
        });

        this._sessionSettings = new Gio.Settings({schema_id: SESSION_SCHEMA});
        this._screensaverSettings = new Gio.Settings({schema_id: SCREENSAVER_SCHEMA});
        this._powerSettings = new Gio.Settings({schema_id: POWER_SCHEMA});
        this._ownSettings = new Gio.Settings({schema_id: OWN_SCHEMA});
        this._lastConfiguredDelay =
            this._ownSettings.get_uint('last-delay') || 7200;
        this._idleSignalId = 0;
        this._lockSignalId = 0;
        this._powerSignalIds = [];
        this._optionItems = new Map();
        this._actionItems = new Map();
        this._lastActionMode =
            this._ownSettings.get_string('action-mode') || 'screen';

        this.menu.setHeader(
            'preferences-desktop-screensaver-symbolic',
            text.header,
            text.headerSubtitle);

        this._timeItem = new PopupMenu.PopupSubMenuMenuItem(text.time);
        this.menu.addMenuItem(this._timeItem);

        const presetOptions = [
            [text.preset[900], 900],
            [text.preset[1800], 1800],
            [text.preset[2700], 2700],
            [text.preset[3600], 3600],
            [text.preset[5400], 5400],
            [text.preset[7200], 7200],
            [text.preset[10800], 10800],
            [text.preset[14400], 14400],
            [text.neverOption, 0],
        ];

        for (const [label, seconds] of presetOptions) {
            const item = new PopupMenu.PopupMenuItem(label);
            item.connect('activate', () => this._setIdleDelay(seconds));
            this._timeItem.menu.addMenuItem(item);
            this._optionItems.set(seconds, item);
        }

        this._customItem = new PopupMenu.PopupSubMenuMenuItem(text.custom);
        this.menu.addMenuItem(this._customItem);

        const adjustOptions = [
            [text.subtractHour, -3600],
            [text.subtract15, -900],
            [text.subtract30, -1800],
            [text.add30, 1800],
            [text.add15, 900],
            [text.addHour, 3600],
        ];

        for (const [label, adjustment] of adjustOptions) {
            const item = new PopupMenu.PopupMenuItem(label);
            item.connect('activate', () => this._adjustIdleDelay(adjustment));
            this._customItem.menu.addMenuItem(item);
        }

        this._customItem.menu.addMenuItem(
            new PopupMenu.PopupSeparatorMenuItem());

        const extendedOptions = [
            [text.preset[18000], 18000],
            [text.preset[21600], 21600],
            [text.preset[28800], 28800],
            [text.preset[43200], 43200],
            [text.preset[64800], 64800],
            [text.preset[86400], 86400],
        ];

        for (const [label, seconds] of extendedOptions) {
            const item = new PopupMenu.PopupMenuItem(label);
            item.connect('activate', () => this._setIdleDelay(seconds));
            this._customItem.menu.addMenuItem(item);
        }

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        // Interruptor nativo conservado por compatibilidad y sincronizado con
        // la configuración de bloqueo del sistema.
        this._lockItem = new PopupMenu.PopupSwitchMenuItem(
            text.lock,
            this._screensaverSettings.get_boolean('lock-enabled'));
        this._lockItem.connect('toggled', (_item, active) => {
            if (active)
                this._setActionMode('lock');
            else
                this._setActionMode('screen');
        });
        this.menu.addMenuItem(this._lockItem);

        // Acciones disponibles después del tiempo de inactividad elegido.
        const actions = [
            [text.screenOnly, 'screen'],
            [text.lockAction, 'lock'],
            [text.hibernate, 'hibernate'],
        ];

        for (const [label, mode] of actions) {
            const item = new PopupMenu.PopupMenuItem(label);
            item.connect('activate', () => this._setActionMode(mode));
            this.menu.addMenuItem(item);
            this._actionItems.set(mode, item);
        }

        // La píldora principal alterna el apagado sin abrir el menú.
        this.connect('clicked', () => this._toggleIdleDelay());

        this._idleSignalId = this._sessionSettings.connect(
            'changed::idle-delay',
            () => this._syncIdleDelay());
        this._lockSignalId = this._screensaverSettings.connect(
            'changed::lock-enabled',
            () => this._syncLockSetting());

        for (const key of [
            'sleep-inactive-ac-timeout',
            'sleep-inactive-ac-type',
            'sleep-inactive-battery-timeout',
            'sleep-inactive-battery-type',
        ]) {
            this._powerSignalIds.push(
                this._powerSettings.connect(
                    `changed::${key}`,
                    () => this._syncActionMode()));
        }

        this._syncIdleDelay();
        this._syncLockSetting();
        this._syncActionMode();
    }

    _adjustIdleDelay(adjustment) {
        const current = this._sessionSettings.get_uint('idle-delay');
        const next = Math.max(900, Math.min(86400, current + adjustment));
        this._setIdleDelay(next);
    }

    _toggleIdleDelay() {
        const current = this._sessionSettings.get_uint('idle-delay');
        if (current > 0)
            this._setIdleDelay(0);
        else
            this._setIdleDelay(this._lastConfiguredDelay);
    }

    _setIdleDelay(seconds) {
        if (seconds > 0)
            this._lastConfiguredDelay = seconds;
        if (seconds > 0)
            this._ownSettings.set_uint('last-delay', seconds);
        this._sessionSettings.set_uint('idle-delay', seconds);

        // Si la acción seleccionada es hibernar, ambas fuentes de energía usan
        // el mismo tiempo para mantener el comportamiento coherente.
        if (this._lastActionMode === 'hibernate' && seconds > 0)
            this._setHibernateDelay(seconds);
        else if (seconds === 0 && this._lastActionMode === 'hibernate')
            this._setPowerType('nothing');

        this._syncIdleDelay();
    }

    _syncIdleDelay() {
        const seconds = this._sessionSettings.get_uint('idle-delay');
        if (seconds > 0) {
            this._lastConfiguredDelay = seconds;
            this._ownSettings.set_uint('last-delay', seconds);
        }

        this.checked = seconds > 0;
        this.subtitle = formatIdleDelay(seconds);
        this._timeItem.label.set_text(
            `${text.timeLabel}: ${formatIdleDelay(seconds)}`);
        this._customItem.label.set_text(
            seconds > 0
                ? `${text.customLabel}: ${formatIdleDelay(seconds)}`
                : `${text.customLabel}: ${text.never}`);

        for (const [optionSeconds, item] of this._optionItems) {
            item.setOrnament(
                optionSeconds === seconds
                    ? PopupMenu.Ornament.CHECK
                    : PopupMenu.Ornament.NONE);
        }
    }

    _syncLockSetting() {
        if (this._lockItem === null)
            return;

        const enabled = this._screensaverSettings.get_boolean('lock-enabled');
        if (this._lockItem.state !== enabled)
            this._lockItem.setToggleState(enabled);
        this._syncActionMode();
    }

    _getActionMode() {
        const seconds = this._sessionSettings.get_uint('idle-delay');
        const acType = this._powerSettings.get_string('sleep-inactive-ac-type');
        const batteryType = this._powerSettings.get_string('sleep-inactive-battery-type');

        if (seconds > 0 &&
            acType === 'hibernate' &&
            batteryType === 'hibernate')
            return 'hibernate';

        return this._screensaverSettings.get_boolean('lock-enabled')
            ? 'lock'
            : 'screen';
    }

    _setActionMode(mode) {
        this._lastActionMode = mode;
        this._ownSettings.set_string('action-mode', mode);

        if (mode === 'lock') {
            this._setPowerType('nothing');
            this._screensaverSettings.set_boolean('lock-enabled', true);
        } else if (mode === 'hibernate') {
            this._screensaverSettings.set_boolean('lock-enabled', true);
            const seconds = this._sessionSettings.get_uint('idle-delay');
            if (seconds > 0)
                this._setHibernateDelay(seconds);
        } else {
            this._setPowerType('nothing');
            this._screensaverSettings.set_boolean('lock-enabled', false);
        }

        this._syncActionMode();
    }

    _setHibernateDelay(seconds) {
        this._powerSettings.set_uint(
            'sleep-inactive-ac-timeout',
            seconds);
        this._powerSettings.set_string(
            'sleep-inactive-ac-type',
            'hibernate');
        this._powerSettings.set_uint(
            'sleep-inactive-battery-timeout',
            seconds);
        this._powerSettings.set_string(
            'sleep-inactive-battery-type',
            'hibernate');
    }

    _setPowerType(type) {
        this._powerSettings.set_string('sleep-inactive-ac-type', type);
        this._powerSettings.set_string('sleep-inactive-battery-type', type);
    }

    _syncActionMode() {
        const mode = this._getActionMode();
        this._lastActionMode = mode;
        this._ownSettings.set_string('action-mode', mode);

        if (this._lockItem &&
            this._lockItem.state !== (mode === 'lock' || mode === 'hibernate')) {
            this._lockItem.setToggleState(
                mode === 'lock' || mode === 'hibernate');
        }

        for (const [actionMode, item] of this._actionItems) {
            item.setOrnament(
                actionMode === mode
                    ? PopupMenu.Ornament.CHECK
                    : PopupMenu.Ornament.NONE);
        }

        this.checked = this._sessionSettings.get_uint('idle-delay') > 0;
    }

    destroy() {
        if (this._idleSignalId && this._sessionSettings)
            this._sessionSettings.disconnect(this._idleSignalId);
        this._idleSignalId = 0;

        if (this._lockSignalId && this._screensaverSettings)
            this._screensaverSettings.disconnect(this._lockSignalId);
        this._lockSignalId = 0;

        for (const signalId of this._powerSignalIds)
            this._powerSettings.disconnect(signalId);
        this._powerSignalIds = [];

        this._optionItems.clear();
        this._optionItems = null;
        this._timeItem = null;
        this._customItem = null;
        this._lockItem = null;
        this._actionItems.clear();
        this._actionItems = null;
        this._sessionSettings = null;
        this._screensaverSettings = null;
        this._powerSettings = null;
        this._ownSettings = null;
        super.destroy();
    }
});

export const ScreenTimeoutIndicator = GObject.registerClass(
class ScreenTimeoutIndicator extends SystemIndicator {
    _init() {
        super._init();

        this._toggle = new ScreenTimeoutToggle();
        this.quickSettingsItems.push(this._toggle);
        Main.panel.statusArea.quickSettings.addExternalIndicator(this);
    }

    destroy() {
        if (this._toggle) {
            this._toggle.destroy();
            this._toggle = null;
        }

        this.quickSettingsItems = [];
        super.destroy();
    }
});

export default class ScreenTimeoutExtension extends Extension {
    enable() {
        this._indicator = new ScreenTimeoutIndicator();
    }

    disable() {
        if (this._indicator) {
            this._indicator.destroy();
            this._indicator = null;
        }
    }
}
