let _kb = null;
let _saved = null;
let _focusPollId = 0;
let _lastFocused = false;
let _a11y = null;
let _seat = null;
let _lastDevice = null;

/*
 * The stock GNOME keyboard lives inside this chrome actor. Hide it so only
 * lvOSK is drawn, while still letting GNOME decide when a keyboard is wanted.
 */
function _hideGnomeKeyboard() {
    try {
        if (Main.keyboard && Main.keyboard.keyboardActor)
            Main.keyboard.keyboardActor.visible = false;
    } catch (e) {}
    try {
        const box = Main.layoutManager.keyboardBox;
        if (box)
            box.hide();
    } catch (e) {}
}

function _lastDeviceIsTouchscreen() {
    try {
        return !!(_lastDevice &&
            _lastDevice.get_device_type() ===
            Clutter.InputDeviceType.TOUCHSCREEN_DEVICE);
    } catch (e) {
        return false;
    }
}

/*
 * Same enablement rule as GNOME's KeyboardManager: the accessibility
 * "Screen Keyboard" switch, or touch mode (touchscreen present plus an
 * engaged tablet-mode switch) with a touchscreen as the active device.
 * A plain mouse click on a text field does not satisfy either condition.
 */
function _oskEnabled() {
    try {
        if (_a11y && _a11y.get_boolean('screen-keyboard-enabled'))
            return true;
    } catch (e) {}

    try {
        if (_seat && _seat.get_touch_mode())
            return _lastDeviceIsTouchscreen();
    } catch (e) {}

    return false;
}

/*
 * On Wayland, apps announce a focused text field through Clutter's input
 * method (Main.inputMethod.currentFocus). Shell-side entries instead become
 * the stage key focus. Cover both, and honour Clutter's INHIBIT_OSK hint.
 */
function _textFocused() {
    try {
        const im = Main.inputMethod;
        const focus = im ? im.currentFocus : null;
        if (focus) {
            const hints = im.content_hints;
            if (hints && (hints & Clutter.InputContentHintFlags.INHIBIT_OSK))
                return false;
            return true;
        }
    } catch (e) {}

    try {
        const focus = global.stage.key_focus;
        return !!(focus && focus instanceof Clutter.Text);
    } catch (e) {
        return false;
    }
}

function _showOnFocus() {
    if (_kb && _kb.autoShow && _oskEnabled())
        _kb.show();
}

function _hideOnFocusLoss() {
    if (_kb && !_kb.settingsMenuOpen)
        _kb.hide();
}

/* React to tablet mode / device / accessibility changes immediately. */
function _onModeChanged() {
    _hideGnomeKeyboard();
    if (!_kb)
        return;
    if (!_oskEnabled()) {
        _hideOnFocusLoss();
        return;
    }
    if (_textFocused())
        _showOnFocus();
}

function _onLastDeviceChanged(backend, device) {
    try {
        if (device && device.get_device_type() ===
            Clutter.InputDeviceType.KEYBOARD_DEVICE)
            return;
    } catch (e) {}
    _lastDevice = device || null;
    _onModeChanged();
}

/*
 * currentFocus is a plain JS property, so it has no notify signal. Poll it
 * instead; the callback is cheap and only acts on focus transitions.
 */
function _pollFocus() {
    if (!_kb)
        return GLib.SOURCE_REMOVE;

    const focused = _textFocused();
    if (focused !== _lastFocused) {
        _lastFocused = focused;
        if (focused)
            _showOnFocus();
        else
            _hideOnFocusLoss();
    }
    return GLib.SOURCE_CONTINUE;
}

