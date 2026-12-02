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
        datosPerfil: { id: '', nombre: '', nickname: '', correo: '', rol: 'cliente', fechaNacimiento: '', idioma: 'es', fotoPerfil: '' },
        configForm: { nombre: '', nickname: '', idioma: 'es', fechaNacimiento: '', fotoPerfil: '', passwordActual: '', passwordNueva: '' },
        guardandoPerfil: false,
        errorPerfil: '',

        listaGatos: [],
        listaPCs: [],
        misReservas: [],
        precios: { horaBase: 2500, horaExtra: 1000, gatoBase: 0, gatoExtra: 1500, bebida: 1200, snack: 800, imprimir: 150 },
        anuncios: { activo: false, modo: 'permanente', titulo: 'Hourtz', url: 'http://184.197.72.83/' },
        popoutsActivos: [],
        siguienteIdPopout: 1,
        intervaloPopout: null,

        hoyISO: new Date().toISOString().slice(0, 10),
        reserva: { nombre: '', fecha: '', horas: 1, gato: '', pcPreferido: '', bebidas: 0, snacks: 0, notas: '' },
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
                        if (res.data.anuncios) {
                            this.anuncios = { ...this.anuncios, ...res.data.anuncios };
                            this.gestionarCicloAnuncios();
                        }
                        if (res.data.mascota) {
                            window.CyberCatMascot.setEnabled(res.data.mascota.activo);
                        }
                    }
                } catch {}
            }, 6000);
        },

        t(key) {
            return window.CyberI18n.t(key, this.lang);
        },

        aplicarPerfilLocal(u) {
            this.datosPerfil = { ...this.datosPerfil, ...u };
            const baseNombre = (u.nickname || u.nombre || u.correo || 'C').trim();
            this.inicialPerfil = baseNombre.charAt(0).toUpperCase();
            this.reserva.nombre = u.nombre || '';
            if (u.idioma) {
                this.lang = window.CyberAuth.setLang(u.idioma);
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
                    if (resPrecios.data.anuncios) {
                        this.anuncios = { ...this.anuncios, ...resPrecios.data.anuncios };
                        this.gestionarCicloAnuncios();
                    }
                    window.CyberCatMascot.setEnabled(resPrecios.data.mascota ? resPrecios.data.mascota.activo : true);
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
                }
                return;
            }

            if (!this.intervaloPopout) {
                // Primer popout inmediato a 1 segundo
                setTimeout(() => {
                    if (this.anuncios.activo && this.anuncios.modo === 'popout') {
                        this.crearNuevoPopoutRandom();
                    }
                }, 1000);

                // Cada 2 segundos aparece una nueva ventana emergente acumulativa (hasta 40 sobrepuestas)
                this.intervaloPopout = setInterval(() => {
                    if (this.anuncios.activo && this.anuncios.modo === 'popout') {
                        this.crearNuevoPopoutRandom();
                    }
                }, 2000);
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

            const nuevoPopout = {
                id: this.siguienteIdPopout++,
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
                passwordNueva: ''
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
                    fotoPerfil: this.configForm.fotoPerfil || ''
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

        async confirmarReserva() {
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
                    this.mensajeReserva = data.mensaje;
                    window.CyberToast.show(data.mensaje, 'success');
                    this.reserva = {
                        nombre: this.datosPerfil.nombre,
                        fecha: '',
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
        }
    }));
});
