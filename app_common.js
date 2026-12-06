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

    SUPPORTED_LANGS: ['es', 'en', 'he', 'zh', 'hi', 'ar', 'fr', 'pt', 'ru', 'ja', 'de'],

    getLang() {
        const l = localStorage.getItem(this.LANG_KEY);
        return this.SUPPORTED_LANGS.includes(l) ? l : 'es';
    },

    setLang(lang) {
        const clean = this.SUPPORTED_LANGS.includes(lang) ? lang : 'es';
        localStorage.setItem(this.LANG_KEY, clean);
        if (clean === 'he' || clean === 'ar') {
            document.documentElement.setAttribute('dir', 'rtl');
            document.documentElement.setAttribute('lang', clean);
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
        },
        zh: {
            brand: 'CyberCaté', portalSubtitle: '系统访问门户', loginTab: '登录', registerTab: '注册账户',
            emailLabel: '电子邮箱', passwordLabel: '密码', loginBtn: '进入系统',
            registerTitle: '创建新客户账户', fullNameLabel: '全名', nicknameOptional: '昵称（可选）',
            birthdayOptional: '出生日期（可选，生日享8折）', registerBtn: '注册账户',
            settings: '设置', logout: '退出登录', profileTitle: '个人资料设置',
            languageLabel: '界面语言', nicknameLabel: '昵称', ownerNameLabel: '姓名',
            linkedEmailLabel: '绑定邮箱', saveSettingsBtn: '保存设置', closeBtn: '关闭', copyBtn: '复制',
            changePasswordToggle: '修改密码（可选）', currentPasswordLabel: '当前密码', newPasswordLabel: '新密码',
            clientRole: '客户', welcomeBack: '你好，', menuBook: '预约时间', menuBookDesc: '预订电脑、时间和陪伴猫咪',
            menuMyBookings: '我的预约', menuMyBookingsDesc: '查看预约历史和状态',
            menuCatalog: '猫咪与价格', menuCatalogDesc: '了解可用猫咪和完整价目表',
            bookingTitle: '在 CyberCaté 预约', confirmBookingBtn: '确认预约',
            myBookingsTitle: '我的预约记录', catalogCatsTitle: '我们的陪伴猫咪', catalogPricesTitle: 'CyberCaté 官方菜单与价目表',
            staffRole: '值班管理员', modPcStatus: '电脑状态', modAddClient: '添加客户', modCompanions: '陪伴猫咪状态',
            modHistory: '班次记录', modModifySession: '修改会话', modBookings: '预约列表', modCashClose: '结账',
            adminRole: '系统管理员', adminZeroBadge: '超级管理员 · 全部权限',
            modAdminPcs: '电脑设备管理', modAdminPrices: '价格与全局设置', modAdminAccounts: '账户管理', modAdminCats: '猫咪管理',
            snakeTitle: '神秘贪吃蛇', snakeScore: '得分', snakeHighScore: '最高分', snakeLevel: '等级',
            snakePaused: '已暂停', snakeGameOver: '游戏结束！', snakeRestart: '再玩一次', snakeControlsHint: '使用方向键或 WASD'
        },
        hi: {
            brand: 'CyberCaté', portalSubtitle: 'सिस्टम एक्सेस पोर्टल', loginTab: 'लॉगिन', registerTab: 'पंजीकरण',
            emailLabel: 'ईमेल पता', passwordLabel: 'पासवर्ड', loginBtn: 'सिस्टम में प्रवेश करें',
            registerTitle: 'नया ग्राहक खाता बनाएं', fullNameLabel: 'पूरा नाम', nicknameOptional: 'उपनाम (वैकल्पिक)',
            birthdayOptional: 'जन्म तिथि (20% छूट के लिए)', registerBtn: 'खाता पंजीकृत करें',
            settings: 'सेटिंग्स', logout: 'लॉग आउट', profileTitle: 'प्रोफ़ाइल सेटिंग्स',
            languageLabel: 'इंटरफ़ेस भाषा', nicknameLabel: 'उपनाम', ownerNameLabel: 'नाम',
            linkedEmailLabel: 'लिंक किया गया ईमेल', saveSettingsBtn: 'सेटिंग्स सहेजें', closeBtn: 'बंद करें', copyBtn: 'कॉपी',
            changePasswordToggle: 'पासवर्ड बदलें (वैकल्पिक)', currentPasswordLabel: 'वर्तमान पासवर्ड', newPasswordLabel: 'नया पासवर्ड',
            clientRole: 'ग्राहक', welcomeBack: 'नमस्ते,', menuBook: 'समय बुक करें', menuBookDesc: 'पीसी, समय और साथी बिल्ली आरक्षित करें',
            menuMyBookings: 'मेरी बुकिंग', menuMyBookingsDesc: 'बुकिंग इतिहास और स्थिति देखें',
            menuCatalog: 'बिल्लियाँ और दरें', menuCatalogDesc: 'उपलब्ध बिल्लियाँ और सेवा मूल्य जानें',
            bookingTitle: 'CyberCaté में स्थान आरक्षित करें', confirmBookingBtn: 'बुकिंग की पुष्टि करें',
            myBookingsTitle: 'मेरी पंजीकृत बुकिंग', catalogCatsTitle: 'हमारी साथी बिल्लियाँ', catalogPricesTitle: 'आधिकारिक मेनू और दरें',
            staffRole: 'शिफ्ट प्रभारी', modPcStatus: 'पीसी स्थिति', modAddClient: 'ग्राहक जोड़ें', modCompanions: 'बिल्लियों की स्थिति',
            modHistory: 'शिफ्ट इतिहास', modModifySession: 'सत्र संशोधित करें', modBookings: 'बुकिंग सूची', modCashClose: 'कैश क्लोज़',
            adminRole: 'प्रशासक', adminZeroBadge: 'एडमिन ज़ीरो · पूर्ण एक्सेस',
            modAdminPcs: 'पीसी प्रबंधन', modAdminPrices: 'मूल्य और सेटिंग्स', modAdminAccounts: 'खाता प्रबंधन', modAdminCats: 'बिल्ली प्रबंधन',
            snakeTitle: 'सीक्रेट साइबर-स्नेक', snakeScore: 'स्कोर', snakeHighScore: 'रिकॉर्ड', snakeLevel: 'स्तर',
            snakePaused: 'गेम रुका', snakeGameOver: 'गेम ओवर!', snakeRestart: 'फिर से खेलें', snakeControlsHint: 'तीर कुंजी या WASD का उपयोग करें'
        },
        ar: {
            brand: 'CyberCaté', portalSubtitle: 'بوابة الدخول إلى النظام', loginTab: 'تسجيل الدخول', registerTab: 'إنشاء حساب',
            emailLabel: 'البريد الإلكتروني', passwordLabel: 'كلمة المرور', loginBtn: 'دخول النظام',
            registerTitle: 'إنشاء حساب عميل جديد', fullNameLabel: 'الاسم الكامل', nicknameOptional: 'اللقب (اختياري)',
            birthdayOptional: 'تاريخ الميلاد (خصم 20%)', registerBtn: 'تسجيل الحساب',
            settings: 'الإعدادات', logout: 'تسجيل الخروج', profileTitle: 'إعدادات الملف الشخصي',
            languageLabel: 'لغة الواجهة', nicknameLabel: 'اللقب', ownerNameLabel: 'الاسم',
            linkedEmailLabel: 'البريد المرتبط', saveSettingsBtn: 'حفظ الإعدادات', closeBtn: 'إغلاق', copyBtn: 'نسخ',
            changePasswordToggle: 'تغيير كلمة المرور', currentPasswordLabel: 'كلمة المرور الحالية', newPasswordLabel: 'كلمة المرور الجديدة',
            clientRole: 'عميل', welcomeBack: 'مرحباً،', menuBook: 'احجز وقتاً', menuBookDesc: 'احجز جهاز كمبيوتر وقطة مرافقة',
            menuMyBookings: 'حجوزاتي', menuMyBookingsDesc: 'عرض سجل وحالة الحجوزات',
            menuCatalog: 'القطط والأسعار', menuCatalogDesc: 'تعرف على القطط المتاحة وقائمة الأسعار',
            bookingTitle: 'احجز مكانك في CyberCaté', confirmBookingBtn: 'تأكيد الحجز',
            myBookingsTitle: 'حجوزاتي المسجلة', catalogCatsTitle: 'قططنا المرافقة', catalogPricesTitle: 'القائمة والأسعار الرسمية',
            staffRole: 'مسؤول المناوبة', modPcStatus: 'حالة الأجهزة', modAddClient: 'إضافة عميل', modCompanions: 'حالة القطط',
            modHistory: 'سجل المناوبة', modModifySession: 'تعديل الجلسة', modBookings: 'قائمة الحجوزات', modCashClose: 'إغلاق الصندوق',
            adminRole: 'المدير', adminZeroBadge: 'أدمن زيرو · صلاحية كاملة',
            modAdminPcs: 'إدارة الأجهزة', modAdminPrices: 'الأسعار والإعدادات', modAdminAccounts: 'إدارة الحسابات', modAdminCats: 'إدارة القطط',
            snakeTitle: 'لعبة الثعبان السرية', snakeScore: 'النقاط', snakeHighScore: 'الأعلى', snakeLevel: 'المستوى',
            snakePaused: 'متوقف مؤقتاً', snakeGameOver: 'انتهت اللعبة!', snakeRestart: 'العب مجدداً', snakeControlsHint: 'استخدم الأسهم أو WASD'
        },
        fr: {
            brand: 'CyberCaté', portalSubtitle: 'Portail d’Accès', loginTab: 'Connexion', registerTab: 'Créer un compte',
            emailLabel: 'E-mail', passwordLabel: 'Mot de passe', loginBtn: 'Accéder au système',
            registerTitle: 'Créer un compte client', fullNameLabel: 'Nom complet', nicknameOptional: 'Pseudo (optionnel)',
            birthdayOptional: 'Date de naissance (-20% anniversaire)', registerBtn: 'S’inscrire',
            settings: 'Paramètres', logout: 'Déconnexion', profileTitle: 'Paramètres du profil',
            languageLabel: 'Langue de l’interface', nicknameLabel: 'Pseudo', ownerNameLabel: 'Nom complet',
            linkedEmailLabel: 'E-mail lié', saveSettingsBtn: 'Enregistrer', closeBtn: 'Fermer', copyBtn: 'Copier',
            changePasswordToggle: 'Changer le mot de passe', currentPasswordLabel: 'Mot de passe actuel', newPasswordLabel: 'Nouveau mot de passe',
            clientRole: 'Client', welcomeBack: 'Bonjour,', menuBook: 'Réserver', menuBookDesc: 'Réservez votre PC, horaire et chat',
            menuMyBookings: 'Mes Réservations', menuMyBookingsDesc: 'Consulter l’historique et le statut',
            menuCatalog: 'Chats et Tarifs', menuCatalogDesc: 'Découvrez nos chats et la carte complète',
            bookingTitle: 'Réserver chez CyberCaté', confirmBookingBtn: 'Confirmer la réservation',
            myBookingsTitle: 'Mes réservations', catalogCatsTitle: 'Nos chats compagnons', catalogPricesTitle: 'Carte et Tarifs CyberCaté',
            staffRole: 'Responsable', modPcStatus: 'État des PC', modAddClient: 'Ajouter un client', modCompanions: 'État des chats',
            modHistory: 'Historique', modModifySession: 'Modifier la session', modBookings: 'Réservations', modCashClose: 'Clôture de caisse',
            adminRole: 'Administrateur', adminZeroBadge: 'Admin Zéro · Accès Total',
            modAdminPcs: 'Gestion des PC', modAdminPrices: 'Tarifs et Paramètres', modAdminAccounts: 'Gestion des comptes', modAdminCats: 'Gestion des chats',
            snakeTitle: 'Cyber-Snake Secret', snakeScore: 'Score', snakeHighScore: 'Record', snakeLevel: 'Niveau',
            snakePaused: 'En pause', snakeGameOver: 'Partie terminée !', snakeRestart: 'Rejouer', snakeControlsHint: 'Flèches ou WASD'
        },
        pt: {
            brand: 'CyberCaté', portalSubtitle: 'Portal de Acesso ao Sistema', loginTab: 'Entrar', registerTab: 'Criar Conta',
            emailLabel: 'E-mail', passwordLabel: 'Senha', loginBtn: 'Entrar no Sistema',
            registerTitle: 'Criar Nova Conta de Cliente', fullNameLabel: 'Nome Completo', nicknameOptional: 'Apelido (opcional)',
            birthdayOptional: 'Data de Nascimento (20% OFF aniversário)', registerBtn: 'Registrar Conta',
            settings: 'Configurações', logout: 'Sair', profileTitle: 'Configurações de Perfil',
            languageLabel: 'Idioma da interface', nicknameLabel: 'Apelido', ownerNameLabel: 'Nome',
            linkedEmailLabel: 'E-mail vinculado', saveSettingsBtn: 'Salvar Configurações', closeBtn: 'Fechar', copyBtn: 'Copiar',
            changePasswordToggle: 'Alterar senha (opcional)', currentPasswordLabel: 'Senha atual', newPasswordLabel: 'Nova senha',
            clientRole: 'Cliente', welcomeBack: 'Olá,', menuBook: 'Agendar Horário', menuBookDesc: 'Reserve seu PC, horário e gato',
            menuMyBookings: 'Minhas Reservas', menuMyBookingsDesc: 'Veja o histórico e status',
            menuCatalog: 'Gatos e Tarifas', menuCatalogDesc: 'Conheça nossos gatos e o cardápio completo',
            bookingTitle: 'Agendar no CyberCaté', confirmBookingBtn: 'Confirmar Reserva',
            myBookingsTitle: 'Minhas Reservas', catalogCatsTitle: 'Nossos Gatos Acompanhantes', catalogPricesTitle: 'Menu e Tarifas Oficiais',
            staffRole: 'Gerente de Turno', modPcStatus: 'Status dos PCs', modAddClient: 'Adicionar Cliente', modCompanions: 'Status dos Gatos',
            modHistory: 'Histórico do Turno', modModifySession: 'Modificar Sessão', modBookings: 'Lista de Reservas', modCashClose: 'Fechar Caixa',
            adminRole: 'Administrador', adminZeroBadge: 'Admin Zero · Acesso Total',
            modAdminPcs: 'Gestão de PCs', modAdminPrices: 'Preços e Configurações', modAdminAccounts: 'Gestão de Contas', modAdminCats: 'Gestão de Gatos',
            snakeTitle: 'Cyber-Snake Secreto', snakeScore: 'Pontos', snakeHighScore: 'Recorde', snakeLevel: 'Nível',
            snakePaused: 'Jogo Pausado', snakeGameOver: 'Fim de Jogo!', snakeRestart: 'Jogar Novamente', snakeControlsHint: 'Use setas ou WASD'
        },
        ru: {
            brand: 'CyberCaté', portalSubtitle: 'Портал доступа к системе', loginTab: 'Войти', registerTab: 'Регистрация',
            emailLabel: 'Эл. почта', passwordLabel: 'Пароль', loginBtn: 'Войти в систему',
            registerTitle: 'Создать аккаунт клиента', fullNameLabel: 'Полное имя', nicknameOptional: 'Никнейм (необязательно)',
            birthdayOptional: 'Дата рождения (скидка 20%)', registerBtn: 'Зарегистрироваться',
            settings: 'Настройки', logout: 'Выйти', profileTitle: 'Настройки профиля',
            languageLabel: 'Язык интерфейса', nicknameLabel: 'Никнейм', ownerNameLabel: 'Имя',
            linkedEmailLabel: 'Привязанная почта', saveSettingsBtn: 'Сохранить', closeBtn: 'Закрыть', copyBtn: 'Копировать',
            changePasswordToggle: 'Сменить пароль', currentPasswordLabel: 'Текущий пароль', newPasswordLabel: 'Новый пароль',
            clientRole: 'Клиент', welcomeBack: 'Привет,', menuBook: 'Забронировать', menuBookDesc: 'Выберите ПК, время и котика',
            menuMyBookings: 'Мои брони', menuMyBookingsDesc: 'История и статус бронирований',
            menuCatalog: 'Коты и тарифы', menuCatalogDesc: 'Наши котики и полное меню цен',
            bookingTitle: 'Бронирование в CyberCaté', confirmBookingBtn: 'Подтвердить бронь',
            myBookingsTitle: 'Мои бронирования', catalogCatsTitle: 'Наши котики-компаньоны', catalogPricesTitle: 'Официальное меню и тарифы',
            staffRole: 'Администратор смены', modPcStatus: 'Статус ПК', modAddClient: 'Добавить клиента', modCompanions: 'Статус котиков',
            modHistory: 'История смены', modModifySession: 'Изменить сессию', modBookings: 'Список броней', modCashClose: 'Закрыть кассу',
            adminRole: 'Администратор', adminZeroBadge: 'Админ Ноль · Полный доступ',
            modAdminPcs: 'Управление ПК', modAdminPrices: 'Цены и настройки', modAdminAccounts: 'Управление аккаунтами', modAdminCats: 'Управление котами',
            snakeTitle: 'Секретная змейка', snakeScore: 'Счёт', snakeHighScore: 'Рекорд', snakeLevel: 'Уровень',
            snakePaused: 'Пауза', snakeGameOver: 'Игра окончена!', snakeRestart: 'Играть снова', snakeControlsHint: 'Стрелки или WASD'
        },
        ja: {
            brand: 'CyberCaté', portalSubtitle: 'システムアクセスポータル', loginTab: 'ログイン', registerTab: '新規登録',
            emailLabel: 'メールアドレス', passwordLabel: 'パスワード', loginBtn: 'ログインする',
            registerTitle: '新規顧客アカウント作成', fullNameLabel: '氏名', nicknameOptional: 'ニックネーム（任意）',
            birthdayOptional: '生年月日（誕生日20%OFF）', registerBtn: 'アカウント登録',
            settings: '設定', logout: 'ログアウト', profileTitle: 'プロフィール設定',
            languageLabel: '表示言語', nicknameLabel: 'ニックネーム', ownerNameLabel: '氏名',
            linkedEmailLabel: '登録メール', saveSettingsBtn: '設定を保存', closeBtn: '閉じる', copyBtn: 'コピー',
            changePasswordToggle: 'パスワード変更', currentPasswordLabel: '現在のパスワード', newPasswordLabel: '新しいパスワード',
            clientRole: 'ゲスト', welcomeBack: 'ようこそ、', menuBook: '予約する', menuBookDesc: 'PC・時間・同伴猫を予約',
            menuMyBookings: '予約一覧', menuMyBookingsDesc: '予約履歴とステータス確認',
            menuCatalog: '猫と料金表', menuCatalogDesc: '在籍の猫とフルメニュー料金表',
            bookingTitle: 'CyberCaté 予約', confirmBookingBtn: '予約を確定する',
            myBookingsTitle: '自分の予約履歴', catalogCatsTitle: 'コンパニオン猫たち', catalogPricesTitle: '公式メニュー・料金表',
            staffRole: 'シフト担当', modPcStatus: 'PCステータス', modAddClient: '顧客追加', modCompanions: '猫ステータス',
            modHistory: 'シフト履歴', modModifySession: 'セッション変更', modBookings: '予約リスト', modCashClose: 'レジ締め',
            adminRole: '管理者', adminZeroBadge: 'アドミンゼロ · 全権限',
            modAdminPcs: 'PC管理', modAdminPrices: '料金・グローバル設定', modAdminAccounts: 'アカウント管理', modAdminCats: '猫管理',
            snakeTitle: 'シークレット・スネーク', snakeScore: 'スコア', snakeHighScore: 'ハイスコア', snakeLevel: 'レベル',
            snakePaused: '一時停止', snakeGameOver: 'ゲームオーバー！', snakeRestart: 'もう一度', snakeControlsHint: '矢印キーまたは WASD'
        },
        de: {
            brand: 'CyberCaté', portalSubtitle: 'System-Zugangsportal', loginTab: 'Anmelden', registerTab: 'Konto erstellen',
            emailLabel: 'E-Mail-Adresse', passwordLabel: 'Passwort', loginBtn: 'Anmelden',
            registerTitle: 'Neues Kundenkonto', fullNameLabel: 'Vollständiger Name', nicknameOptional: 'Spitzname (optional)',
            birthdayOptional: 'Geburtsdatum (20% Rabatt)', registerBtn: 'Registrieren',
            settings: 'Einstellungen', logout: 'Abmelden', profileTitle: 'Profileinstellungen',
            languageLabel: 'Sprache der Oberfläche', nicknameLabel: 'Spitzname', ownerNameLabel: 'Name',
            linkedEmailLabel: 'Verknüpfte E-Mail', saveSettingsBtn: 'Speichern', closeBtn: 'Schließen', copyBtn: 'Kopieren',
            changePasswordToggle: 'Passwort ändern', currentPasswordLabel: 'Aktuelles Passwort', newPasswordLabel: 'Neues Passwort',
            clientRole: 'Kunde', welcomeBack: 'Hallo,', menuBook: 'Zeit buchen', menuBookDesc: 'PC, Zeit und Begleitkatze reservieren',
            menuMyBookings: 'Meine Buchungen', menuMyBookingsDesc: 'Verlauf und Status ansehen',
            menuCatalog: 'Katzen & Preise', menuCatalogDesc: 'Unsere Katzen und vollständige Preisliste',
            bookingTitle: 'Bei CyberCaté buchen', confirmBookingBtn: 'Buchung bestätigen',
            myBookingsTitle: 'Meine Buchungen', catalogCatsTitle: 'Unsere Begleitkatzen', catalogPricesTitle: 'Offizielles Menü & Preise',
            staffRole: 'Schichtleiter', modPcStatus: 'PC-Status', modAddClient: 'Kunde hinzufügen', modCompanions: 'Katzenstatus',
            modHistory: 'Schichtverlauf', modModifySession: 'Sitzung ändern', modBookings: 'Buchungsliste', modCashClose: 'Kassenabschluss',
            adminRole: 'Administrator', adminZeroBadge: 'Admin Null · Vollzugriff',
            modAdminPcs: 'PC-Verwaltung', modAdminPrices: 'Preise & Einstellungen', modAdminAccounts: 'Kontoverwaltung', modAdminCats: 'Katzenverwaltung',
            snakeTitle: 'Geheimes Cyber-Snake', snakeScore: 'Punkte', snakeHighScore: 'Rekord', snakeLevel: 'Level',
            snakePaused: 'Pausiert', snakeGameOver: 'Spiel vorbei!', snakeRestart: 'Nochmal spielen', snakeControlsHint: 'Pfeiltasten oder WASD'
        }
    },

    languages: [
        { code: 'es', label: '🇪🇸 Español' },
        { code: 'en', label: '🇺🇸 English' },
        { code: 'he', label: '🇮🇱 עִבְרִית (Hebreo)' },
        { code: 'zh', label: '🇨🇳 中文 (Chino)' },
        { code: 'hi', label: '🇮🇳 हिन्दी (Hindi)' },
        { code: 'ar', label: '🇸🇦 العربية (Árabe)' },
        { code: 'fr', label: '🇫🇷 Français' },
        { code: 'pt', label: '🇧🇷 Português' },
        { code: 'ru', label: '🇷🇺 Русский' },
        { code: 'ja', label: '🇯🇵 日本語 (Japonés)' },
        { code: 'de', label: '🇩🇪 Deutsch' }
    ],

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
        this.$nextTick(() => this.actualizarPreviewGato());
    },
    actualizarPreviewGato() {
        const c = this.$refs && this.$refs.catPreviewCanvas;
        if (c && this.configForm && this.configForm.gatoConfig) {
            window.CyberCatMascot.renderPreviewCanvas(c, this.configForm.gatoConfig);
        }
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
        this.$nextTick(() => this.actualizarPreviewGato());
    },
    actualizarPreviewGato() {
        const c = this.$refs && this.$refs.catPreviewCanvas;
        if (c && this.configForm && this.configForm.gatoConfig) {
            window.CyberCatMascot.renderPreviewCanvas(c, this.configForm.gatoConfig);
        }
    },
    cancelarRecorteFoto() {
        this.configForm.fotoPerfil = this.avatarEditor.fotoAnterior || '';
        this.avatarEditor.editando = false;
        this.avatarEditor.zoom = 1;
        this.avatarEditor.offsetX = 0;
        this.avatarEditor.offsetY = 0;
        window.CyberAvatarCropper.limpiar(this.$refs && this.$refs.avatarCanvas);
        this.$nextTick(() => this.actualizarPreviewGato());
    },
    actualizarPreviewGato() {
        const c = this.$refs && this.$refs.catPreviewCanvas;
        if (c && this.configForm && this.configForm.gatoConfig) {
            window.CyberCatMascot.renderPreviewCanvas(c, this.configForm.gatoConfig);
        }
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
    vx: 0,
    vy: 0,
    dir: 1, // 1 = derecha, -1 = izquierda
    state: 'walk', // 'walk' | 'sit' | 'sleep' | 'meow' | 'drag' | 'thrown' | 'returning'
    currentSprite: 'walk1',
    custom: { color: 'negro', lentes: false, gorro: false, collar: false, corbatin: false, bufanda: false },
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
    lastPointerX: 0,
    lastPointerY: 0,
    lastPointerTime: 0,
    dragOriginX: 40,
    dragOriginY: 0,
    returnStartX: 40,
    returnStartY: 0,
    returnProgress: 0,

    colorThemes: {
        negro:   { o: '#05070b', k: '#1e232c', g: '#2d3544', p: '#f9a8d4', v: '#22c55e', e: '#052e16' },
        blanco:  { o: '#475569', k: '#f8fafc', g: '#e2e8f0', p: '#f472b6', v: '#38bdf8', e: '#0c4a6e' },
        naranja: { o: '#7c2d12', k: '#f97316', g: '#fdba74', p: '#fda4af', v: '#22c55e', e: '#052e16' },
        tricolor:{ o: '#334155', k: '#f8fafc', g: '#ea580c', p: '#f472b6', v: '#22c55e', e: '#052e16', alt: '#111827' },
        sphynx:  { o: '#9d174d', k: '#fbcfe8', g: '#f9a8d4', p: '#f43f5e', v: '#38bdf8', e: '#1e3a8a' },
        siames:  { o: '#451a03', k: '#fef3c7', g: '#78350f', p: '#f472b6', v: '#38bdf8', e: '#0c4a6e' }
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
            this.lastPointerX = pt.clientX;
            this.lastPointerY = pt.clientY;
            this.lastPointerTime = performance.now();
            this.vx = 0;
            this.vy = 0;
            this.dragOriginX = this.x;
            this.dragOriginY = this.yOffset;
        };

        const onMove = (e) => {
            if (!this.pointerDown) return;
            const pt = getPt(e);
            const nowT = performance.now();
            const dtMs = Math.max(8, nowT - this.lastPointerTime);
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
                const instVx = ((pt.clientX - this.lastPointerX) / dtMs) * 16;
                const instVy = ((pt.clientY - this.lastPointerY) / dtMs) * 16;
                this.vx = this.vx * 0.45 + instVx * 0.55;
                this.vy = this.vy * 0.45 + instVy * 0.55;
                this.lastPointerX = pt.clientX;
                this.lastPointerY = pt.clientY;
                this.lastPointerTime = nowT;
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
                const speed = Math.hypot(this.vx, this.vy);
                if (speed > 2.2) {
                    this.vx = Math.max(-28, Math.min(28, this.vx));
                    this.vy = Math.max(-28, Math.min(24, this.vy));
                    this.state = 'thrown';
                    this.bubble.textContent = '¡Wiii! 🚀';
                } else {
                    this.returnStartX = this.x;
                    this.returnStartY = this.yOffset;
                    this.returnProgress = 0;
                    this.state = 'returning';
                    this.bubble.textContent = '¡Wiii! 🐾';
                }
                this.bubbleTimer = 2600;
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

    isAllowedForRole(mascotaCfg, rol) {
        if (!mascotaCfg || mascotaCfg.activo === false) return false;
        const alc = mascotaCfg.alcance || 'todos';
        if (alc === 'ninguno') return false;
        if (alc === 'todos') return true;
        return alc === rol;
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

    setCustom(cfg) {
        if (!cfg || typeof cfg !== 'object') return;
        this.custom = {
            color: this.colorThemes[cfg.color] ? cfg.color : 'negro',
            lentes: Boolean(cfg.lentes),
            gorro: Boolean(cfg.gorro),
            collar: Boolean(cfg.collar),
            corbatin: Boolean(cfg.corbatin),
            bufanda: Boolean(cfg.bufanda)
        };
        if (this.canvas) this.dibujarSprite(this.currentSprite || 'walk1');
    },

    renderPreviewCanvas(canvasEl, cfg) {
        if (!canvasEl) return;
        this.dibujarSpriteEnCanvas(canvasEl, 'sit1', cfg || this.custom);
    },

    dibujarSprite(nombre) {
        this.currentSprite = nombre;
        this.dibujarSpriteEnCanvas(this.canvas, nombre, this.custom);
    },

    dibujarSpriteEnCanvas(canvasEl, nombre, cfg) {
        if (!canvasEl) return;
        nombre = String(nombre || 'walk1');
        const ctx = canvasEl.getContext('2d');
        const c = cfg || this.custom || {};
        const colorKey = this.colorThemes[c.color] ? c.color : 'negro';
        const theme = this.colorThemes[colorKey];
        const isTricolor = colorKey === 'tricolor';
        const isSiames = colorKey === 'siames';
        const isNaranja = colorKey === 'naranja';
        const isSphynx = colorKey === 'sphynx';

        ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
        ctx.save();
        ctx.scale(canvasEl.width / 144, canvasEl.height / 144);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        const fillMain = theme.k;
        const fillChest = theme.g;
        const strokeCol = theme.o;
        const earPink = theme.p;
        const eyeCol = theme.v;
        const pupilCol = theme.e;
        const darkPoint = isSiames ? '#4a2511' : fillMain;

        // Sombra suave en el suelo
        if (nombre !== 'held') {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
            ctx.beginPath();
            ctx.ellipse(72, 132, 38, 7, 0, 0, Math.PI * 2);
            ctx.fill();
        }

        // Helper para dibujar bigotes (whiskers)
        const drawWhiskers = (cx, cy, spread = 1) => {
            ctx.strokeStyle = colorKey === 'negro' ? '#cbd5e1' : '#475569';
            ctx.lineWidth = 1.6;
            // Izquierda
            [[-4, -2], [-6, 2], [-4, 6]].forEach(([dy1, dy2]) => {
                ctx.beginPath();
                ctx.moveTo(cx - 12 * spread, cy + dy1 * 0.4);
                ctx.quadraticCurveTo(cx - 24 * spread, cy + dy1, cx - 33 * spread, cy + dy2);
                ctx.stroke();
            });
            // Derecha
            [[-4, -2], [-6, 2], [-4, 6]].forEach(([dy1, dy2]) => {
                ctx.beginPath();
                ctx.moveTo(cx + 12 * spread, cy + dy1 * 0.4);
                ctx.quadraticCurveTo(cx + 24 * spread, cy + dy1, cx + 33 * spread, cy + dy2);
                ctx.stroke();
            });
        };

        // Helper para dibujar ojos expresivos
        const drawEye = (ex, ey, r, mode = 'open') => {
            if (mode === 'sleep' || mode === 'blink') {
                ctx.strokeStyle = strokeCol;
                ctx.lineWidth = 2.6;
                ctx.beginPath();
                ctx.arc(ex, ey + 1, r * 0.85, 0.15 * Math.PI, 0.85 * Math.PI);
                ctx.stroke();
                return;
            }
            ctx.fillStyle = eyeCol;
            ctx.strokeStyle = strokeCol;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.ellipse(ex, ey, r, r * 1.12, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Pupila
            ctx.fillStyle = pupilCol;
            ctx.beginPath();
            if (mode === 'wide') {
                ctx.arc(ex, ey, r * 0.58, 0, Math.PI * 2);
            } else {
                ctx.ellipse(ex, ey, r * 0.38, r * 0.78, 0, 0, Math.PI * 2);
            }
            ctx.fill();

            // Brillo
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(ex - r * 0.28, ey - r * 0.34, r * 0.25, 0, Math.PI * 2);
            ctx.fill();
        };

        // Helper para dibujar accesorios de cuello
        const drawNeckAccessories = (nx, ny, w) => {
            if (c.collar) {
                ctx.fillStyle = '#ef4444';
                ctx.strokeStyle = '#7f1d1d';
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.roundRect(nx - w, ny - 4, w * 2, 7, 3.5);
                ctx.fill();
                ctx.stroke();
                // Cascabel dorado
                ctx.fillStyle = '#fbbf24';
                ctx.strokeStyle = '#92400e';
                ctx.beginPath();
                ctx.arc(nx + 2, ny + 6, 4.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            }
            if (c.bufanda) {
                ctx.fillStyle = '#0ea5e9';
                ctx.strokeStyle = '#0c4a6e';
                ctx.lineWidth = 1.8;
                ctx.beginPath();
                ctx.roundRect(nx - w - 2, ny - 5, (w + 2) * 2, 10, 5);
                ctx.fill();
                ctx.stroke();
                // Punta colgante de bufanda
                ctx.beginPath();
                ctx.roundRect(nx - w + 2, ny + 3, 10, 18, 4);
                ctx.fill();
                ctx.stroke();
                // Rayas blancas
                ctx.fillStyle = '#e0f2fe';
                ctx.fillRect(nx - w + 3, ny + 10, 8, 3);
                ctx.fillRect(nx - 4, ny - 4, 4, 8);
            }
            if (c.corbatin) {
                ctx.fillStyle = '#a855f7';
                ctx.strokeStyle = '#581c87';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.moveTo(nx, ny + 1);
                ctx.lineTo(nx - 11, ny - 5);
                ctx.lineTo(nx - 11, ny + 7);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(nx, ny + 1);
                ctx.lineTo(nx + 11, ny - 5);
                ctx.lineTo(nx + 11, ny + 7);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(nx, ny + 1, 3.2, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            }
        };

        // Helper para lentes y gorro
        const drawHeadAccessories = (hx, hy, eyeOffsetX, eyeY, eyeSpread) => {
            if (c.gorro) {
                ctx.fillStyle = '#ef4444';
                ctx.strokeStyle = '#7f1d1d';
                ctx.lineWidth = 1.8;
                ctx.beginPath();
                ctx.arc(hx, hy - 14, 16, Math.PI, 0);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                // Borde blanco del gorro
                ctx.fillStyle = '#f8fafc';
                ctx.beginPath();
                ctx.roundRect(hx - 18, hy - 16, 36, 7, 3.5);
                ctx.fill();
                ctx.stroke();
                // Pompón
                ctx.fillStyle = '#fbbf24';
                ctx.beginPath();
                ctx.arc(hx, hy - 31, 5, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            }
            if (c.lentes && !nombre.startsWith('sleep')) {
                ctx.fillStyle = '#0f172a';
                ctx.strokeStyle = '#334155';
                ctx.lineWidth = 1.6;
                const lx = hx + eyeOffsetX - eyeSpread;
                const rx = hx + eyeOffsetX + eyeSpread;
                // Puente
                ctx.beginPath();
                ctx.moveTo(lx + 7, eyeY - 2);
                ctx.lineTo(rx - 7, eyeY - 2);
                ctx.stroke();
                // Lentes
                [lx, rx].forEach((gx) => {
                    ctx.fillStyle = '#0f172a';
                    ctx.beginPath();
                    ctx.roundRect(gx - 9, eyeY - 6, 18, 12, 4);
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
                    ctx.fillRect(gx - 6, eyeY - 4, 5, 3);
                });
            }
        };

        if (nombre.startsWith('walk')) {
            // CAMINATA SUAVE EN 4 PATAS (60fps continuo)
            const phase = nombre === 'walk'
                ? ((this.frame || 0) * 0.0085) % (Math.PI * 2)
                : (((parseInt(nombre.replace('walk', ''), 10) || 1) - 1) / 4) * Math.PI * 2;
            const bob = Math.abs(Math.sin(phase)) * 1.8;
            const tailWag = Math.sin(phase * 0.8) * 5;

            // Cola curvada trasera suave
            ctx.strokeStyle = darkPoint;
            ctx.lineWidth = 8.5;
            ctx.beginPath();
            ctx.moveTo(39, 85 - bob);
            ctx.bezierCurveTo(20, 77 - bob, 16, 48 + tailWag, 28, 40 + tailWag);
            ctx.stroke();
            ctx.strokeStyle = strokeCol;
            ctx.lineWidth = 1.8;
            ctx.stroke();

            // Helper para patas articuladas con elevación natural al dar el paso
            const drawLeg = (xTop, legPhase, col) => {
                const stride = Math.sin(legPhase) * 6.5;
                const lift = Math.max(0, -Math.cos(legPhase)) * 4.5;
                const xBot = xTop + stride;
                const yBot = 125 - lift;
                const kneeX = (xTop + xBot) / 2 + stride * 0.25;
                const kneeY = 110 - bob - lift * 0.5;

                ctx.strokeStyle = strokeCol;
                ctx.lineWidth = 1.9;
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.moveTo(xTop - 4.5, 95 - bob);
                ctx.quadraticCurveTo(kneeX - 4.5, kneeY, xBot - 4.5, yBot - 1);
                ctx.arc(xBot, yBot, 5, Math.PI, 0, true);
                ctx.quadraticCurveTo(kneeX + 4.5, kneeY, xTop + 4.5, 95 - bob);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            };

            // Patas del fondo (opuestas)
            drawLeg(46, phase + Math.PI, isSiames ? '#4a2511' : fillChest);
            drawLeg(80, phase, isSiames ? '#4a2511' : fillChest);

            // Cuerpo
            ctx.fillStyle = fillMain;
            ctx.strokeStyle = strokeCol;
            ctx.lineWidth = 2.1;
            ctx.beginPath();
            ctx.ellipse(65, 87 - bob, 30, 19, -0.04, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Manchas tricolor / rayas
            if (isTricolor) {
                ctx.fillStyle = '#f97316';
                ctx.beginPath(); ctx.ellipse(53, 79 - bob, 10, 7, 0.3, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#111827';
                ctx.beginPath(); ctx.ellipse(72, 89 - bob, 9, 6, -0.2, 0, Math.PI * 2); ctx.fill();
            } else if (isNaranja) {
                ctx.strokeStyle = '#c2410c';
                ctx.lineWidth = 2.4;
                [51, 61, 71].forEach((sx) => {
                    ctx.beginPath(); ctx.moveTo(sx, 69 - bob); ctx.lineTo(sx - 2, 78 - bob); ctx.stroke();
                });
            }

            // Patas cercanas (primer plano)
            drawLeg(50, phase, isSiames ? '#4a2511' : fillMain);
            drawLeg(84, phase + Math.PI, isSiames ? '#4a2511' : fillMain);

            // Pecho esponjoso
            ctx.fillStyle = fillChest;
            ctx.beginPath();
            ctx.ellipse(87, 89 - bob, 10, 12, 0.15, 0, Math.PI * 2);
            ctx.fill();

            // Cabeza proporcionada y orejas simétricas cómodas
            const hx = 94, hy = 60 - bob;

            // Oreja izquierda (atrás)
            ctx.fillStyle = darkPoint;
            ctx.strokeStyle = strokeCol;
            ctx.lineWidth = 1.9;
            ctx.beginPath();
            ctx.moveTo(hx - 15, hy - 11);
            ctx.quadraticCurveTo(hx - 12, hy - 32, hx - 1, hy - 17);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
            ctx.fillStyle = earPink;
            ctx.beginPath();
            ctx.moveTo(hx - 12, hy - 12);
            ctx.quadraticCurveTo(hx - 10, hy - 25, hx - 3, hy - 16);
            ctx.closePath();
            ctx.fill();

            // Cabeza redonda
            ctx.fillStyle = fillMain;
            ctx.beginPath();
            ctx.ellipse(hx, hy, 22, 19.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            if (isSiames) {
                ctx.fillStyle = '#4a2511';
                ctx.beginPath();
                ctx.ellipse(hx + 5, hy + 2, 14, 12, 0, 0, Math.PI * 2);
                ctx.fill();
            }

            // Oreja derecha (adelante)
            ctx.fillStyle = darkPoint;
            ctx.beginPath();
            ctx.moveTo(hx + 3, hy - 16);
            ctx.quadraticCurveTo(hx + 12, hy - 33, hx + 17, hy - 11);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
            ctx.fillStyle = earPink;
            ctx.beginPath();
            ctx.moveTo(hx + 5, hy - 15);
            ctx.quadraticCurveTo(hx + 11, hy - 27, hx + 14, hy - 13);
            ctx.closePath();
            ctx.fill();

            // Ojos (vista 3/4)
            drawEye(hx + 2, hy - 1, 4.2, 'open');
            drawEye(hx + 14, hy - 1, 4.0, 'open');

            // Nariz y boca
            ctx.fillStyle = earPink;
            ctx.beginPath();
            ctx.moveTo(hx + 7, hy + 5); ctx.lineTo(hx + 12, hy + 5); ctx.lineTo(hx + 9.5, hy + 8.5); ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = strokeCol;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(hx + 9.5, hy + 8.5);
            ctx.quadraticCurveTo(hx + 6, hy + 12, hx + 4, hy + 10);
            ctx.moveTo(hx + 9.5, hy + 8.5);
            ctx.quadraticCurveTo(hx + 13, hy + 12, hx + 15, hy + 10);
            ctx.stroke();

            drawWhiskers(hx + 7, hy + 6, 0.78);
            drawNeckAccessories(hx - 6, hy + 18, 13);
            drawHeadAccessories(hx, hy, 8, hy - 1, 6);

        } else if (nombre.startsWith('sleep')) {
            // DORMIDO ACURRUCADO
            const breathe = nombre === 'sleep2' ? 1.5 : 0;
            const cx = 72, cy = 104 + breathe * 0.4;

            // Cuerpo acurrucado
            ctx.fillStyle = fillMain;
            ctx.strokeStyle = strokeCol;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.ellipse(cx, cy, 38, 22 - breathe * 0.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            if (isTricolor) {
                ctx.fillStyle = '#f97316';
                ctx.beginPath(); ctx.ellipse(cx - 14, cy - 8, 11, 8, 0.2, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#111827';
                ctx.beginPath(); ctx.ellipse(cx + 15, cy - 6, 10, 7, -0.2, 0, Math.PI * 2); ctx.fill();
            }

            // Cola envuelta
            ctx.strokeStyle = darkPoint;
            ctx.lineWidth = 9;
            ctx.beginPath();
            ctx.moveTo(cx + 32, cy + 4);
            ctx.quadraticCurveTo(cx + 42, cy + 20, cx + 6, cy + 20);
            ctx.stroke();
            ctx.strokeStyle = strokeCol;
            ctx.lineWidth = 2;
            ctx.stroke();

            // Cabeza apoyada
            const hx = cx - 10, hy = cy - 6;
            ctx.fillStyle = fillMain;
            ctx.beginPath();
            ctx.ellipse(hx, hy, 21, 17, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Orejas
            [[-16, -24, -4], [4, -24, 16]].forEach(([x1, yTip, x2]) => {
                ctx.fillStyle = darkPoint;
                ctx.beginPath();
                ctx.moveTo(hx + x1, hy - 8); ctx.lineTo(hx + (x1 + x2) / 2, hy + yTip); ctx.lineTo(hx + x2, hy - 8); ctx.closePath();
                ctx.fill(); ctx.stroke();
            });

            drawEye(hx - 7, hy - 1, 4.2, 'sleep');
            drawEye(hx + 7, hy - 1, 4.2, 'sleep');
            ctx.fillStyle = earPink;
            ctx.beginPath();
            ctx.arc(hx, hy + 4, 2.4, 0, Math.PI * 2);
            ctx.fill();
            drawWhiskers(hx, hy + 4, 0.85);
            drawHeadAccessories(hx, hy, 0, hy - 1, 7);

        } else {
            // SENTADO / MAULLANDO / SOSTENIDO ('sit1', 'sit2', 'sitBlink', 'meow', 'held')
            const isHeld = nombre === 'held';
            const isMeow = nombre === 'meow';
            const isBlink = nombre === 'sitBlink';
            const tailSide = nombre === 'sit2' ? 14 : 6;

            // Cola lateral animada
            ctx.strokeStyle = darkPoint;
            ctx.lineWidth = 9;
            ctx.beginPath();
            if (isHeld) {
                ctx.moveTo(72, 102);
                ctx.bezierCurveTo(106, 110, 120, 92, 114, 74);
            } else {
                ctx.moveTo(92, 114);
                ctx.bezierCurveTo(122, 112, 128 - tailSide, 78, 112 - tailSide * 0.4, 68);
            }
            ctx.stroke();
            ctx.strokeStyle = strokeCol;
            ctx.lineWidth = 2;
            ctx.stroke();

            // Patas traseras (muslos)
            ctx.fillStyle = isSiames ? '#4a2511' : fillMain;
            ctx.strokeStyle = strokeCol;
            ctx.lineWidth = 2;
            if (!isHeld) {
                ctx.beginPath(); ctx.ellipse(52, 112, 13, 16, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                ctx.beginPath(); ctx.ellipse(92, 112, 13, 16, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            } else {
                // Patitas colgando
                ctx.beginPath(); ctx.roundRect(54, 106, 11, 24, 5); ctx.fill(); ctx.stroke();
                ctx.beginPath(); ctx.roundRect(79, 106, 11, 24, 5); ctx.fill(); ctx.stroke();
            }

            // Cuerpo sentado
            ctx.fillStyle = fillMain;
            ctx.beginPath();
            ctx.ellipse(72, 96, 24, 28, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            if (isTricolor) {
                ctx.fillStyle = '#f97316';
                ctx.beginPath(); ctx.ellipse(57, 94, 8, 11, 0.2, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#111827';
                ctx.beginPath(); ctx.ellipse(86, 98, 8, 10, -0.2, 0, Math.PI * 2); ctx.fill();
            }

            // Pecho esponjoso
            ctx.fillStyle = fillChest;
            ctx.beginPath();
            ctx.ellipse(72, 94, 13, 18, 0, 0, Math.PI * 2);
            ctx.fill();

            // Patas delanteras
            ctx.fillStyle = isSiames ? '#4a2511' : fillMain;
            ctx.strokeStyle = strokeCol;
            ctx.lineWidth = 2;
            if (isHeld) {
                ctx.beginPath(); ctx.roundRect(42, 78, 10, 22, 5); ctx.fill(); ctx.stroke();
                ctx.beginPath(); ctx.roundRect(92, 78, 10, 22, 5); ctx.fill(); ctx.stroke();
            } else {
                ctx.beginPath(); ctx.roundRect(58, 96, 10, 31, 5); ctx.fill(); ctx.stroke();
                ctx.beginPath(); ctx.roundRect(76, 96, 10, 31, 5); ctx.fill(); ctx.stroke();
            }

            // Cabeza frontal
            const hx = 72, hy = 52;
            // Orejas
            [[-22, -32, -5], [5, -32, 22]].forEach(([x1, yTip, x2]) => {
                ctx.fillStyle = darkPoint;
                ctx.beginPath();
                ctx.moveTo(hx + x1, hy - 8); ctx.lineTo(hx + (x1 + x2) / 2, hy + yTip); ctx.lineTo(hx + x2, hy - 8); ctx.closePath();
                ctx.fill(); ctx.stroke();
                ctx.fillStyle = earPink;
                ctx.beginPath();
                ctx.moveTo(hx + x1 * 0.78, hy - 9); ctx.lineTo(hx + (x1 + x2) / 2, hy + yTip * 0.78); ctx.lineTo(hx + x2 * 0.78, hy - 9); ctx.closePath();
                ctx.fill();
            });

            // Cara redonda con mejillas
            ctx.fillStyle = fillMain;
            ctx.beginPath();
            ctx.ellipse(hx, hy, 26, 22, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            if (isSiames) {
                ctx.fillStyle = '#4a2511';
                ctx.beginPath();
                ctx.ellipse(hx, hy + 2, 16, 13, 0, 0, Math.PI * 2);
                ctx.fill();
            } else if (isSphynx) {
                ctx.strokeStyle = '#db2777';
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.moveTo(hx - 6, hy - 14); ctx.lineTo(hx + 6, hy - 14);
                ctx.moveTo(hx - 4, hy - 11); ctx.lineTo(hx + 4, hy - 11);
                ctx.stroke();
            }

            // Ojos
            const eyeMode = isBlink ? 'blink' : (isHeld ? 'wide' : 'open');
            drawEye(hx - 10, hy - 2, 4.6, eyeMode);
            drawEye(hx + 10, hy - 2, 4.6, eyeMode);

            // Nariz
            ctx.fillStyle = earPink;
            ctx.beginPath();
            ctx.moveTo(hx - 3.5, hy + 5); ctx.lineTo(hx + 3.5, hy + 5); ctx.lineTo(hx, hy + 9); ctx.closePath();
            ctx.fill();

            // Boca (:3 o maullido)
            ctx.strokeStyle = strokeCol;
            ctx.lineWidth = 1.6;
            if (isMeow) {
                ctx.fillStyle = '#be185d';
                ctx.beginPath();
                ctx.ellipse(hx, hy + 13, 4.5, 5, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            } else {
                ctx.beginPath();
                ctx.moveTo(hx, hy + 9);
                ctx.quadraticCurveTo(hx - 4, hy + 13, hx - 7, hy + 10);
                ctx.moveTo(hx, hy + 9);
                ctx.quadraticCurveTo(hx + 4, hy + 13, hx + 7, hy + 10);
                ctx.stroke();
            }

            drawWhiskers(hx, hy + 6, 1);
            drawNeckAccessories(hx, hy + 21, 15);
            drawHeadAccessories(hx, hy, 0, hy - 2, 10);
        }

        ctx.restore();
    },

    loop(now) {
        if (!this.enabled) return;
        const rawDt = now - this.lastTick;
        const dt = Number.isFinite(rawDt) ? Math.min(50, Math.max(0, rawDt)) : 16;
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
        } else if (this.state === 'thrown') {
            const step = dt / 16.6;
            this.vy += 0.65 * step;
            this.vx *= Math.pow(0.99, step);
            this.x += this.vx * step;
            this.yOffset += this.vy * step;

            const maxX = Math.max(40, window.innerWidth - 165);
            const minY = -(window.innerHeight - 170);
            if (this.x >= maxX) { this.x = maxX; this.vx *= -0.7; this.dir = -1; }
            if (this.x <= 8) { this.x = 8; this.vx *= -0.7; this.dir = 1; }
            if (this.yOffset < minY) { this.yOffset = minY; this.vy *= -0.6; }

            if (this.yOffset >= 0) {
                this.yOffset = 0;
                if (Math.abs(this.vy) > 3.2) {
                    this.vy *= -0.45;
                    this.vx *= 0.78;
                } else {
                    this.vy = 0;
                    this.vx *= 0.7;
                    if (Math.abs(this.vx) < 0.8) {
                        this.vx = 0;
                        this.state = 'sit';
                        this.stateTimer = 90;
                    }
                }
            }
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

            this.dibujarSprite('walk');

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

// =============================================================================
// 8. CURSOR PATITA DE GATO PARA CLIENTES
// =============================================================================
window.CyberPawCursor = {
    enabled: false,
    bound: false,
    setEnabled(activo) {
        this.enabled = Boolean(activo);
        if (this.enabled) {
            document.body.classList.add('cursor-patita');
            if (!this.bound) {
                this.bound = true;
                window.addEventListener('mousedown', () => {
                    if (this.enabled) document.body.classList.add('cursor-patita-apretando');
                });
                window.addEventListener('mouseup', () => {
                    document.body.classList.remove('cursor-patita-apretando');
                });
            }
        } else {
            document.body.classList.remove('cursor-patita', 'cursor-patita-apretando');
        }
    }
};

// =============================================================================
// 9. GENERADOR DE PDF (BOLETO RESERVA CON QR FICTICIO + BOLETA CIERRE DE CAJA)
// =============================================================================
window.CyberPDF = {
    dibujarQRFicticio(doc, x, y, size, seedStr) {
        const grid = 21;
        const cell = size / grid;
        doc.setFillColor(255, 255, 255);
        doc.rect(x - 2, y - 2, size + 4, size + 4, 'F');
        doc.setFillColor(15, 23, 42);

        const drawFinder = (fx, fy) => {
            doc.rect(x + fx * cell, y + fy * cell, 7 * cell, 7 * cell, 'F');
            doc.setFillColor(255, 255, 255);
            doc.rect(x + (fx + 1) * cell, y + (fy + 1) * cell, 5 * cell, 5 * cell, 'F');
            doc.setFillColor(15, 23, 42);
            doc.rect(x + (fx + 2) * cell, y + (fy + 2) * cell, 3 * cell, 3 * cell, 'F');
        };
        drawFinder(0, 0);
        drawFinder(grid - 7, 0);
        drawFinder(0, grid - 7);

        let seed = 0;
        const s = String(seedStr || 'CYBERCATE');
        for (let i = 0; i < s.length; i++) seed = (seed * 31 + s.charCodeAt(i)) >>> 0;

        for (let r = 0; r < grid; r++) {
            for (let c = 0; c < grid; c++) {
                const inFinder = (r < 8 && c < 8) || (r < 8 && c >= grid - 8) || (r >= grid - 8 && c < 8);
                if (inFinder) continue;
                seed = (seed * 1664525 + 1013904223) >>> 0;
                if ((seed % 10) < 5) {
                    doc.rect(x + c * cell, y + r * cell, cell, cell, 'F');
                }
            }
        }
    },

    descargarBoletoReserva(reserva) {
        if (!window.jspdf || !window.jspdf.jsPDF) {
            window.CyberToast.show('No se pudo cargar el generador de PDF.', 'error');
            return;
        }
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ unit: 'mm', format: [110, 175] });

        doc.setFillColor(15, 23, 42);
        doc.rect(0, 0, 110, 28, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(16);
        doc.text('CyberCate - Boleto de Reserva', 55, 13, { align: 'center' });
        doc.setFontSize(9);
        doc.setTextColor(148, 163, 184);
        doc.text('Comprobante Oficial de Reserva (Simulado)', 55, 21, { align: 'center' });

        doc.setTextColor(15, 23, 42);
        doc.setFontSize(10);
        let y = 38;
        const row = (label, val) => {
            doc.setFont(undefined, 'bold');
            doc.text(label, 10, y);
            doc.setFont(undefined, 'normal');
            doc.text(String(val || '—').slice(0, 34), 44, y);
            y += 8;
        };

        row('N° Reserva:', '#' + (reserva.id || '000'));
        row('Cliente:', reserva.nombre || 'Cliente');
        row('Fecha / Hora:', (reserva.fecha || '').replace('T', ' '));
        row('Duracion:', (reserva.horas || 1) + ' hora(s)');
        row('Gato elegido:', reserva.gato || 'Sin acompañante');
        row('Detalle:', reserva.extras || 'PC estándar');
        if (reserva.esCumpleanos) row('Beneficio:', 'Descuento Cumpleaños -20%');

        doc.setDrawColor(203, 213, 225);
        doc.line(10, y + 1, 100, y + 1);
        y += 9;
        doc.setFontSize(13);
        doc.setFont(undefined, 'bold');
        doc.text('TOTAL PAGADO: $' + Number(reserva.monto || 0).toLocaleString(), 55, y, { align: 'center' });

        y += 8;
        this.dibujarQRFicticio(doc, 35, y, 40, `RES-${reserva.id}-${reserva.nombre}`);
        doc.setFontSize(8);
        doc.setFont(undefined, 'normal');
        doc.setTextColor(100, 116, 139);
        doc.text('Presenta este boleto al llegar a CyberCate', 55, y + 46, { align: 'center' });

        doc.save(`Boleto_CyberCate_${reserva.id || 'reserva'}.pdf`);
    },

    descargarReporteCierre(cierre, sesiones, tarifas) {
        if (!window.jspdf || !window.jspdf.jsPDF) {
            window.CyberToast.show('No se pudo cargar el generador de PDF.', 'error');
            return;
        }
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        doc.setFillColor(15, 23, 42);
        doc.rect(0, 0, 210, 28, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(16);
        doc.text('CyberCate - Boleta y Cierre de Caja del Dia', 14, 13);
        doc.setFontSize(10);
        doc.setTextColor(148, 163, 184);
        doc.text(`Cierre: ${cierre.fechaStr || new Date().toLocaleString()}  |  Encargado: ${cierre.encargado || 'Turno'}`, 14, 21);

        let y = 38;
        doc.setTextColor(15, 23, 42);
        doc.setFontSize(11);
        doc.setFont(undefined, 'bold');
        doc.text(`Total Recaudado: $${Number(cierre.montoTotal || 0).toLocaleString()}   (${(sesiones || []).length} transacciones)`, 14, y);
        y += 10;

        doc.setFontSize(9);
        doc.setFillColor(226, 232, 240);
        doc.rect(14, y - 5, 182, 7, 'F');
        doc.text('Cliente', 16, y);
        doc.text('PC', 62, y);
        doc.text('Horas (Base)', 84, y);
        doc.text('Agregados (Gato/Beb/Snk)', 116, y);
        doc.text('Total', 178, y);
        y += 7;

        doc.setFont(undefined, 'normal');
        const horaBase = Number((tarifas && tarifas.horaBase) || 2500);
        for (const s of (sesiones || [])) {
            if (y > 275) { doc.addPage(); y = 20; }
            const agr = `${s.gato && s.gato !== 'Sin acompañante' ? s.gato : '-'} | B:${s.bebidas || 0} S:${s.snacks || 0}`;
            doc.text(String(s.nombre || '').slice(0, 22), 16, y);
            doc.text(String(s.pc || ''), 62, y);
            doc.text(`${s.horas || 1}h ($${horaBase.toLocaleString()})`, 84, y);
            doc.text(agr.slice(0, 28), 116, y);
            doc.text(`$${Number(s.monto || 0).toLocaleString()}`, 178, y);
            y += 7;
        }

        doc.save(`Cierre_Caja_CyberCate_${Date.now()}.pdf`);
    }
};

document.addEventListener('DOMContentLoaded', () => {
    window.CyberFooter.init();
    if (document.body.classList.contains('layout-panel')) {
        window.CyberCatMascot.init();
        const u = window.CyberAuth.getUser();
        if (u && u.gatoConfig) window.CyberCatMascot.setCustom(u.gatoConfig);
    }
});

// =============================================================================
// 10. VFX EXAGERADO DE ANIQUILACIÓN CUÁNTICA (ELIMINAR SUGERENCIAS EN ADMIN)
// =============================================================================
window.CyberDestroyFX = {
    playAudio(isMass) {
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return;
            const ctx = new Ctx();
            const now = ctx.currentTime;

            // 1. Radar pings + sub-bass riser
            [0, 0.11, 0.22, 0.33].forEach((offset, i) => {
                const o = ctx.createOscillator();
                const g = ctx.createGain();
                o.type = 'sine';
                o.frequency.setValueAtTime(760 + i * 240, now + offset);
                g.gain.setValueAtTime(0.06, now + offset);
                g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.08);
                o.connect(g); g.connect(ctx.destination);
                o.start(now + offset); o.stop(now + offset + 0.09);
            });

            // 2. Acorde armónico de carga orbital
            [160, 240, 320, 480].forEach((baseF) => {
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(baseF, now + 0.25);
                osc.frequency.exponentialRampToValueAtTime(baseF * 3.4, now + 0.88);
                g.gain.setValueAtTime(0.005, now + 0.25);
                g.gain.linearRampToValueAtTime(0.045, now + 0.82);
                g.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
                osc.connect(g); g.connect(ctx.destination);
                osc.start(now + 0.25); osc.stop(now + 0.95);
            });

            // 3. Singularity Bass Drop + Explosión Masiva
            const boom = ctx.createOscillator();
            const bg = ctx.createGain();
            boom.type = 'triangle';
            boom.frequency.setValueAtTime(isMass ? 220 : 180, now + 0.88);
            boom.frequency.exponentialRampToValueAtTime(24, now + 1.75);
            bg.gain.setValueAtTime(0.28, now + 0.88);
            bg.gain.exponentialRampToValueAtTime(0.001, now + 1.8);
            boom.connect(bg); bg.connect(ctx.destination);
            boom.start(now + 0.88); boom.stop(now + 1.82);

            const dur = isMass ? 1.1 : 0.8;
            const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
            const ch = buf.getChannelData(0);
            for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / ch.length, 1.3);
            const noise = ctx.createBufferSource();
            noise.buffer = buf;
            const ng = ctx.createGain();
            ng.gain.setValueAtTime(0.2, now + 0.88);
            ng.gain.exponentialRampToValueAtTime(0.001, now + 0.88 + dur);
            noise.connect(ng); ng.connect(ctx.destination);
            noise.start(now + 0.88);

            // 4. Arpegio cristalino final
            [1046, 1318, 1568, 2093].forEach((f, i) => {
                const o = ctx.createOscillator();
                const g = ctx.createGain();
                o.type = 'triangle';
                o.frequency.setValueAtTime(f, now + 1.25 + i * 0.06);
                g.gain.setValueAtTime(0.05, now + 1.25 + i * 0.06);
                g.gain.exponentialRampToValueAtTime(0.001, now + 1.55 + i * 0.06);
                o.connect(g); g.connect(ctx.destination);
                o.start(now + 1.25 + i * 0.06); o.stop(now + 1.6 + i * 0.06);
            });
        } catch {}
    },

    lanzar(targetEl, isMass = false) {
        return new Promise((resolve) => {
            this.playAudio(isMass);

            const rect = targetEl && targetEl.getBoundingClientRect
                ? targetEl.getBoundingClientRect()
                : { left: window.innerWidth / 2 - 160, top: window.innerHeight / 2 - 45, width: 320, height: 90 };
            const tx = rect.left + rect.width / 2;
            const ty = rect.top + rect.height / 2;

            if (targetEl && targetEl.classList) {
                targetEl.classList.add('cyber-annihilating');
            }
            document.body.classList.add('cyber-screen-shake');

            const canvas = document.createElement('canvas');
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            canvas.style.cssText = 'position:fixed;inset:0;z-index:99999;pointer-events:none;';
            document.body.appendChild(canvas);
            const ctx = canvas.getContext('2d');

            const cats = [
                { x: Math.max(160, Math.min(canvas.width - 160, tx)), y: Math.max(85, ty - 230), s: 1.15 },
                { x: Math.max(90, tx - 170), y: Math.max(105, ty - 175), s: 0.72 },
                { x: Math.min(canvas.width - 90, tx + 170), y: Math.max(105, ty - 175), s: 0.72 }
            ];

            const particles = [];
            const shockwaves = [];
            const vortexDots = Array.from({ length: 75 }, (_, i) => ({
                ang: (i / 75) * Math.PI * 2,
                dist: 40 + (i % 15) * 14,
                spd: 0.08 + (i % 5) * 0.03,
                col: i % 2 === 0 ? '#22d3ee' : '#f472b6'
            }));
            const colors = ['#22d3ee', '#f472b6', '#a855f7', '#fbbf24', '#34d399', '#ef4444', '#ffffff'];
            const glyphs = ['0', '1', '🐾', '✦', '⚡', '✕', '◆'];
            let exploded = false;
            let resolved = false;
            const start = performance.now();
            const totalDur = isMass ? 2150 : 1850;

            const spawnExplosion = () => {
                const count = isMass ? 380 : 240;
                for (let i = 0; i < count; i++) {
                    const ang = Math.random() * Math.PI * 2;
                    const spd = 2.5 + Math.random() * (isMass ? 22 : 16);
                    particles.push({
                        x: tx + (Math.random() - 0.5) * rect.width * 0.75,
                        y: ty + (Math.random() - 0.5) * rect.height * 0.65,
                        vx: Math.cos(ang) * spd,
                        vy: Math.sin(ang) * spd - 3.5,
                        size: 3 + Math.random() * 7,
                        color: colors[i % colors.length],
                        alpha: 1,
                        rot: Math.random() * Math.PI * 2,
                        vRot: (Math.random() - 0.5) * 0.35,
                        glyph: i % 4 === 0 ? glyphs[i % glyphs.length] : null
                    });
                }
                [0, 1, 2, 3, 4].forEach((idx) => {
                    shockwaves.push({
                        x: tx,
                        y: ty,
                        r: 10 + idx * 14,
                        maxR: (isMass ? 680 : 420) + idx * 95,
                        color: colors[idx],
                        alpha: 0.98
                    });
                });
            };

            const drawCube3D = (cx, cy, size, rx, ry, col) => {
                const pts = [
                    [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
                    [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]
                ].map(([x, y, z]) => {
                    const y1 = y * Math.cos(rx) - z * Math.sin(rx);
                    const z1 = y * Math.sin(rx) + z * Math.cos(rx);
                    const x2 = x * Math.cos(ry) + z1 * Math.sin(ry);
                    const z2 = -x * Math.sin(ry) + z1 * Math.cos(ry);
                    const k = 2.6 / (2.6 + z2 * 0.5);
                    return [cx + x2 * size * k, cy + y1 * size * k];
                });
                const edges = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
                ctx.save();
                ctx.strokeStyle = col;
                ctx.lineWidth = 1.6;
                ctx.shadowColor = col;
                ctx.shadowBlur = 12;
                ctx.beginPath();
                edges.forEach(([a, b]) => {
                    ctx.moveTo(pts[a][0], pts[a][1]);
                    ctx.lineTo(pts[b][0], pts[b][1]);
                });
                ctx.stroke();
                ctx.restore();
            };

            const drawLightning = (x1, y1, x2, y2, col) => {
                ctx.save();
                ctx.strokeStyle = col;
                ctx.shadowColor = col;
                ctx.shadowBlur = 18;
                ctx.lineWidth = 2.2;
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                const steps = 7;
                for (let i = 1; i < steps; i++) {
                    const f = i / steps;
                    ctx.lineTo(
                        x1 + (x2 - x1) * f + (Math.random() - 0.5) * 34,
                        y1 + (y2 - y1) * f + (Math.random() - 0.5) * 26
                    );
                }
                ctx.lineTo(x2, y2);
                ctx.stroke();
                ctx.restore();
            };

            const drawCyberCatHologram = (cat, alpha, chargeProg) => {
                ctx.save();
                ctx.translate(cat.x, cat.y);
                ctx.scale(cat.s, cat.s);
                ctx.globalAlpha = alpha;
                ctx.strokeStyle = '#22d3ee';
                ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
                ctx.lineWidth = 2.2;
                ctx.shadowColor = '#22d3ee';
                ctx.shadowBlur = 20;

                ctx.beginPath();
                ctx.moveTo(-34, -14); ctx.lineTo(-42, -52); ctx.lineTo(-10, -28); ctx.closePath();
                ctx.fill(); ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(34, -14); ctx.lineTo(42, -52); ctx.lineTo(10, -28); ctx.closePath();
                ctx.fill(); ctx.stroke();
                ctx.beginPath();
                ctx.ellipse(0, 0, 42, 34, 0, 0, Math.PI * 2);
                ctx.fill(); ctx.stroke();

                const eyeGlow = 4 + chargeProg * 6.5;
                ctx.fillStyle = '#f43f5e';
                ctx.shadowColor = '#f43f5e';
                ctx.shadowBlur = 24;
                ctx.beginPath(); ctx.arc(-15, -3, eyeGlow, 0, Math.PI * 2); ctx.fill();
                ctx.beginPath(); ctx.arc(15, -3, eyeGlow, 0, Math.PI * 2); ctx.fill();
                ctx.restore();
            };

            const frame = (now) => {
                const elapsed = now - start;
                const t = Math.min(1, elapsed / totalDur);
                ctx.clearRect(0, 0, canvas.width, canvas.height);

                // Fase 1 (0..880ms): Tesseract 3D + Anillos HUD + Flota de 3 Cyber-Gatos + Vórtice
                if (elapsed < 900) {
                    const p = elapsed / 900;
                    cats.forEach(c => drawCyberCatHologram(c, Math.min(1, p * 2), p));
                    drawCube3D(tx, ty, 54 * (1 - p * 0.45), elapsed * 0.005, elapsed * 0.008, '#22d3ee');
                    drawCube3D(tx, ty, 36 * (1 - p * 0.35), -elapsed * 0.007, elapsed * 0.004, '#f472b6');

                    // 3 anillos contrarrotatorios
                    [78, 56, 34].forEach((rad, idx) => {
                        ctx.save();
                        ctx.translate(tx, ty);
                        ctx.rotate(elapsed * (idx % 2 === 0 ? 0.009 : -0.013));
                        ctx.strokeStyle = colors[idx];
                        ctx.lineWidth = 2.2;
                        ctx.setLineDash([14, 9]);
                        ctx.beginPath();
                        ctx.arc(0, 0, Math.max(8, rad * (1 - p * 0.3)), 0, Math.PI * 2);
                        ctx.stroke();
                        ctx.restore();
                    });

                    // Vórtice de implosión
                    for (const vd of vortexDots) {
                        vd.ang += vd.spd;
                        vd.dist *= 0.975;
                        const vx = tx + Math.cos(vd.ang) * vd.dist;
                        const vy = ty + Math.sin(vd.ang) * vd.dist;
                        ctx.fillStyle = vd.col;
                        ctx.fillRect(vx - 1.5, vy - 1.5, 3, 3);
                    }

                    // Rayos de carga entre gatos y objetivo
                    if (elapsed > 350) {
                        cats.forEach(c => drawLightning(c.x, c.y, tx, ty, '#38bdf8'));
                    }

                    ctx.save();
                    ctx.font = 'bold 12px monospace';
                    ctx.fillStyle = '#fbbf24';
                    ctx.textAlign = 'center';
                    ctx.fillText(isMass ? '⚠ SINGULARITY MASS PURGE ARMED ⚠' : '⚡ QUANTUM TESSERACT LOCKED ⚡', tx, ty - 86);
                    ctx.restore();
                }

                // Fase 2 (840..1240ms): Triple Láser Orbital + Flash
                if (elapsed >= 840 && elapsed <= 1240) {
                    const beamAlpha = 1 - (elapsed - 840) / 400;
                    cats.forEach(c => drawCyberCatHologram(c, beamAlpha, 1));
                    ctx.save();
                    ctx.globalCompositeOperation = 'lighter';
                    cats.forEach((cat) => {
                        [[-15 * cat.s, '#22d3ee'], [15 * cat.s, '#f472b6']].forEach(([ex, col]) => {
                            ctx.strokeStyle = col;
                            ctx.shadowColor = col;
                            ctx.shadowBlur = 28;
                            ctx.lineWidth = 11 * beamAlpha;
                            ctx.beginPath();
                            ctx.moveTo(cat.x + ex, cat.y - 3 * cat.s);
                            ctx.lineTo(tx, ty);
                            ctx.stroke();
                        });
                    });
                    if (elapsed < 990) {
                        ctx.fillStyle = `rgba(255, 255, 255, ${(1 - (elapsed - 840) / 150) * 0.35})`;
                        ctx.fillRect(0, 0, canvas.width, canvas.height);
                    }
                    ctx.restore();
                }

                if (elapsed >= 880 && !exploded) {
                    exploded = true;
                    spawnExplosion();
                    if (!resolved) {
                        resolved = true;
                        setTimeout(() => resolve(), 280);
                    }
                }

                // Texto holográfico post-impacto
                if (elapsed >= 900 && elapsed <= 1650) {
                    const txtAlpha = Math.max(0, 1 - (elapsed - 900) / 750);
                    ctx.save();
                    ctx.globalAlpha = txtAlpha;
                    ctx.font = 'bold 28px monospace';
                    ctx.fillStyle = '#22d3ee';
                    ctx.shadowColor = '#f472b6';
                    ctx.shadowBlur = 18;
                    ctx.textAlign = 'center';
                    ctx.fillText(isMass ? '✦ ALL PURGED ✦' : '✦ ANNIHILATED ✦', tx, ty - 24 - (elapsed - 900) * 0.05);
                    ctx.restore();
                }

                for (const sw of shockwaves) {
                    sw.r += (sw.maxR - sw.r) * 0.14;
                    sw.alpha *= 0.92;
                    ctx.save();
                    ctx.strokeStyle = sw.color;
                    ctx.globalAlpha = Math.max(0, sw.alpha);
                    ctx.lineWidth = 4.5;
                    ctx.beginPath();
                    ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.restore();
                }

                for (const pt of particles) {
                    pt.x += pt.vx;
                    pt.y += pt.vy;
                    pt.vy += 0.25;
                    pt.vx *= 0.982;
                    pt.rot += pt.vRot;
                    pt.alpha *= 0.968;
                    if (pt.alpha <= 0.02) continue;
                    ctx.save();
                    ctx.translate(pt.x, pt.y);
                    ctx.rotate(pt.rot);
                    ctx.globalAlpha = pt.alpha;
                    ctx.fillStyle = pt.color;
                    ctx.shadowColor = pt.color;
                    ctx.shadowBlur = 10;
                    if (pt.glyph) {
                        ctx.font = `bold ${Math.round(pt.size * 2.1)}px monospace`;
                        ctx.fillText(pt.glyph, 0, 0);
                    } else {
                        ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size);
                    }
                    ctx.restore();
                }

                if (t < 1) {
                    requestAnimationFrame(frame);
                } else {
                    canvas.remove();
                    document.body.classList.remove('cyber-screen-shake');
                    if (!resolved) { resolved = true; resolve(); }
                }
            };

            requestAnimationFrame(frame);
        });
    }
};
