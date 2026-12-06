/* ========================================================================== */
/* COMPONENTE ALPINE: clienteApp (Reservas, Cumpleaños 20% OFF, Perfil JWT)   */
/* ========================================================================== */
document.addEventListener('alpine:init', () => {
    Alpine.data('clienteApp', () => ({
        ...window.CyberPerfilMixin(),
        vista: 'menu',
        tituloRuta: '',
        lang: window.CyberAuth.getLang(),
        menuPerfil: false,
        modalPerfil: false,
        mostrarCambioClave: false,
        cargando: true,
        errorCarga: '',

        inicialPerfil: 'C',
        datosPerfil: { id: '', nombre: '', nickname: '', correo: '', rol: 'cliente', fechaNacimiento: '', idioma: 'es', fotoPerfil: '', gatoConfig: { color: 'negro', lentes: false, gorro: false, collar: false, corbatin: false, bufanda: false } },
        configForm: { nombre: '', nickname: '', idioma: 'es', fechaNacimiento: '', fotoPerfil: '', passwordActual: '', passwordNueva: '', gatoConfig: { color: 'negro', lentes: false, gorro: false, collar: false, corbatin: false, bufanda: false } },
        guardandoPerfil: false,
        errorPerfil: '',

        listaGatos: [],
        gatoSeleccionadoId: null,
        listaPCs: [],
        misReservas: [],
        precios: { horaBase: 2500, horaExtra: 1000, gatoBase: 0, gatoExtra: 1500, bebida: 1200, snack: 800, imprimir: 150 },
        itemsExtra: [],
        anuncios: { activo: false, modo: 'permanente', intervaloPopoutSeg: 2, titulo: 'HOURTZ', url: 'http://184.197.72.83/' },
        intervaloPopoutMsActual: 0,
        ubicacion: {
            nombre: 'Universidad Diego Portales · FIC',
            direccion: 'Av. Ejército Libertador 441, Santiago, Chile',
            mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Universidad+Diego+Portales+Facultad+de+Ingenieria+y+Ciencias+Santiago'
        },
        cursorPatita: { activo: false },
        ultimaReservaConfirmada: null,
        modalSugerencia: false,
        enviandoSugerencia: false,
        sugerenciaForm: { mensaje: '', anonimo: true },
        chatGatoAbierto: false,
        textoChatGato: '',
        frasesGatoDB: ['Miau 🐾', 'Miau, miau miau 😺', 'Miau~ purrrr... miau 🧶'],
        mensajesChatGato: [
            { autor: 'gato', texto: 'Miau~ 🐾 ¡Hola! Escríbeme lo que quieras y te responderé en idioma michi.' }
        ],
        imagenesAnuncio: [
            '0_imagenes/anuncio_vertical.jpg',
            '0_imagenes/anuncio_2.jpg',
            '0_imagenes/anuncio_3.jpg',
            '0_imagenes/anuncio_4.jpg',
            '0_imagenes/anuncio_5.jpg',
            '0_imagenes/anuncio_6.jpg'
        ],
        indiceImagenAnuncio: 0,
        popoutsActivos: [],
        siguienteIdPopout: 1,
        intervaloPopout: null,

        hoyISO: new Date().toISOString().slice(0, 10),
        maxFechaISO: (() => {
            const d = new Date();
            d.setMonth(d.getMonth() + 6);
            return d.toISOString().slice(0, 10);
        })(),
        reservaDia: new Date().toISOString().slice(0, 10),
        reservaHora: '10:00',
        horasDisponibles: [
            '10:00', '10:30', '11:00', '11:30', '12:00', '12:30',
            '13:00', '13:30', '14:00', '14:30', '15:00', '15:30',
            '16:00', '16:30', '17:00', '17:30', '18:00', '18:30',
            '19:00', '19:30', '20:00', '20:30', '21:00', '21:30',
            '22:00', '22:30', '23:00', '23:30', '00:00', '00:30',
            '01:00', '01:30'
        ],
        reserva: { nombre: '', fecha: `${new Date().toISOString().slice(0, 10)}T10:00`, horas: 1, gato: '', pcPreferido: '', bebidas: 0, snacks: 0, notas: '' },
        enviandoReserva: false,
        mensajeReserva: '',
        errorReserva: '',

        async init() {
            const usuarioLocal = window.CyberAuth.requireAuth('cliente');
            if (!usuarioLocal) return;

            this.aplicarPerfilLocal(usuarioLocal);
            await this.cargarDatosDesdeAPI();

            // Sincronizar periódicamente cada 6 segundos para reflejar cambios globales de admin en simultáneo
            setInterval(async () => {
                try {
                    const res = await window.apiFetch('/api/precios', { skipAuthRedirect: true });
                    if (res.ok && res.data) {
                        if (res.data.tarifas) {
                            this.precios = res.data.tarifas;
                        }
                        if (Array.isArray(res.data.itemsExtra)) {
                            this.itemsExtra = res.data.itemsExtra;
                        }
                        if (res.data.anuncios) {
                            this.anuncios = { intervaloPopoutSeg: 2, ...this.anuncios, ...res.data.anuncios };
                            this.gestionarCicloAnuncios();
                        }
                        if (res.data.mascota) {
                            window.CyberCatMascot.setEnabled(window.CyberCatMascot.isAllowedForRole(res.data.mascota, 'cliente'));
                        }
                        if (res.data.ubicacion) {
                            this.ubicacion = { ...this.ubicacion, ...res.data.ubicacion };
                        }
                        if (res.data.cursorPatita) {
                            this.cursorPatita = { ...this.cursorPatita, ...res.data.cursorPatita };
                            if (window.CyberPawCursor) window.CyberPawCursor.setEnabled(this.cursorPatita.activo);
                        }
                    }
                    if (this.vista === 'sec-catalogo' || this.gatoSeleccionadoId) {
                        const resGatos = await window.apiFetch('/api/gatos', { skipAuthRedirect: true });
                        if (resGatos.ok && Array.isArray(resGatos.data)) {
                            this.listaGatos = resGatos.data;
                        }
                    }
                } catch {}
            }, 6000);

            // Rotar entre las 6 imágenes de publicidad fija cada 5 segundos
            setInterval(() => {
                if (this.anuncios.activo && this.anuncios.modo === 'permanente' && this.imagenesAnuncio.length > 0) {
                    this.indiceImagenAnuncio = (this.indiceImagenAnuncio + 1) % this.imagenesAnuncio.length;
                }
            }, 5000);
        },

        t(key) {
            return window.CyberI18n.t(key, this.lang);
        },

        aplicarPerfilLocal(u) {
            this.datosPerfil = {
                ...this.datosPerfil,
                ...u,
                gatoConfig: { color: 'negro', lentes: false, gorro: false, ...(u.gatoConfig || {}) }
            };
            const baseNombre = (u.nickname || u.nombre || u.correo || 'C').trim();
            this.inicialPerfil = baseNombre.charAt(0).toUpperCase();
            this.reserva.nombre = u.nombre || '';
            if (u.idioma) {
                this.lang = window.CyberAuth.setLang(u.idioma);
            }
            if (window.CyberCatMascot) {
                window.CyberCatMascot.setCustom(this.datosPerfil.gatoConfig);
            }
        },

        async cargarDatosDesdeAPI() {
            this.cargando = true;
            this.errorCarga = '';
            try {
                const [resPerfil, resGatos, resPrecios, resPCs, resReservas] = await Promise.all([
                    window.apiFetch('/api/perfil'),
                    window.apiFetch('/api/gatos'),
                    window.apiFetch('/api/precios'),
                    window.apiFetch('/api/pcs'),
                    window.apiFetch('/api/reservas')
                ]);

                if (resPerfil.ok && resPerfil.data) {
                    window.CyberAuth.updateUser(resPerfil.data);
                    this.aplicarPerfilLocal(resPerfil.data);
                }
                if (resGatos.ok && Array.isArray(resGatos.data)) this.listaGatos = resGatos.data;
                if (resPrecios.ok && resPrecios.data) {
                    this.precios = resPrecios.data.tarifas || resPrecios.data;
                    this.itemsExtra = Array.isArray(resPrecios.data.itemsExtra) ? resPrecios.data.itemsExtra : [];
                    if (Array.isArray(resPrecios.data.frasesGato) && resPrecios.data.frasesGato.length > 0) {
                        this.frasesGatoDB = resPrecios.data.frasesGato;
                    }
                    if (resPrecios.data.anuncios) {
                        this.anuncios = { intervaloPopoutSeg: 2, ...this.anuncios, ...resPrecios.data.anuncios };
                        this.gestionarCicloAnuncios();
                    }
                    if (resPrecios.data.ubicacion) {
                        this.ubicacion = { ...this.ubicacion, ...resPrecios.data.ubicacion };
                    }
                    if (resPrecios.data.cursorPatita) {
                        this.cursorPatita = { ...this.cursorPatita, ...resPrecios.data.cursorPatita };
                        if (window.CyberPawCursor) window.CyberPawCursor.setEnabled(this.cursorPatita.activo);
                    }
                    window.CyberCatMascot.setEnabled(
                        resPrecios.data.mascota
                            ? window.CyberCatMascot.isAllowedForRole(resPrecios.data.mascota, 'cliente')
                            : true
                    );
                }
                if (resPCs.ok && Array.isArray(resPCs.data)) this.listaPCs = resPCs.data;
                if (resReservas.ok && Array.isArray(resReservas.data)) this.misReservas = resReservas.data;
            } catch (err) {
                this.errorCarga = 'No se pudo cargar la información desde el servidor.';
            } finally {
                this.cargando = false;
            }
        },

        gestionarCicloAnuncios() {
            if (!this.anuncios.activo || this.anuncios.modo !== 'popout') {
                this.popoutsActivos = [];
                if (this.intervaloPopout) {
                    clearInterval(this.intervaloPopout);
                    this.intervaloPopout = null;
                    this.intervaloPopoutMsActual = 0;
                }
                return;
            }

            const ms = Math.min(60, Math.max(1, parseInt(this.anuncios.intervaloPopoutSeg, 10) || 2)) * 1000;
            if (this.intervaloPopout && this.intervaloPopoutMsActual !== ms) {
                clearInterval(this.intervaloPopout);
                this.intervaloPopout = null;
            }

            if (!this.intervaloPopout) {
                this.intervaloPopoutMsActual = ms;
                // Primer popout inmediato a 1 segundo
                setTimeout(() => {
                    if (this.anuncios.activo && this.anuncios.modo === 'popout') {
                        this.crearNuevoPopoutRandom();
                    }
                }, 1000);

                // Cada N segundos configurados por Admin aparece una nueva ventana emergente acumulativa
                this.intervaloPopout = setInterval(() => {
                    if (this.anuncios.activo && this.anuncios.modo === 'popout') {
                        this.crearNuevoPopoutRandom();
                    }
                }, ms);
            }
        },

        crearNuevoPopoutRandom() {
            // Límite máximo de 40 publicidades simultáneas
            if (this.popoutsActivos.length >= 40) return;

            // Calcular posiciones aleatorias en pantalla (respetando márgenes)
            const anchoVentana = window.innerWidth || 1200;
            const altoVentana = window.innerHeight || 800;

            const anchoCard = Math.min(420, anchoVentana - 40);
            const altoCard = 340;

            const maxTop = Math.max(60, altoVentana - altoCard - 30);
            const maxLeft = Math.max(20, anchoVentana - anchoCard - 30);

            const randomTop = Math.floor(60 + Math.random() * (maxTop - 60));
            const randomLeft = Math.floor(20 + Math.random() * (maxLeft - 20));

            // Rotación sutil aleatoria (-4deg a +4deg) para aspecto de ventana sobrepuesta
            const randomRot = (Math.random() * 8 - 4).toFixed(1);

            const imgElegida = this.imagenesAnuncio[Math.floor(Math.random() * this.imagenesAnuncio.length)] || '0_imagenes/anuncio_vertical.jpg';

            const nuevoPopout = {
                id: this.siguienteIdPopout++,
                img: imgElegida,
                top: `${randomTop}px`,
                left: `${randomLeft}px`,
                rot: `${randomRot}deg`,
                // zIndex incremental para que cada nuevo popout se sobreponga limpiamente sobre el anterior
                zIndex: 9000 + this.siguienteIdPopout
            };

            this.popoutsActivos.push(nuevoPopout);
        },

        cerrarPopoutIndividual(id) {
            this.popoutsActivos = this.popoutsActivos.filter(p => p.id !== id);
        },

        abrirEnlaceAnuncio() {
            const url = this.anuncios.url || 'http://184.197.72.83/';
            window.open(url, '_blank');
        },

        // Propiedades computadas de cumpleaños y tarifa
        extraerMesDia(str) {
            if (!str || typeof str !== 'string') return '';
            const m = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
            return m ? `${m[2]}-${m[3]}` : '';
        },

        formatearMesDia(str) {
            const md = this.extraerMesDia(str);
            if (!md) return '';
            const [m, d] = md.split('-');
            return `${d}/${m}`;
        },

        formatearFechaHora(str) {
            if (!str) return '—';
            return str.replace('T', ' ');
        },

        get esHoyCumpleanos() {
            const mdNac = this.extraerMesDia(this.datosPerfil.fechaNacimiento);
            const mdHoy = this.extraerMesDia(this.hoyISO);
            return Boolean(mdNac && mdHoy && mdNac === mdHoy);
        },

        get aplicaDescuentoCumpleanos() {
            const mdNac = this.extraerMesDia(this.datosPerfil.fechaNacimiento);
            if (!mdNac) return false;
            const fechaRef = this.reserva.fecha || this.hoyISO;
            return mdNac === this.extraerMesDia(fechaRef);
        },

        get gatosDisponibles() {
            return this.listaGatos.filter(g => g.estado === 'Disponible');
        },

        get pcsDisponibles() {
            return this.listaPCs.filter(p => p.estado === 'Disponible');
        },

        get subtotalReserva() {
            const horas = Math.max(1, parseInt(this.reserva.horas, 10) || 1);
            const bebidas = Math.max(0, parseInt(this.reserva.bebidas, 10) || 0);
            const snacks = Math.max(0, parseInt(this.reserva.snacks, 10) || 0);
            return (
                horas * (Number(this.precios.horaBase) || 2500) +
                (this.reserva.gato ? (Number(this.precios.gatoBase) || 0) : 0) +
                bebidas * (Number(this.precios.bebida) || 1200) +
                snacks * (Number(this.precios.snack) || 800)
            );
        },

        get montoDescuentoCumpleanos() {
            return this.aplicaDescuentoCumpleanos ? Math.round(this.subtotalReserva * 0.2) : 0;
        },

        get montoEstimado() {
            return Math.max(0, this.subtotalReserva - this.montoDescuentoCumpleanos);
        },

        // Navegación
        abrirSeccion(id, nombre) {
            this.vista = id;
            this.tituloRuta = ` : ${nombre}`;
            this.mensajeReserva = '';
            this.errorReserva = '';
        },

        volverAlMenu() {
            this.vista = 'menu';
            this.tituloRuta = '';
        },

        cerrarSesion() {
            window.CyberAuth.logout();
        },

        irConfiguraciones() {
            this.menuPerfil = false;
            this.errorPerfil = '';
            this.mostrarCambioClave = false;
            this.configForm = {
                nombre: this.datosPerfil.nombre || '',
                nickname: this.datosPerfil.nickname || '',
                idioma: this.lang,
                fechaNacimiento: this.datosPerfil.fechaNacimiento || '',
                fotoPerfil: this.datosPerfil.fotoPerfil || '',
                passwordActual: '',
                passwordNueva: '',
                gatoConfig: { color: 'negro', lentes: false, gorro: false, ...(this.datosPerfil.gatoConfig || {}) }
            };
            this.inicializarAvatarModal();
            this.modalPerfil = true;
        },

        cambiarIdiomaVivo(nuevo) {
            this.configForm.idioma = nuevo;
            this.lang = window.CyberAuth.setLang(nuevo);
        },

        async copiarTexto(txt) {
            try {
                await navigator.clipboard.writeText(txt);
                window.CyberToast.show(this.t('copiedMsg'), 'info');
            } catch {}
        },

        async guardarConfiguraciones() {
            this.guardandoPerfil = true;
            this.errorPerfil = '';
            try {
                const payload = {
                    nombre: this.configForm.nombre.trim(),
                    nickname: this.configForm.nickname.trim(),
                    idioma: this.configForm.idioma,
                    fechaNacimiento: this.configForm.fechaNacimiento,
                    fotoPerfil: this.configForm.fotoPerfil || '',
                    gatoConfig: this.configForm.gatoConfig
                };
                if (this.configForm.passwordNueva) {
                    payload.passwordActual = this.configForm.passwordActual;
                    payload.passwordNueva = this.configForm.passwordNueva;
                }

                const { ok, data } = await window.apiFetch('/api/perfil', {
                    method: 'PUT',
                    body: JSON.stringify(payload)
                });

                if (ok && data.usuario) {
                    window.CyberAuth.updateUser(data.usuario);
                    this.aplicarPerfilLocal(data.usuario);
                    this.modalPerfil = false;
                    window.CyberToast.show(data.mensaje || 'Configuraciones guardadas.', 'success');
                } else {
                    this.errorPerfil = data.mensaje || 'No se pudo actualizar el perfil.';
                }
            } catch (err) {
                this.errorPerfil = 'Error de red al guardar configuraciones.';
            } finally {
                this.guardandoPerfil = false;
            }
        },

        actualizarFechaReserva() {
            if (this.reservaDia && this.reservaHora) {
                this.reserva.fecha = `${this.reservaDia}T${this.reservaHora}`;
            }
        },

        async confirmarReserva() {
            this.actualizarFechaReserva();
            this.enviandoReserva = true;
            this.mensajeReserva = '';
            this.errorReserva = '';

            try {
                const { ok, data } = await window.apiFetch('/api/reservas', {
                    method: 'POST',
                    body: JSON.stringify({
                        nombre: this.reserva.nombre.trim(),
                        fecha: this.reserva.fecha,
                        horas: this.reserva.horas,
                        gato: this.reserva.gato,
                        pcPreferido: this.reserva.pcPreferido,
                        bebidas: this.reserva.bebidas,
                        snacks: this.reserva.snacks,
                        notas: this.reserva.notas
                    })
                });

                if (ok && data.reserva) {
                    this.misReservas.unshift(data.reserva);
                    this.ultimaReservaConfirmada = { ...data.reserva, pagada: false };
                    this.mensajeReserva = data.mensaje;
                    window.CyberToast.show(data.mensaje, 'success');
                    this.reservaDia = this.hoyISO;
                    this.reservaHora = '10:00';
                    this.reserva = {
                        nombre: this.datosPerfil.nombre,
                        fecha: `${this.hoyISO}T10:00`,
                        horas: 1,
                        gato: '',
                        pcPreferido: '',
                        bebidas: 0,
                        snacks: 0,
                        notas: ''
                    };
                } else {
                    this.errorReserva = data.mensaje || 'No se pudo agendar la reserva.';
                }
            } catch (err) {
                this.errorReserva = 'Error de conexión al confirmar la reserva.';
            } finally {
                this.enviandoReserva = false;
            }
        },

        async cancelarMiReserva(id) {
            if (!confirm(this.lang === 'en' ? 'Cancel this booking?' : '¿Seguro que deseas cancelar esta reserva?')) return;
            try {
                const { ok, data } = await window.apiFetch(`/api/reservas/${encodeURIComponent(id)}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ estado: 'Cancelada' })
                });
                if (ok) {
                    const idx = this.misReservas.findIndex(r => r.id === id);
                    if (idx !== -1) this.misReservas[idx].estado = 'Cancelada';
                    window.CyberToast.show(data.mensaje || 'Reserva cancelada.', 'info');
                } else {
                    window.CyberToast.show(data.mensaje || 'Error al cancelar.', 'error');
                }
            } catch {
                window.CyberToast.show('Error al cancelar reserva.', 'error');
            }
        },

        get gatoSeleccionado() {
            if (!this.gatoSeleccionadoId) return null;
            return this.listaGatos.find(g => g.id === this.gatoSeleccionadoId) || null;
        },

        abrirPerfilGato(gato) {
            if (!gato) return;
            this.gatoSeleccionadoId = gato.id;
        },

        get mapsEmbedUrl() {
            const q = encodeURIComponent(this.ubicacion.direccion || this.ubicacion.nombre || 'Universidad Diego Portales Facultad de Ingenieria');
            return `https://maps.google.com/maps?q=${q}&t=&z=16&ie=UTF8&iwloc=&output=embed`;
        },

        simularPagoReserva() {
            if (!this.ultimaReservaConfirmada) return;
            this.ultimaReservaConfirmada.pagada = true;
            window.CyberToast.show('💳 Pago confirmado (simulado). ¡Descarga tu boleto PDF con QR!', 'success');
        },

        descargarBoletoPDF(res) {
            if (!res) return;
            if (window.CyberPDF && typeof window.CyberPDF.descargarBoletoReserva === 'function') {
                window.CyberPDF.descargarBoletoReserva(res);
            } else {
                window.CyberToast.show('El módulo PDF aún se está cargando.', 'warning');
            }
        },

        async enviarSugerencia() {
            const msg = (this.sugerenciaForm.mensaje || '').trim();
            if (msg.length < 3) return;
            this.enviandoSugerencia = true;
            try {
                const { ok, data } = await window.apiFetch('/api/sugerencias', {
                    method: 'POST',
                    body: JSON.stringify({
                        mensaje: msg,
                        anonimo: Boolean(this.sugerenciaForm.anonimo)
                    })
                });
                if (ok) {
                    this.sugerenciaForm.mensaje = '';
                    this.modalSugerencia = false;
                    window.CyberToast.show(data.mensaje || '¡Sugerencia enviada!', 'success');
                } else {
                    window.CyberToast.show(data.mensaje || 'No se pudo enviar la sugerencia.', 'error');
                }
            } catch {
                window.CyberToast.show('Error de conexión al enviar sugerencia.', 'error');
            } finally {
                this.enviandoSugerencia = false;
            }
        },

        enviarMensajeGato() {
            const txt = (this.textoChatGato || '').trim();
            if (!txt) return;
            this.mensajesChatGato.push({ autor: 'yo', texto: txt });
            this.textoChatGato = '';
            const respuestas = this.frasesGatoDB && this.frasesGatoDB.length > 0
                ? this.frasesGatoDB
                : ['Miau 🐾', 'Miau, miau miau 😺'];
            const resp = respuestas[Math.floor(Math.random() * respuestas.length)];
            setTimeout(() => {
                this.mensajesChatGato.push({ autor: 'gato', texto: resp });
                this.$nextTick(() => {
                    const el = this.$refs && this.$refs.chatGatoMsgs;
                    if (el) el.scrollTop = el.scrollHeight;
                });
            }, 300);
        },

        reservarConGato(gato) {
            if (!gato) return;
            this.gatoSeleccionadoId = null;
            this.abrirSeccion('sec-agendar-hora', this.t('menuBook'));
            this.$nextTick(() => {
                this.reserva.gato = gato.nombre;
            });
        },

        obtenerFotoGato(gato) {
            if (!gato) return '';
            if (gato.imagen) return gato.imagen;
            const tipo = (gato.tipo || '').toLowerCase();
            let body = '#f59e0b';
            let inner = '#fbbf24';
            let ear = '#f472b6';
            let eye = '#10b981';
            let bg1 = '#312e81';
            let bg2 = '#1e1b4b';

            if (tipo.includes('negro') || tipo.includes('bombay') || tipo.includes('salem')) {
                body = '#111827'; inner = '#1f2937'; eye = '#22c55e'; bg1 = '#4c1d95'; bg2 = '#0f172a';
            } else if (tipo.includes('blanco') || tipo.includes('angora') || tipo.includes('nieve')) {
                body = '#f8fafc'; inner = '#e2e8f0'; eye = '#38bdf8'; bg1 = '#0369a1'; bg2 = '#0f172a';
            } else if (tipo.includes('siam')) {
                body = '#fde68a'; inner = '#78350f'; eye = '#38bdf8'; bg1 = '#7c2d12'; bg2 = '#1e1b4b';
            } else if (tipo.includes('persa')) {
                body = '#cbd5e1'; inner = '#94a3b8'; eye = '#f59e0b'; bg1 = '#334155'; bg2 = '#0f172a';
            } else if (tipo.includes('carey') || tipo.includes('calic')) {
                body = '#ea580c'; inner = '#fef3c7'; eye = '#22c55e'; bg1 = '#7c2d12'; bg2 = '#0f172a';
            } else if (tipo.includes('sphynx')) {
                body = '#fbcfe8'; inner = '#f472b6'; eye = '#38bdf8'; bg1 = '#831843'; bg2 = '#1e1b4b';
            }

            const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
                <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs>
                <rect width="120" height="120" rx="22" fill="url(#g)"/>
                <ellipse cx="60" cy="108" rx="34" ry="22" fill="${body}" stroke="#334155" stroke-width="2"/>
                <polygon points="28,54 32,22 52,40" fill="${body}" stroke="#334155" stroke-width="2"/>
                <polygon points="92,54 88,22 68,40" fill="${body}" stroke="#334155" stroke-width="2"/>
                <polygon points="33,48 35,29 47,40" fill="${ear}"/>
                <polygon points="87,48 85,29 73,40" fill="${ear}"/>
                <ellipse cx="60" cy="64" rx="32" ry="27" fill="${body}" stroke="#334155" stroke-width="2"/>
                <ellipse cx="60" cy="72" rx="14" ry="9" fill="${inner}" opacity="0.65"/>
                <circle cx="47" cy="59" r="5" fill="${eye}"/>
                <circle cx="73" cy="59" r="5" fill="${eye}"/>
                <circle cx="48" cy="58" r="2" fill="#0f172a"/>
                <circle cx="74" cy="58" r="2" fill="#0f172a"/>
                <polygon points="56,67 64,67 60,72" fill="${ear}"/>
                <path d="M54 75 Q60 79 66 75" stroke="#94a3b8" stroke-width="2" fill="none" stroke-linecap="round"/>
                <line x1="24" y1="64" x2="40" y2="66" stroke="#94a3b8" stroke-width="1.5"/>
                <line x1="24" y1="71" x2="40" y2="70" stroke="#94a3b8" stroke-width="1.5"/>
                <line x1="96" y1="64" x2="80" y2="66" stroke="#94a3b8" stroke-width="1.5"/>
                <line x1="96" y1="71" x2="80" y2="70" stroke="#94a3b8" stroke-width="1.5"/>
            </svg>`;
            return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
        },

        obtenerDescripcionGato(gato) {
            if (!gato) return '';
            if (gato.descripcion) return gato.descripcion;
            const mapa = {
                'Estrella': 'Me llamo Estrella, soy una gatita de 5 años, soy muy tierna y me gusta que me acaricien mientras juegas.',
                'Simba': 'Soy Simba, tengo 3 años y mucha energía; me encanta curiosear el teclado y acompañarte en cada partida.',
                'Oreo': 'Me gusta dormir y que no me digan nada, aunque si tienes un snack siempre me acerco a saludar.',
                'Mochi': 'Me gusta dormir todo el tiempo en un rincón calentito al lado de tu monitor.',
                'Tory': 'Soy Tory, un gato elegante de pelaje largo; me encanta observar la pantalla contigo en silencio.',
                'Milo': '¡Hola! Soy Milo, tengo 2 años, soy súper juguetón y siempre estoy listo para hacerte compañía.',
                'Garfield': 'Me gusta dormir todo el tiempo y soñar con premios. Despiértame solo para acariciarme.',
                'Salem': 'Soy Salem, misterioso y tranquilo; soy el mejor compañero para tus sesiones nocturnas.',
                'Bella': 'Me llamo Bella, soy muy cariñosa y me encanta ronronear cuando me rascan detrás de las orejas.',
                'Loki': 'Soy Loki, calentito y sociable; siempre busco un lugar cómodo cerca de ti.',
                'Cleo': 'Soy Cleo, ágil y atenta; me gusta mirar cómo juegas y pedir caricias en cada pausa.',
                'Nieve': 'Soy Nieve, suave como una nube; me gusta dormir y que no me digan nada.'
            };
            return mapa[gato.nombre] || `Me llamo ${gato.nombre}, soy de raza ${gato.tipo || 'felina'}, soy muy tierno y me gusta que me acaricien mientras disfrutas en CyberCaté.`;
        }
    }));
});
