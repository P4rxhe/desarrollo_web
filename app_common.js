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
        const l = localStorage.getItem(this.LANG_KEY);
        return (l === 'en' || l === 'he') ? l : 'es';
    },

    setLang(lang) {
        const clean = (lang === 'en' || lang === 'he') ? lang : 'es';
        localStorage.setItem(this.LANG_KEY, clean);
        if (clean === 'he') {
            document.documentElement.setAttribute('dir', 'rtl');
            document.documentElement.setAttribute('lang', 'he');
        } else {
            document.documentElement.setAttribute('dir', 'ltr');
            document.documentElement.setAttribute('lang', clean);
        }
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
        },
        he: {
            brand: 'CyberCaté',
            brandSub: 'סייבר קפה ומלווים חתוליים 🐾',
            loginTab: 'התחברות',
            registerTab: 'הרשמה',
            loginTitle: 'כניסה למערכת',
            loginSubtitle: 'הזן את פרטיך כדי להמשיך',
            registerTitle: 'הצטרף ל-CyberCaté',
            registerSubtitle: 'צור חשבון לקוח עם הטבות בלעדיות',
            emailLabel: 'כתובת אימייל',
            passwordLabel: 'סיסמה',
            confirmPassLabel: 'אימות סיסמה',
            fullNameLabel: 'שם מלא',
            nicknameLabel: 'כינוי (אופציונלי)',
            birthdayLabel: 'תאריך יום הולדת (אופציונלי)',
            birthdayHint: '🎂 קבל 20% הנחה ביום ההולדת שלך!',
            loginBtn: 'התחבר',
            registerBtn: 'צור חשבון',
            backBtn: 'חזור',
            verifying: 'מאמת פרטי כניסה...',
            creatingAccount: 'יוצר חשבון מאובטח...',
            sessionExpiredMsg: 'פג תוקף החיבור שלך. אנא התחבר מחדש.',
            // פרופיל והגדרות
            settings: 'הגדרות',
            logout: 'התנתקות',
            profileTitle: 'הגדרות פרופיל',
            languageLabel: 'שפת הממשק',
            ownerNameLabel: 'שם בעל החשבון',
            linkedEmailLabel: 'אימייל מקושר',
            uniqueIdLabel: 'מזהה ייחודי',
            roleLabel: 'תפקיד במערכת',
            changePasswordToggle: 'שנה סיסמה (אופציונלי)',
            currentPasswordLabel: 'סיסמה נוכחית',
            newPasswordLabel: 'סיסמה חדשה',
            saveSettingsBtn: 'שמור הגדרות',
            closeBtn: 'סגור',
            copyBtn: 'העתק',
            copiedMsg: 'הועתק ללוח',
            // לקוח
            clientRole: 'לקוח',
            welcomeBack: 'שלום,',
            flyerBadge: 'הטבה בלעדית',
            flyerTitle: '20% הנחה ביום ההולדת שלך!',
            flyerDescMissing: 'הוסף את תאריך יום ההולדת שלך בהגדרות וקבל אוטומטית 20% הנחה על עמדת המחשב ומפגש החתולים ביום המיוחד שלך.',
            flyerDescToday: '🎉 יום הולדת שמח! 20% הנחה חלה אוטומטית על כל ההזמנות שלך היום.',
            flyerDescSaved: 'יום ההולדת שלך מעודכן! תקבל 20% הנחה אוטומטית בהזמנה לתאריך זה.',
            flyerBtnConfig: 'הגדר יום הולדת',
            flyerBtnBook: 'הזמן עכשיו עם ההטבה',
            menuBook: 'הזמן שעה',
            menuBookDesc: 'שריין עמדת מחשב, שעה וחתול מלווה',
            menuMyBookings: 'ההזמנות שלי',
            menuMyBookingsDesc: 'צפה בהיסטוריה ובסטטוס ההזמנות',
            menuCatalog: 'חתולים ומחירים',
            menuCatalogDesc: 'הכר את החתולים הזמינים ותעריפי השירות',
            bookingTitle: 'הזמן מקום ב-CyberCaté',
            bookingDate: 'תאריך ושעת הגעה',
            bookingHours: 'מספר שעות',
            bookingCat: 'חתול מלווה',
            bookingNoCat: 'ללא חתול מלווה',
            bookingPcPref: 'סוג עמדת מחשב מועדפת',
            bookingDrinks: 'שתייה ($)',
            bookingSnacks: 'חטיפים ($)',
            bookingNotes: 'הערות נוספות (אופציונלי)',
            subtotalLabel: 'סכום ביניים',
            birthdayDiscountLabel: '🎂 הנחת יום הולדת (20%)',
            totalEstimatedLabel: 'סך הכל לתשלום',
            confirmBookingBtn: 'אשר הזמנה',
            myBookingsTitle: 'ההזמנות הרשומות שלי',
            noBookings: 'אין לך הזמנות כרגע.',
            cancelBookingBtn: 'בטל',
            catalogCatsTitle: 'החתולים המלווים שלנו',
            catalogPricesTitle: 'מחירון רשמי CyberCaté',
            // אחראי משמרת
            staffRole: 'אחראי משמרת',
            modPcStatus: 'סטטוס מחשבים',
            modAddClient: 'הוסף לקוח',
            modCompanions: 'סטטוס חתולים מלווים',
            modHistory: 'היסטוריית משמרת',
            modModifySession: 'ערוך הפעלה',
            modBookings: 'רשימת הזמנות',
            modCashClose: 'סגירת קופה',
            pcMonitoringTitle: 'ניטור עמדות מחשב אינטראקטיבי',
            pcAvailable: 'זמין',
            pcOccupied: 'תפוס',
            pcMaintenance: 'בתחזוקה',
            pcScreenOff: 'מסך כבוי · מוכן',
            pcScreenOn: 'בשימוש · פעיל',
            pcRetroMaint: 'עמדה בבדיקה טכנית',
            assignHereBtn: 'שבץ לקוח',
            endSessionBtn: 'סיים הפעלה',
            enablePcBtn: 'הפעל עמדה',
            maintPcBtn: 'תחזוקה',
            // מנהל מערכת
            adminRole: 'מנהל מערכת',
            adminZeroBadge: 'אדמין אפס · גישה מלאה',
            modAdminPcs: 'ניהול עמדות מחשב',
            modAdminPrices: 'ניהול מחירון ומודעות',
            modAdminAccounts: 'ניהול חשבונות',
            modAdminCats: 'ניהול חתולים',
            // סנייק
            snakeTitle: 'סייבר-סנייק סודי',
            snakeScore: 'ניקוד',
            snakeHighScore: 'שיא',
            snakeLevel: 'שלב',
            snakePaused: 'משחק מושהה',
            snakeGameOver: 'המשחק נגמר!',
            snakeRestart: 'שחק שוב',
            snakeControlsHint: 'השתמש בחצים או WASD · רווח/P להשהיה'
        }
    },

    t(key, lang) {
        const l = lang || window.CyberAuth.getLang();
        return (this.dict[l] && this.dict[l][key]) || this.dict.es[key] || key;
    }
};

