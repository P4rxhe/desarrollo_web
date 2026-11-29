/* ========================================================================== */
/* MÓDULO COMÚN CYBERCATÉ: Auth JWT, Fetch Seguro, Toasts e Idiomas (ES / EN) */
/* ========================================================================== */

window.CyberAuth = {
    TOKEN_KEY: 'cybercate_token',
    USER_KEY: 'cybercate_user',
    LANG_KEY: 'cybercate_lang',

    getToken() {
        return localStorage.getItem(this.TOKEN_KEY) || '';
    },

    getUser() {
        try {
            const raw = localStorage.getItem(this.USER_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    },

    setSession(token, usuario) {
        if (token) localStorage.setItem(this.TOKEN_KEY, token);
        if (usuario) {
            localStorage.setItem(this.USER_KEY, JSON.stringify(usuario));
            if (usuario.idioma) {
                localStorage.setItem(this.LANG_KEY, usuario.idioma);
            }
        }
    },

    updateUser(usuario) {
        if (usuario) {
            localStorage.setItem(this.USER_KEY, JSON.stringify(usuario));
            if (usuario.idioma) {
                localStorage.setItem(this.LANG_KEY, usuario.idioma);
            }
        }
    },

    clearSession() {
        localStorage.removeItem(this.TOKEN_KEY);
        localStorage.removeItem(this.USER_KEY);
    },

    getLang() {
        return localStorage.getItem(this.LANG_KEY) === 'en' ? 'en' : 'es';
    },

    setLang(lang) {
        const clean = lang === 'en' ? 'en' : 'es';
        localStorage.setItem(this.LANG_KEY, clean);
        return clean;
    },

    requireAuth(expectedRole) {
        const token = this.getToken();
        const user = this.getUser();
        if (!token || !user) {
            this.clearSession();
            window.location.href = 'index.html';
            return null;
        }
        if (expectedRole && user.rol !== expectedRole) {
            const dest = ['admin', 'encargado', 'cliente'].includes(user.rol) ? `${user.rol}.html` : 'index.html';
            window.location.href = dest;
            return null;
        }
        return user;
    },

    logout() {
        this.clearSession();
        window.location.href = 'index.html';
    }
};

window.resolveApiUrl = function (url) {
    if (!url || /^https?:\/\//i.test(url)) return url;
    const isLocalStatic =
        window.location.protocol === 'file:' ||
        ((window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
            window.location.port !== '3000' &&
            window.location.port !== '' &&
            window.location.port !== '80' &&
            window.location.port !== '443');
    if (isLocalStatic && url.startsWith('/api')) {
        return `http://localhost:3000${url}`;
    }
    return url;
};

window.apiFetch = async function (url, options = {}) {
    const token = window.CyberAuth.getToken();
    const headers = { ...(options.headers || {}) };

    if (!(options.body instanceof FormData) && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
    }
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await fetch(window.resolveApiUrl(url), { ...options, headers });
    let data = null;
    try {
        data = await res.json();
    } catch {
        data = {};
    }

    if (res.status === 401 && !options.skipAuthRedirect) {
        window.CyberAuth.clearSession();
        window.location.href = 'index.html?expired=1';
        throw new Error(data.mensaje || 'Sesión expirada.');
    }

    return { ok: res.ok, status: res.status, data };
};

window.CyberToast = {
    container: null,

    ensureContainer() {
        if (!this.container) {
            this.container = document.createElement('div');
            this.container.className = 'cyber-toast-container';
            document.body.appendChild(this.container);
        }
    },

    show(mensaje, tipo = 'info', duracion = 4000) {
        this.ensureContainer();
        const toast = document.createElement('div');
        toast.className = `cyber-toast cyber-toast-${tipo}`;

        const iconos = {
            success: '✓',
            error: '✕',
            warning: '⚠',
            info: '✦'
        };

        const iconSpan = document.createElement('span');
        iconSpan.className = 'cyber-toast-icon';
        iconSpan.textContent = iconos[tipo] || iconos.info;

        const textSpan = document.createElement('span');
        textSpan.className = 'cyber-toast-text';
        textSpan.textContent = mensaje;

        toast.appendChild(iconSpan);
        toast.appendChild(textSpan);
        toast.addEventListener('click', () => toast.remove());
        this.container.appendChild(toast);

        requestAnimationFrame(() => toast.classList.add('visible'));
        setTimeout(() => {
            toast.classList.remove('visible');
            setTimeout(() => toast.remove(), 300);
        }, duracion);
    }
};

window.CyberI18n = {
    dict: {
        es: {
            brand: 'CyberCaté',
            brandSub: 'Ciber Café & Acompañantes Felinos',
            loginTab: 'Iniciar Sesión',
            registerTab: 'Crear Cuenta',
            loginTitle: 'Acceso al Sistema',
            loginSubtitle: 'Ingresa tus credenciales para continuar',
            registerTitle: 'Únete a CyberCaté',
            registerSubtitle: 'Crea tu cuenta de cliente con beneficios exclusivos',
            emailLabel: 'Correo electrónico',
            passwordLabel: 'Contraseña',
            confirmPassLabel: 'Confirmar contraseña',
            fullNameLabel: 'Nombre completo',
            nicknameLabel: 'Nickname / Apodo (opcional)',
            birthdayLabel: 'Fecha de cumpleaños (opcional)',
            birthdayHint: '🎂 ¡Obtén 20% de descuento el día de tu cumpleaños!',
            loginBtn: 'Ingresar',
            registerBtn: 'Crear Cuenta',
            backBtn: 'Volver',
            verifying: 'Verificando credenciales...',
            creatingAccount: 'Registrando cuenta segura...',
            sessionExpiredMsg: 'Tu sesión expiró o el token no es válido. Inicia sesión nuevamente.',
            // Perfil & Configuraciones
            settings: 'Configuraciones',
            logout: 'Cerrar sesión',
            profileTitle: 'Configuración de Perfil',
            languageLabel: 'Idioma de la interfaz',
            ownerNameLabel: 'Nombre del propietario',
            linkedEmailLabel: 'Correo vinculado',
            uniqueIdLabel: 'ID Único',
            roleLabel: 'Rol del sistema',
            changePasswordToggle: 'Cambiar contraseña (opcional)',
            currentPasswordLabel: 'Contraseña actual',
            newPasswordLabel: 'Nueva contraseña',
            saveSettingsBtn: 'Guardar Configuraciones',
            closeBtn: 'Cerrar',
            copyBtn: 'Copiar',
            copiedMsg: 'Copiado al portapapeles',
            // Cliente
            clientRole: 'Cliente',
            welcomeBack: 'Hola,',
            flyerBadge: 'BENEFICIO EXCLUSIVO',
            flyerTitle: '¡20% DE DESCUENTO EN TU CUMPLEAÑOS!',
            flyerDescMissing: 'Agrega tu fecha de cumpleaños en Configuraciones y recibe automáticamente un 20% de descuento en tu sesión y reserva de gatos el día de tu cumpleaños.',
            flyerDescToday: '🎉 ¡FELIZ CUMPLEAÑOS! Hoy se aplicará automáticamente un 20% DE DESCUENTO en todas tus reservas.',
            flyerDescSaved: 'Tu cumpleaños está registrado. Recibirás un 20% de descuento automático al reservar para esa fecha.',
            flyerBtnConfig: 'Configurar mi cumpleaños',
            flyerBtnBook: 'Reservar con mi beneficio',
            menuBook: 'Agendar Hora',
            menuBookDesc: 'Reserva tu PC, horario y gato acompañante',
            menuMyBookings: 'Mis Reservas',
            menuMyBookingsDesc: 'Consulta el historial y estado de tus reservas',
            menuCatalog: 'Gatos y Tarifas',
            menuCatalogDesc: 'Conoce a nuestros felinos disponibles y precios',
            bookingTitle: 'Reserva tu Espacio CyberCaté',
            bookingDate: 'Fecha y hora de llegada',
            bookingHours: 'Cantidad de horas',
            bookingCat: 'Gato acompañante',
            bookingNoCat: 'Sin acompañante',
            bookingPcPref: 'Categoría / Equipo preferido',
            bookingDrinks: 'Bebidas ($)',
            bookingSnacks: 'Snacks ($)',
            bookingNotes: 'Notas adicionales (opcional)',
            subtotalLabel: 'Subtotal',
            birthdayDiscountLabel: '🎂 Descuento Cumpleaños (20%)',
            totalEstimatedLabel: 'Total Final',
            confirmBookingBtn: 'Confirmar Reserva',
            myBookingsTitle: 'Mis Reservas Registradas',
            noBookings: 'Aún no tienes reservas registradas.',
            cancelBookingBtn: 'Cancelar',
            catalogCatsTitle: 'Nuestros Gatos Acompañantes',
            catalogPricesTitle: 'Tarifario Oficial CyberCaté',
            // Encargado
            staffRole: 'Encargado',
            modPcStatus: 'Estados del PC',
            modAddClient: 'Agregar Cliente',
            modCompanions: 'Estado de Acompañantes',
            modHistory: 'Historial',
            modModifySession: 'Modificar Sesión',
            modBookings: 'Consultar Registro',
            modCashClose: 'Cierre de Caja',
            pcMonitoringTitle: 'Monitoreo Interactivo de Equipos',
            pcAvailable: 'Disponible',
            pcOccupied: 'Ocupado',
            pcMaintenance: 'Mantenimiento',
            pcScreenOff: 'Pantalla Apagada · Listo',
            pcScreenOn: 'En Sesión · Activo',
            pcRetroMaint: 'Equipo en Revisión Técnica',
            assignHereBtn: 'Asignar Cliente',
            endSessionBtn: 'Terminar Sesión',
            enablePcBtn: 'Habilitar PC',
            maintPcBtn: 'Mantenimiento',
            // Admin
            adminRole: 'Administrador',
            adminZeroBadge: 'ADMIN CERO · ACCESO TOTAL',
            modAdminPcs: 'Gestión de Equipos (PCs)',
            modAdminPrices: 'Configuración de Precios',
            modAdminAccounts: 'Gestión de Cuentas',
            modAdminCats: 'Gestión de Acompañantes',
            // Snake
            snakeTitle: 'CyberSnake Secreto',
            snakeScore: 'Puntos',
            snakeHighScore: 'Récord',
            snakeLevel: 'Nivel',
            snakePaused: 'Juego en Pausa',
            snakeGameOver: '¡Fin de la Partida!',
            snakeRestart: 'Jugar de nuevo',
            snakeControlsHint: 'Usa Flechas o WASD · Espacio/P para Pausar'
        },
        en: {
            brand: 'CyberCaté',
            brandSub: 'Cyber Café & Feline Companions',
            loginTab: 'Sign In',
            registerTab: 'Create Account',
            loginTitle: 'System Access',
            loginSubtitle: 'Enter your credentials to continue',
            registerTitle: 'Join CyberCaté',
            registerSubtitle: 'Create your customer account with exclusive perks',
            emailLabel: 'Email address',
            passwordLabel: 'Password',
            confirmPassLabel: 'Confirm password',
            fullNameLabel: 'Full name',
            nicknameLabel: 'Nickname (optional)',
            birthdayLabel: 'Birthday (optional)',
            birthdayHint: '🎂 Get 20% OFF on your birthday reservations!',
            loginBtn: 'Sign In',
            registerBtn: 'Sign Up',
            backBtn: 'Back',
            verifying: 'Verifying credentials...',
            creatingAccount: 'Creating secure account...',
            sessionExpiredMsg: 'Your session expired or the token is invalid. Please sign in again.',
            // Profile & Settings
            settings: 'Settings',
            logout: 'Sign out',
            profileTitle: 'Profile & Settings',
            languageLabel: 'Interface Language',
            ownerNameLabel: 'Owner / Full Name',
            linkedEmailLabel: 'Linked Email',
            uniqueIdLabel: 'Unique ID',
            roleLabel: 'System Role',
            changePasswordToggle: 'Change password (optional)',
            currentPasswordLabel: 'Current password',
            newPasswordLabel: 'New password',
            saveSettingsBtn: 'Save Settings',
            closeBtn: 'Close',
            copyBtn: 'Copy',
            copiedMsg: 'Copied to clipboard',
            // Client
            clientRole: 'Client',
            welcomeBack: 'Hello,',
            flyerBadge: 'EXCLUSIVE PERK',
            flyerTitle: '20% OFF ON YOUR BIRTHDAY!',
            flyerDescMissing: 'Add your birthday in Settings and automatically receive 20% off your PC & cat booking on your special day.',
            flyerDescToday: '🎉 HAPPY BIRTHDAY! A 20% DISCOUNT is automatically active on your bookings today.',
            flyerDescSaved: 'Your birthday is saved! You will automatically get 20% off when booking on that date.',
            flyerBtnConfig: 'Set my birthday',
            flyerBtnBook: 'Book with my discount',
            menuBook: 'Book Session',
            menuBookDesc: 'Reserve your PC, schedule, and cat companion',
            menuMyBookings: 'My Bookings',
            menuMyBookingsDesc: 'Check history and status of your reservations',
            menuCatalog: 'Cats & Pricing',
            menuCatalogDesc: 'Meet our available cats and service rates',
            bookingTitle: 'Book Your CyberCaté Space',
            bookingDate: 'Arrival date & time',
            bookingHours: 'Number of hours',
            bookingCat: 'Cat companion',
            bookingNoCat: 'No companion',
            bookingPcPref: 'Preferred PC / Category',
            bookingDrinks: 'Drinks ($)',
            bookingSnacks: 'Snacks ($)',
            bookingNotes: 'Additional notes (optional)',
            subtotalLabel: 'Subtotal',
            birthdayDiscountLabel: '🎂 Birthday Discount (20%)',
            totalEstimatedLabel: 'Final Total',
            confirmBookingBtn: 'Confirm Booking',
            myBookingsTitle: 'My Reservations',
            noBookings: 'You have no reservations yet.',
            cancelBookingBtn: 'Cancel',
            catalogCatsTitle: 'Our Companion Cats',
            catalogPricesTitle: 'Official CyberCaté Rates',
            // Staff
            staffRole: 'Staff Manager',
            modPcStatus: 'PC Status',
            modAddClient: 'Add Walk-in Client',
            modCompanions: 'Cat Companions',
            modHistory: 'Shift History',
            modModifySession: 'Modify Session',
            modBookings: 'Reservations',
            modCashClose: 'Cash Register Close',
            pcMonitoringTitle: 'Interactive Workstation Monitor',
            pcAvailable: 'Available',
            pcOccupied: 'Occupied',
            pcMaintenance: 'Maintenance',
            pcScreenOff: 'Screen Off · Standby',
            pcScreenOn: 'In Session · Active',
            pcRetroMaint: 'Retro Unit · Under Repair',
            assignHereBtn: 'Assign Client',
            endSessionBtn: 'End Session',
            enablePcBtn: 'Enable PC',
            maintPcBtn: 'Maintenance',
            // Admin
            adminRole: 'Administrator',
            adminZeroBadge: 'ADMIN ZERO · ROOT ACCESS',
            modAdminPcs: 'PC Fleet Management',
            modAdminPrices: 'Pricing Configuration',
            modAdminAccounts: 'Account Management',
            modAdminCats: 'Companion Cats',
            // Snake
            snakeTitle: 'Secret CyberSnake',
            snakeScore: 'Score',
            snakeHighScore: 'Best',
            snakeLevel: 'Level',
            snakePaused: 'Game Paused',
            snakeGameOver: 'Game Over!',
            snakeRestart: 'Play Again',
            snakeControlsHint: 'Use Arrows or WASD · Space/P to Pause'
        }
    },

    t(key, lang) {
        const l = lang || window.CyberAuth.getLang();
        return (this.dict[l] && this.dict[l][key]) || this.dict.es[key] || key;
    }
};