export function enable() {
    _kb = new KeyboardUI();

    try {
        _a11y = new Gio.Settings({
            schema_id: 'org.gnome.desktop.a11y.applications',
        });
    } catch (e) {
        _a11y = null;
    }
    try {
        _seat = global.stage.context.get_backend().get_default_seat();
    } catch (e) {
        _seat = null;
    }

    try {
        const Keyboard = KeyboardModule.Keyboard;
        _saved = {
            open: Keyboard.prototype.open,
            _open: Keyboard.prototype._open,
            close: Keyboard.prototype.close,
            _close: Keyboard.prototype._close,
            mgrOpen: Main.keyboard ? Main.keyboard.open : null,
            mgrClose: Main.keyboard ? Main.keyboard.close : null,
            boxWasVisible: false,
            touchModeId: 0,
            lastDeviceId: 0,
            a11yChangedId: 0,
            panelStateId: 0,
        };

        try {
            _saved.boxWasVisible = !!(Main.layoutManager.keyboardBox &&
                Main.layoutManager.keyboardBox.visible);
        } catch (e) {}

        // GNOME's Keyboard triggers open/close for focus, input-panel-state
        // requests and the bottom-edge gesture. Use those decisions too.
        Keyboard.prototype.open = function () {
            _showOnFocus();
        };
        Keyboard.prototype._open = function () {
            _showOnFocus();
        };
        Keyboard.prototype.close = function () {
            _hideOnFocusLoss();
        };
        Keyboard.prototype._close = function () {
            _hideOnFocusLoss();
        };

        if (Main.keyboard) {
            Main.keyboard.open = (monitor) => {
                try { Main.layoutManager.keyboardIndex = monitor; } catch (e) {}
                _showOnFocus();
            };
            Main.keyboard.close = () => {
                _hideOnFocusLoss();
            };
        }

        // Apps can explicitly request a virtual keyboard (Wayland input
        // panel state). This also lets a tapped field reopen the keyboard
        // after it was dismissed with the X button.
        try {
            _saved.panelStateId = Main.inputMethod.connect(
                'input-panel-state', (im, state) => {
                    if (state === Clutter.InputPanelState.OFF ||
                        (state === Clutter.InputPanelState.TOGGLE &&
                         _kb && _kb._visible))
                        _hideOnFocusLoss();
                    else
                        _showOnFocus();
                });
        } catch (e) {}

        try {
            if (_seat)
                _saved.touchModeId = _seat.connect(
                    'notify::touch-mode', _onModeChanged);
        } catch (e) {}
        try {
            _saved.lastDeviceId = global.backend.connect(
                'last-device-changed', _onLastDeviceChanged);
        } catch (e) {}
        try {
            if (_a11y)
                _saved.a11yChangedId = _a11y.connect(
                    'changed::screen-keyboard-enabled', _onModeChanged);
        } catch (e) {}
    } catch (e) {
        console.error('win11-osk hook error: ' + e);
    }

    _hideGnomeKeyboard();

    _lastFocused = _textFocused();
    if (_oskEnabled() && _lastFocused)
        _showOnFocus();
    _focusPollId = GLib.timeout_add(
        GLib.PRIORITY_DEFAULT_IDLE, 100, _pollFocus);
}

export function disable() {
    if (_focusPollId) {
        try { GLib.source_remove(_focusPollId); } catch (e) {}
        _focusPollId = 0;
    }

    try {
        if (_saved) {
            const Keyboard = KeyboardModule.Keyboard;
            Keyboard.prototype.open = _saved.open;
            Keyboard.prototype._open = _saved._open;
            Keyboard.prototype.close = _saved.close;
            Keyboard.prototype._close = _saved._close;
            if (Main.keyboard) {
                if (_saved.mgrOpen)
                    Main.keyboard.open = _saved.mgrOpen;
                if (_saved.mgrClose)
                    Main.keyboard.close = _saved.mgrClose;
                try {
                    if (Main.keyboard.keyboardActor)
                        Main.keyboard.keyboardActor.visible = true;
                } catch (e) {}
            }
            if (_saved.panelStateId) {
                try { Main.inputMethod.disconnect(_saved.panelStateId); } catch (e) {}
            }
            if (_saved.touchModeId) {
                try { _seat.disconnect(_saved.touchModeId); } catch (e) {}
            }
            if (_saved.lastDeviceId) {
                try { global.backend.disconnect(_saved.lastDeviceId); } catch (e) {}
            }
            if (_saved.a11yChangedId) {
                try { _a11y.disconnect(_saved.a11yChangedId); } catch (e) {}
            }
            if (_a11y) {
                try { _a11y.run_dispose(); } catch (e) {}
            }
            if (_saved.boxWasVisible) {
                try { Main.layoutManager.keyboardBox.show(); } catch (e) {}
            }
        }
    } catch (e) {
        console.error('win11-osk unhook error: ' + e);
    }
    _saved = null;
    _a11y = null;
    _seat = null;
    _lastDevice = null;

    if (_kb) {
        _kb.destroy();
        _kb = null;
    }
    _lastFocused = false;
}