// =============================================================================
// 5. EDITOR / RECORTADOR CIRCULAR DE FOTO DE PERFIL
// =============================================================================
window.CyberAvatarCropper = {
    img: null,
    dragging: false,
    startX: 0,
    startY: 0,
    baseOffsetX: 0,
    baseOffsetY: 0,

    cargarArchivo(file, zoom, offsetX, offsetY, canvasEl, onResult) {
        if (!file || !file.type || !file.type.startsWith('image/')) {
            window.CyberToast.show('Selecciona o pega una imagen válida (PNG, JPG o WEBP).', 'error');
            return;
        }
        const reader = new FileReader();
        reader.onload = (ev) => {
            const img = new Image();
            img.onload = () => {
                this.img = img;
                const dataUrl = this.renderizar(canvasEl, zoom || 1, offsetX || 0, offsetY || 0);
                if (onResult) onResult(dataUrl);
            };
            img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
    },

    renderizar(canvasEl, zoom = 1, offsetX = 0, offsetY = 0) {
        if (!this.img) return '';
        const size = 200;
        const off = document.createElement('canvas');
        off.width = size;
        off.height = size;
        const octx = off.getContext('2d');

        const baseScale = Math.max(size / this.img.width, size / this.img.height);
        const scale = baseScale * Number(zoom || 1);
        const drawW = this.img.width * scale;
        const drawH = this.img.height * scale;
        const dx = (size - drawW) / 2 + Number(offsetX || 0);
        const dy = (size - drawH) / 2 + Number(offsetY || 0);

        octx.fillStyle = '#0f172a';
        octx.fillRect(0, 0, size, size);
        octx.drawImage(this.img, dx, dy, drawW, drawH);

        if (canvasEl) {
            const ctx = canvasEl.getContext('2d');
            const cw = canvasEl.width;
            const ch = canvasEl.height;
            ctx.clearRect(0, 0, cw, ch);
            ctx.save();
            ctx.beginPath();
            ctx.arc(cw / 2, ch / 2, cw / 2, 0, Math.PI * 2);
            ctx.closePath();
            ctx.clip();
            ctx.drawImage(off, 0, 0, cw, ch);
            ctx.restore();
        }

        return off.toDataURL('image/jpeg', 0.85);
    },

    limpiar(canvasEl) {
        this.img = null;
        if (canvasEl) {
            const ctx = canvasEl.getContext('2d');
            ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
        }
    }
};

window.CyberPerfilMixin = () => ({
    avatarEditor: {
        zoom: 1,
        offsetX: 0,
        offsetY: 0,
        editando: false,
        fotoAnterior: '',
        dragOver: false,
        dragging: false,
        startX: 0,
        startY: 0,
        baseX: 0,
        baseY: 0
    },
    inicializarAvatarModal() {
        this.avatarEditor = {
            zoom: 1,
            offsetX: 0,
            offsetY: 0,
            editando: false,
            fotoAnterior: this.datosPerfil ? (this.datosPerfil.fotoPerfil || '') : '',
            dragOver: false,
            dragging: false,
            startX: 0,
            startY: 0,
            baseX: 0,
            baseY: 0
        };
        window.CyberAvatarCropper.limpiar(this.$refs && this.$refs.avatarCanvas);
    },
    cargarFotoFile(file) {
        if (!file) return;
        if (!this.avatarEditor.editando) {
            this.avatarEditor.fotoAnterior = this.configForm.fotoPerfil || '';
        }
        this.avatarEditor.zoom = 1;
        this.avatarEditor.offsetX = 0;
        this.avatarEditor.offsetY = 0;
        this.avatarEditor.editando = true;
        this.$nextTick(() => {
            const canvas = this.$refs && this.$refs.avatarCanvas;
            window.CyberAvatarCropper.cargarArchivo(file, 1, 0, 0, canvas, (dataUrl) => {
                this.configForm.fotoPerfil = dataUrl;
            });
        });
    },
    zoomConRueda(event) {
        if (!this.avatarEditor.editando) return;
        const delta = event.deltaY < 0 ? 0.12 : -0.12;
        this.ajustarZoomPaso(delta);
    },
    ajustarZoomPaso(delta) {
        if (!this.avatarEditor.editando) return;
        const next = Math.max(1, Math.min(3, Number((this.avatarEditor.zoom + delta).toFixed(2))));
        this.avatarEditor.zoom = next;
        this.actualizarRecorteFoto();
    },
    confirmarRecorteFoto() {
        this.actualizarRecorteFoto();
        this.avatarEditor.fotoAnterior = this.configForm.fotoPerfil || '';
        this.avatarEditor.editando = false;
        window.CyberAvatarCropper.limpiar(this.$refs && this.$refs.avatarCanvas);
    },
    cancelarRecorteFoto() {
        this.configForm.fotoPerfil = this.avatarEditor.fotoAnterior || '';
        this.avatarEditor.editando = false;
        this.avatarEditor.zoom = 1;
        this.avatarEditor.offsetX = 0;
        this.avatarEditor.offsetY = 0;
        window.CyberAvatarCropper.limpiar(this.$refs && this.$refs.avatarCanvas);
    },
    seleccionarArchivoFoto(event) {
        const file = event.target.files && event.target.files[0];
        this.cargarFotoFile(file);
        event.target.value = '';
    },
    soltarArchivoFoto(event) {
        this.avatarEditor.dragOver = false;
        const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
        this.cargarFotoFile(file);
    },
    pegarFoto(event) {
        const items = event.clipboardData && event.clipboardData.items;
        if (!items) return;
        for (const item of items) {
            if (item.type && item.type.startsWith('image/')) {
                const file = item.getAsFile();
                if (file) {
                    event.preventDefault();
                    this.cargarFotoFile(file);
                    break;
                }
            }
        }
    },
    actualizarRecorteFoto() {
        if (!this.avatarEditor.editando) return;
        const canvas = this.$refs && this.$refs.avatarCanvas;
        const dataUrl = window.CyberAvatarCropper.renderizar(
            canvas,
            this.avatarEditor.zoom,
            this.avatarEditor.offsetX,
            this.avatarEditor.offsetY
        );
        if (dataUrl) this.configForm.fotoPerfil = dataUrl;
    },
    iniciarArrastreAvatar(event) {
        if (!this.avatarEditor.editando) return;
        const pt = event.touches ? event.touches[0] : event;
        this.avatarEditor.dragging = true;
        this.avatarEditor.startX = pt.clientX;
        this.avatarEditor.startY = pt.clientY;
        this.avatarEditor.baseX = this.avatarEditor.offsetX;
        this.avatarEditor.baseY = this.avatarEditor.offsetY;
    },
    moverArrastreAvatar(event) {
        if (!this.avatarEditor.dragging) return;
        const pt = event.touches ? event.touches[0] : event;
        const dx = (pt.clientX - this.avatarEditor.startX) * 2;
        const dy = (pt.clientY - this.avatarEditor.startY) * 2;
        this.avatarEditor.offsetX = Math.max(-120, Math.min(120, this.avatarEditor.baseX + dx));
        this.avatarEditor.offsetY = Math.max(-120, Math.min(120, this.avatarEditor.baseY + dy));
        this.actualizarRecorteFoto();
    },
    terminarArrastreAvatar() {
        this.avatarEditor.dragging = false;
    },
    quitarFotoPerfil() {
        this.configForm.fotoPerfil = '';
        this.inicializarAvatarModal();
    }
});

// =============================================================================
// 6. LENGÜETA / FOOTER DE CREADORES Y CONTACTO
// =============================================================================
window.CyberFooter = {
    init() {
        if (document.querySelector('.cyber-footer')) return;
        const footer = document.createElement('footer');
        footer.className = 'cyber-footer';
        footer.innerHTML = `
            <div class="cyber-footer-tab">
                <div class="cyber-footer-brand">
                    <span class="cyber-footer-logo">🐾 CyberCaté</span>
                    <span class="cyber-footer-desc">Plataforma integral de administración para cybercafé felino: gestión de equipos, reservas, turnos y acompañantes.</span>
                </div>
                <div class="cyber-footer-creators">
                    <span class="cyber-footer-label">Creadores de la página:</span>
                    <span class="cyber-footer-names">Vicente Valenzuela · Felipe Muñoz · Martín Aguilera</span>
                </div>
                <div class="cyber-footer-contact">
                    <button type="button" class="cyber-footer-btn" id="btn-footer-contacto">✉️ Contáctanos</button>
                </div>
            </div>
        `;
        document.body.appendChild(footer);

        const btn = document.getElementById('btn-footer-contacto');
        if (btn) {
            btn.addEventListener('click', async () => {
                const correo = 'contacto@cybercate.cl';
                try {
                    await navigator.clipboard.writeText(correo);
                    window.CyberToast.show('Correo copiado en papelera', 'info');
                } catch {
                    const tmp = document.createElement('textarea');
                    tmp.value = correo;
                    document.body.appendChild(tmp);
                    tmp.select();
                    document.execCommand('copy');
                    tmp.remove();
                    window.CyberToast.show('Correo copiado en papelera', 'info');
                }
            });
        }
    }
};

// =============================================================================
// 7. MASCOTA GATO PIXEL ART INTERACTIVA (FONDO / BORDE INFERIOR)
// =============================================================================
window.CyberCatMascot = {
    enabled: false,
    initialized: false,
    container: null,
    canvas: null,
    bubble: null,
    zzzEl: null,
    x: 40,
    yOffset: 0,
    dir: 1, // 1 = derecha, -1 = izquierda
    state: 'walk', // 'walk' | 'sit' | 'sleep' | 'meow' | 'drag' | 'returning'
    frame: 0,
    stateTimer: 0,
    bubbleTimer: 0,
    lastPhrase: '',
    rafId: null,
    lastTick: 0,
    audioCtx: null,
    pointerDown: false,
    wasDragged: false,
    dragStartMouseX: 0,
    dragStartMouseY: 0,
    dragOriginX: 40,
    dragOriginY: 0,
    returnStartX: 40,
    returnStartY: 0,
    returnProgress: 0,

    // Sprites 18x18 de píxeles gruesos (8x8px por celda): gato negro en 4 patas + cola animada + ojos verdes
    palette: {
        o: '#05070b', // contorno negro puro y bigotes
        k: '#1e232c', // pelaje negro carbón (contrasta con contorno)
        g: '#2d3544', // brillo sutil en panza/mejillas
        p: '#f9a8d4', // orejas rosadas
        v: '#22c55e', // ojos verdes brillantes
        e: '#052e16'  // pupila / ojo cerrado
    },
    sprites: {
        // Caminata en 4 patas (4 frames con movimiento de patas y cola)
        walk1: [
            '..................',
            '........ooo..ooo..',
            '........opkooopko.',
            '.......okkkkkkkkko',
            '.......okkkvkkkvko',
            '.oo....okkkekkkeko',
            'okko..ookkkkppkkko',
            '.okkoooookkkkkkkoo',
            '..okkkkkkkkkkkkko.',
            '..okkkkkggggkkkko.',
            '...okkkkkkkkkkko..',
            '...okkkkkkkkkkko..',
            '...okko.okkookko..',
            '...okko..okk.okko.',
            '...ooo....oo..ooo.',
            '..................',
            '..................',
            '..................'
        ],
        walk2: [
            '..................',
            '........ooo..ooo..',
            '........opkooopko.',
            '.......okkkkkkkkko',
            '.......okkkvkkkvko',
            '.......okkkekkkeko',
            '.ooo..ookkkkppkkko',
            'okkkoooookkkkkkkoo',
            '..okkkkkkkkkkkkko.',
            '..okkkkkggggkkkko.',
            '...okkkkkkkkkkko..',
            '...okkkkkkkkkkko..',
            '....okko.okkookko.',
            '...okko...okko.oo.',
            '...ooo.....ooo....',
            '..................',
            '..................',
            '..................'
        ],
        walk3: [
            '..................',
            '........ooo..ooo..',
            '........opkooopko.',
            '.......okkkkkkkkko',
            '.......okkkvkkkvko',
            '.......okkkekkkeko',
            '..oo..ookkkkppkkko',
            '.okkoooookkkkkkkoo',
            '..okkkkkkkkkkkkko.',
            '..okkkkkggggkkkko.',
            '...okkkkkkkkkkko..',
            '...okkkkkkkkkkko..',
            '...okko.okkookko..',
            '....okko.okko.okko',
            '....ooo...ooo..ooo',
            '..................',
            '..................',
            '..................'
        ],
        walk4: [
            '..................',
            '........ooo..ooo..',
            '........opkooopko.',
            '.......okkkkkkkkko',
            '.......okkkvkkkvko',
            '...oo..okkkekkkeko',
            '..okkoookkkkppkkko',
            '...okkoookkkkkkkoo',
            '..okkkkkkkkkkkkko.',
            '..okkkkkggggkkkko.',
            '...okkkkkkkkkkko..',
            '...okkkkkkkkkkko..',
            '...okko..okko.okko',
            '...okko..okko..oo.',
            '...ooo....ooo.....',
            '..................',
            '..................',
            '..................'
        ],
        // Sentado (como la imagen de referencia, moviendo la cola y parpadeando)
        sit1: [
            '..................',
            '..ooo......ooo....',
            '.opkkoooooopkko...',
            '.okkkkkkkkkkkko...',
            '.okkkkkkkkkkkko...',
            'ookkkvkkkkvkkkko..',
            'ookkkekkkkekkkko..',
            '.okkkkkookkkkko...',
            '..oooooooooooo....',
            '...okkkkkkkko.....',
            '...okkkggkkko..oo.',
            '...okkkggkkko.okko',
            '...okkkkkkkko.okko',
            '...okkkkkkkkrookko',
            '...okkookkokkkkko.',
            '...ooo..oo.ooooo..',
            '..................',
            '..................'
        ],
        sit2: [
            '..................',
            '..ooo......ooo....',
            '.opkkoooooopkko...',
            '.okkkkkkkkkkkko...',
            '.okkkkkkkkkkkko...',
            'ookkkvkkkkvkkkko..',
            'ookkkekkkkekkkko..',
            '.okkkkkookkkkko...',
            '..oooooooooooo....',
            '...okkkkkkkko.....',
            '...okkkggkkko.....',
            '...okkkggkkko..oo.',
            '...okkkkkkkko.okko',
            '...okkkkkkkkrookko',
            '...okkookkokkkkko.',
            '...ooo..oo.ooooo..',
            '..................',
            '..................'
        ],
        sitBlink: [
            '..................',
            '..ooo......ooo....',
            '.opkkoooooopkko...',
            '.okkkkkkkkkkkko...',
            '.okkkkkkkkkkkko...',
            'ookkkkkkkkkkkkko..',
            'ookkkeekkkkeekko..',
            '.okkkkkookkkkko...',
            '..oooooooooooo....',
            '...okkkkkkkko.....',
            '...okkkggkkko..oo.',
            '...okkkggkkko.okko',
            '...okkkkkkkko.okko',
            '...okkkkkkkkrookko',
            '...okkookkokkkkko.',
            '...ooo..oo.ooooo..',
            '..................',
            '..................'
        ],
        // Completamente dormido acurrucado en el suelo
        sleep1: [
            '..................',
            '..................',
            '..................',
            '..................',
            '..................',
            '..................',
            '..................',
            '..ooo......ooo....',
            '.opkkoooooopkko...',
            '.okkkkkkkkkkkko...',
            'ookkkeekkkkeekko..',
            '.okkkkkookkkkkkko.',
            '.okkkkkgggggkkkkoo',
            '.okkkkkkkkkkkkkkko',
            '..ooooooooooooooo.',
            '..................',
            '..................',
            '..................'
        ],
        sleep2: [
            '..................',
            '..................',
            '..................',
            '..................',
            '..................',
            '..................',
            '..................',
            '..................',
            '..ooo......ooo....',
            '.opkkoooooopkko...',
            '.okkkkkkkkkkkko...',
            'ookkkeekkkkeekko..',
            '.okkkkkookkkkkkko.',
            '.okkkkkgggggkkkko.',
            '..oooooooooooooo..',
            '..................',
            '..................',
            '..................'
        ],
        held: [
            '..................',
            '..ooo......ooo....',
            '.opkkoooooopkko...',
            '.okkkkkkkkkkkko...',
            '.okkkvvkkkvvkko...',
            'ookkkvekkkvekkko..',
            'ookkkkkkkkkkkkko..',
            '.okkkkkookkkkko...',
            '..oooooooooooo....',
            '...okkkkkkkko.....',
            '..ookkkggkkkkoo...',
            '.okkokkkkkkokkko..',
            '.oo..okkkko..oo...',
            '.....okkkko.......',
            '.....okooko.......',
            '.....oo..oo.......',
            '..................',
            '..................'
        ],
        meow: [
            '..ooo......ooo....',
            '.opkkoooooopkko...',
            '.okkkkkkkkkkkko...',
            '.okkkvkkkkvkkko...',
            'ookkkekkkkekkkko..',
            'ookkkkkppkkkkkko..',
            '.okkkkpoopkkkko...',
            '..oooooooooooo....',
            '...okkkkkkkko..oo.',
            '...okkkggkkko.okko',
            '...okkkkkkkko.okko',
            '...okkkkkkkkrookko',
            '...okkookkokkkkko.',
            '...ooo..oo.ooooo..',
            '..................',
            '..................',
            '..................',
            '..................'
        ]
    },

    init() {
        if (this.initialized) return;
        this.initialized = true;

        const wrap = document.createElement('div');
        wrap.className = 'cyber-cat-mascot';
        wrap.style.display = 'none';
        wrap.title = 'Clic para acariciar · Mantén clic para moverlo';
        wrap.innerHTML = `
            <div class="cyber-cat-bubble" style="display:none;">Miau! 🐾</div>
            <div class="cyber-cat-zzz" style="display:none;"><span>Z</span><span>z</span><span>z</span></div>
            <canvas width="144" height="144" class="cyber-cat-canvas"></canvas>
        `;
        document.body.appendChild(wrap);

        this.container = wrap;
        this.canvas = wrap.querySelector('.cyber-cat-canvas');
        this.bubble = wrap.querySelector('.cyber-cat-bubble');
        this.zzzEl = wrap.querySelector('.cyber-cat-zzz');

        const getPt = (e) => (e.touches && e.touches[0]) ? e.touches[0] : e;

        const onStart = (e) => {
            if (!this.enabled) return;
            e.preventDefault();
            const pt = getPt(e);
            this.pointerDown = true;
            this.wasDragged = false;
            this.dragStartMouseX = pt.clientX;
            this.dragStartMouseY = pt.clientY;
            this.dragOriginX = this.x;
            this.dragOriginY = this.yOffset;
        };

        const onMove = (e) => {
            if (!this.pointerDown) return;
            const pt = getPt(e);
            const dx = pt.clientX - this.dragStartMouseX;
            const dy = pt.clientY - this.dragStartMouseY;
            if (!this.wasDragged && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
                this.wasDragged = true;
                this.state = 'drag';
                this.zzzEl.style.display = 'none';
                this.bubble.style.display = 'none';
                this.container.classList.add('is-dragging');
            }
            if (this.wasDragged) {
                this.x = Math.max(0, Math.min(window.innerWidth - 150, this.dragOriginX + dx));
                this.yOffset = Math.min(20, Math.max(-(window.innerHeight - 170), this.dragOriginY + dy));
                this.dibujarSprite('held');
            }
        };

        const onEnd = () => {
            if (!this.pointerDown) return;
            this.pointerDown = false;
            this.container.classList.remove('is-dragging');
            if (this.wasDragged) {
                this.returnStartX = this.x;
                this.returnStartY = this.yOffset;
                this.returnProgress = 0;
                this.state = 'returning';
                this.bubble.textContent = '¡Wiii! 🐾';
                this.bubble.style.display = 'block';
                this.reproducirMiau();
            } else {
                this.reaccionarAlClic();
            }
        };

        wrap.addEventListener('mousedown', onStart);
        wrap.addEventListener('touchstart', onStart, { passive: false });
        window.addEventListener('mousemove', onMove);
        window.addEventListener('touchmove', onMove, { passive: false });
        window.addEventListener('mouseup', onEnd);
        window.addEventListener('touchend', onEnd);

        this.x = Math.min(window.innerWidth - 170, Math.max(20, Math.floor(window.innerWidth * 0.25)));
        this.dragOriginX = this.x;
        this.stateTimer = 260;
        this.dibujarSprite('walk1');
    },

    setEnabled(activo) {
        if (!this.initialized) this.init();
        this.enabled = Boolean(activo);
        if (!this.container) return;

        if (this.enabled) {
            this.container.style.display = 'flex';
            if (!this.rafId) {
                this.lastTick = performance.now();
                this.loop(this.lastTick);
            }
        } else {
            this.container.style.display = 'none';
            if (this.rafId) {
                cancelAnimationFrame(this.rafId);
                this.rafId = null;
            }
        }
    },

    reproducirMiau() {
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return;
            if (!this.audioCtx) this.audioCtx = new Ctx();
            const ctx = this.audioCtx;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            const now = ctx.currentTime;
            osc.frequency.setValueAtTime(520, now);
            osc.frequency.exponentialRampToValueAtTime(780, now + 0.08);
            osc.frequency.exponentialRampToValueAtTime(440, now + 0.26);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.exponentialRampToValueAtTime(0.08, now + 0.04);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.3);
        } catch {}
    },

    reaccionarAlClic() {
        const frases = ['Miau! 🐾', 'Purr~ ♥', '¡Hola! 😸', 'Miau~ 🐟', '¡Acaríciame! ✨'];
        const disponibles = frases.filter(f => f !== this.lastPhrase);
        const elegida = disponibles[Math.floor(Math.random() * disponibles.length)];
        this.lastPhrase = elegida;

        const estabaDurmiendo = this.state === 'sleep';
        this.state = 'meow';
        this.stateTimer = 75;
        this.bubbleTimer = 4500;
        this.zzzEl.style.display = 'none';
        this.bubble.textContent = estabaDurmiendo ? '¡Miau! 🙀' : elegida;
        this.bubble.style.display = 'block';
        this.bubble.style.animation = 'none';
        void this.bubble.offsetWidth;
        this.bubble.style.animation = '';
        this.container.classList.remove('cat-hop');
        void this.container.offsetWidth;
        this.container.classList.add('cat-hop');
        this.reproducirMiau();
        this.dibujarSprite('meow');
    },

    dibujarSprite(nombre) {
        if (!this.canvas) return;
        const ctx = this.canvas.getContext('2d');
        const rows = this.sprites[nombre] || this.sprites.walk1;
        ctx.clearRect(0, 0, 144, 144);
        for (let y = 0; y < 18; y++) {
            const row = rows[y] || '';
            for (let x = 0; x < 18; x++) {
                const ch = row[x];
                if (ch && ch !== '.' && this.palette[ch]) {
                    ctx.fillStyle = this.palette[ch];
                    ctx.fillRect(x * 8, y * 8, 8, 8);
                }
            }
        }
    },

    loop(now) {
        if (!this.enabled) return;
        const dt = Math.min(50, now - this.lastTick);
        this.lastTick = now;

        this.frame += dt;
        this.stateTimer -= dt / 16.6;

        if (this.bubbleTimer > 0) {
            this.bubbleTimer -= dt;
            if (this.bubbleTimer <= 0 && this.state !== 'returning') {
                this.bubbleTimer = 0;
                this.bubble.style.display = 'none';
            }
        }

        if (this.state === 'drag') {
            this.dibujarSprite('held');
        } else if (this.state === 'returning') {
            this.returnProgress = Math.min(1, this.returnProgress + dt / 550);
            const ease = 1 - Math.pow(1 - this.returnProgress, 3);
            this.x = this.returnStartX + (this.dragOriginX - this.returnStartX) * ease;
            this.yOffset = this.returnStartY + (0 - this.returnStartY) * ease;
            this.dibujarSprite('held');
            if (this.returnProgress >= 1) {
                this.x = this.dragOriginX;
                this.yOffset = 0;
                this.bubble.style.display = 'none';
                this.state = 'walk';
                this.stateTimer = 240;
            }
        } else if (this.state === 'walk') {
            this.yOffset = 0;
            this.x += this.dir * (dt * 0.048);
            const maxX = Math.max(40, window.innerWidth - 172);
            if (this.x >= maxX) { this.x = maxX; this.dir = -1; }
            if (this.x <= 12) { this.x = 12; this.dir = 1; }

            const walkFrames = ['walk1', 'walk2', 'walk3', 'walk4'];
            const spr = walkFrames[Math.floor(this.frame / 160) % 4];
            this.dibujarSprite(spr);

            if (this.stateTimer <= 0) {
                const r = Math.random();
                if (r < 0.65) {
                    this.state = 'sleep';
                    this.stateTimer = 1000 + Math.random() * 500;
                    this.zzzEl.style.display = 'flex';
                } else {
                    this.state = 'sit';
                    this.stateTimer = 200 + Math.random() * 140;
                }
            }
        } else if (this.state === 'sit') {
            const tick = Math.floor(this.frame / 360) % 8;
            const spr = tick === 7 ? 'sitBlink' : (tick % 2 === 0 ? 'sit1' : 'sit2');
            this.dibujarSprite(spr);
            if (this.stateTimer <= 0) {
                this.state = Math.random() < 0.65 ? 'sleep' : 'walk';
                this.stateTimer = this.state === 'sleep' ? (1000 + Math.random() * 500) : (260 + Math.random() * 200);
                this.zzzEl.style.display = this.state === 'sleep' ? 'flex' : 'none';
                if (this.state === 'walk' && Math.random() < 0.4) this.dir *= -1;
            }
        } else if (this.state === 'sleep') {
            const spr = Math.floor(this.frame / 650) % 2 === 0 ? 'sleep1' : 'sleep2';
            this.dibujarSprite(spr);
            if (this.stateTimer <= 0) {
                this.zzzEl.style.display = 'none';
                this.state = 'walk';
                this.stateTimer = 280 + Math.random() * 220;
                if (Math.random() < 0.5) this.dir *= -1;
            }
        } else if (this.state === 'meow') {
            this.dibujarSprite('meow');
            if (this.stateTimer <= 0) {
                this.state = 'walk';
                this.stateTimer = 260 + Math.random() * 200;
            }
        }

        this.container.style.transform = `translate(${Math.round(this.x)}px, ${Math.round(this.yOffset)}px)`;
        this.canvas.style.transform = this.dir === -1 ? 'scaleX(-1)' : 'scaleX(1)';

        this.rafId = requestAnimationFrame((t) => this.loop(t));
    }
};

document.addEventListener('DOMContentLoaded', () => {
    window.CyberFooter.init();
    if (document.body.classList.contains('layout-panel')) {
        window.CyberCatMascot.init();
    }
});
