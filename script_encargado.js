/* ========================================================================== */
/* COMPONENTE ALPINE: encargadoApp (Operaciones JWT + MongoDB + Monitoreo PC) */
/* ========================================================================== */
document.addEventListener('alpine:init', () => {
    Alpine.data('encargadoApp', () => ({
        ...window.CyberPerfilMixin(),
        vista: 'menu',
        tituloRuta: '',
        lang: window.CyberAuth.getLang(),
        menuPerfil: false,
        modalPerfil: false,
        mostrarCambioClave: false,
        cargando: true,
        errorCarga: '',

        inicialPerfil: 'E',
        datosPerfil: { id: '', nombre: '', nickname: '', correo: '', rol: 'encargado', idioma: 'es', fotoPerfil: '', gatoConfig: { color: 'negro', lentes: false, gorro: false, collar: false, corbatin: false, bufanda: false } },
        configForm: { nombre: '', nickname: '', idioma: 'es', fotoPerfil: '', passwordActual: '', passwordNueva: '', gatoConfig: { color: 'negro', lentes: false, gorro: false, collar: false, corbatin: false, bufanda: false } },
        guardandoPerfil: false,
        errorPerfil: '',

        registroClientes: [],
        pedidosLog: [],
        sugerencias: [],
        modalSugerencias: false,
        estadoGatos: [],
        estadoPCs: [],
        agenda: [],
        historialCierres: [],
        precios: { horaBase: 2500, horaExtra: 1000, gatoBase: 0, gatoExtra: 1500, bebida: 1200, snack: 800, imprimir: 150 },

        nuevoCli: { nombre: '', pc: '', horas: 1, gato: '', bebidas: 0, snacks: 0, reservaId: null },
        modSesion: { pc: '', gatoCambio: '', horasExtra: 0, bebidasExtra: 0, snacksExtra: 0 },
        reservaManual: { nombre: '', fecha: '', horas: 1, gato: '' },
        modalHorario: { abierto: false, id: null, entrada: '', salida: '' },

        async init() {
            const usuarioLocal = window.CyberAuth.requireAuth('encargado');
            if (!usuarioLocal) return;

            this.aplicarPerfilLocal(usuarioLocal);
            await this.cargarDatosDesdeAPI();

            setInterval(async () => {
                try {
                    const res = await window.apiFetch('/api/precios', { skipAuthRedirect: true });
                    if (res.ok && res.data) {
                        if (res.data.tarifas) this.precios = res.data.tarifas;
                        if (res.data.mascota) {
                            window.CyberCatMascot.setEnabled(window.CyberCatMascot.isAllowedForRole(res.data.mascota, 'encargado'));
                        }
                    }
                } catch {}
            }, 8000);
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
            const base = (u.nickname || u.nombre || u.correo || 'E').trim();
            this.inicialPerfil = base.charAt(0).toUpperCase();
            if (u.idioma) this.lang = window.CyberAuth.setLang(u.idioma);
            if (window.CyberCatMascot) {
                window.CyberCatMascot.setCustom(this.datosPerfil.gatoConfig);
            }
        },

        async cargarDatosDesdeAPI() {
            this.cargando = true;
            this.errorCarga = '';
            try {
                const [resPerfil, resGatos, resPCs, resPrecios, resReservas, resCierres, resSesiones, resPedidos, resSug] = await Promise.all([
                    window.apiFetch('/api/perfil'),
                    window.apiFetch('/api/gatos'),
                    window.apiFetch('/api/pcs'),
                    window.apiFetch('/api/precios'),
                    window.apiFetch('/api/reservas'),
                    window.apiFetch('/api/cierres'),
                    window.apiFetch('/api/sesiones'),
                    window.apiFetch('/api/sesiones/pedidos'),
                    window.apiFetch('/api/sugerencias')
                ]);

                if (resPerfil.ok && resPerfil.data) {
                    window.CyberAuth.updateUser(resPerfil.data);
                    this.aplicarPerfilLocal(resPerfil.data);
                }
                if (resGatos.ok && Array.isArray(resGatos.data)) this.estadoGatos = resGatos.data;
                if (resPCs.ok && Array.isArray(resPCs.data)) this.estadoPCs = resPCs.data;
                if (resPrecios.ok && resPrecios.data) {
                    this.precios = resPrecios.data.tarifas || resPrecios.data;
                    window.CyberCatMascot.setEnabled(
                        resPrecios.data.mascota
                            ? window.CyberCatMascot.isAllowedForRole(resPrecios.data.mascota, 'encargado')
                            : true
                    );
                }
                if (resReservas.ok && Array.isArray(resReservas.data)) this.agenda = resReservas.data;
                if (resCierres.ok && Array.isArray(resCierres.data)) this.historialCierres = resCierres.data;
                if (resSesiones.ok && Array.isArray(resSesiones.data)) this.registroClientes = resSesiones.data;
                if (resPedidos && resPedidos.ok && Array.isArray(resPedidos.data)) this.pedidosLog = resPedidos.data;
                if (resSug && resSug.ok && Array.isArray(resSug.data)) this.sugerencias = resSug.data;
            } catch (err) {
                this.errorCarga = 'Error al cargar datos del servidor.';
            } finally {
                this.cargando = false;
            }
        },

        async abrirBuzonSugerencias() {
            this.modalSugerencias = true;
            try {
                const res = await window.apiFetch('/api/sugerencias', { skipAuthRedirect: true });
                if (res.ok && Array.isArray(res.data)) this.sugerencias = res.data;
            } catch {}
        },

        // Navegación
        abrirSeccion(id, nombre) {
            this.vista = id;
            this.tituloRuta = ` : ${nombre}`;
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
                    this.errorPerfil = data.mensaje || 'Error al guardar perfil.';
                }
            } catch {
                this.errorPerfil = 'Error de conexión.';
            } finally {
                this.guardandoPerfil = false;
            }
        },

        // Computados
        get pcsDisponibles() { return this.estadoPCs.filter(pc => pc.estado === 'Disponible'); },
        get pcsOcupados() { return this.estadoPCs.filter(pc => pc.estado === 'Ocupado'); },
        get pcsMantenimiento() { return this.estadoPCs.filter(pc => pc.estado === 'Mantenimiento'); },
        get gatosDisponibles() { return this.estadoGatos.filter(g => g.estado === 'Disponible'); },
        get reservasPendientes() { return this.agenda.filter(r => r.estado === 'Pendiente'); },
        get montoCalculadoCli() {
            return (
                (parseInt(this.nuevoCli.horas, 10) || 0) * (this.precios.horaBase || 2500) +
                (this.nuevoCli.gato ? (this.precios.gatoBase || 0) : 0) +
                (parseInt(this.nuevoCli.bebidas, 10) || 0) * (this.precios.bebida || 1200) +
                (parseInt(this.nuevoCli.snacks, 10) || 0) * (this.precios.snack || 800)
            );
        },
        get totalClientes() { return this.registroClientes.length; },
        get ingresosTotales() { return this.registroClientes.reduce((suma, c) => suma + (Number(c.monto) || 0), 0); },

        // Accesos rápidos desde monitor visual de PCs
        asignarDesdeMonitor(pcId) {
            this.nuevoCli.pc = pcId;
            this.abrirSeccion('sec-agregar-cliente', this.t('modAddClient'));
        },
        modificarDesdeMonitor(pcId) {
            this.modSesion.pc = pcId;
            this.abrirSeccion('sec-agregar-servicio', this.t('modModifySession'));
        },

        async alternarMantenimientoPC(pcId, nuevoEstado) {
            try {
                const { ok, data } = await window.apiFetch(`/api/pcs/${encodeURIComponent(pcId)}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ estado: nuevoEstado })
                });
                if (ok) {
                    const pc = this.estadoPCs.find(p => p.id === pcId);
                    if (pc) pc.estado = nuevoEstado;
                    window.CyberToast.show(`${pcId}: ${nuevoEstado}`, 'info');
                } else {
                    window.CyberToast.show(data.mensaje || 'No se pudo cambiar el estado.', 'error');
                }
            } catch {
                window.CyberToast.show('Error al actualizar estado del PC.', 'error');
            }
        },

        async guardarClienteSesion() {
            try {
                const { ok, data } = await window.apiFetch('/api/sesiones', {
                    method: 'POST',
                    body: JSON.stringify(this.nuevoCli)
                });
                if (ok) {
                    window.CyberToast.show(data.mensaje || 'Sesión iniciada.', 'success');
                    this.nuevoCli = { nombre: '', pc: '', horas: 1, gato: '', bebidas: 0, snacks: 0, reservaId: null };
                    await this.cargarDatosDesdeAPI();
                    this.abrirSeccion('sec-estados', this.t('modPcStatus'));
                } else {
                    window.CyberToast.show(data.mensaje || 'No se pudo iniciar la sesión.', 'error');
                }
            } catch {
                window.CyberToast.show('Error al registrar sesión.', 'error');
            }
        },

        async terminarSesion(pcId) {
            try {
                const { ok, data } = await window.apiFetch(`/api/sesiones/${encodeURIComponent(pcId)}/terminar`, {
                    method: 'PATCH'
                });
                if (ok) {
                    window.CyberToast.show(data.mensaje || 'Sesión finalizada.', 'success');
                    await this.cargarDatosDesdeAPI();
                } else {
                    window.CyberToast.show(data.mensaje || 'Error al terminar sesión.', 'error');
                }
            } catch {
                window.CyberToast.show('Error de conexión al terminar sesión.', 'error');
            }
        },

        async alternarLlegada(gato) {
            if (gato.estado === 'Ocupado') {
                return window.CyberToast.show('No puedes ausentar a un gato asignado a un cliente.', 'warning');
            }
            const nuevoLlego = gato.llego === 'Sí' ? 'No' : 'Sí';
            try {
                const { ok, data } = await window.apiFetch(`/api/gatos/${encodeURIComponent(gato.id)}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ llego: nuevoLlego })
                });
                if (ok && data.gato) {
                    Object.assign(gato, data.gato);
                    window.CyberToast.show(`${gato.nombre}: ${gato.estado}`, 'info');
                } else {
                    window.CyberToast.show(data.mensaje || 'Error al actualizar asistencia.', 'error');
                }
            } catch {
                window.CyberToast.show('Error al actualizar gato.', 'error');
            }
        },

        abrirModalHorario(gato) {
            const partes = (gato.horario || '10:00 - 18:00').split(' - ');
            this.modalHorario = {
                abierto: true,
                id: gato.id,
                entrada: (partes[0] || '10:00').trim(),
                salida: (partes[1] || '18:00').trim()
            };
        },

        async guardarHorario() {
            const horario = `${this.modalHorario.entrada} - ${this.modalHorario.salida}`;
            try {
                const { ok, data } = await window.apiFetch(`/api/gatos/${encodeURIComponent(this.modalHorario.id)}`, {
                    method: 'PUT',
                    body: JSON.stringify({ horario })
                });
                if (ok && data.gato) {
                    const g = this.estadoGatos.find(x => x.id === this.modalHorario.id);
                    if (g) g.horario = data.gato.horario;
                    this.modalHorario.abierto = false;
                    window.CyberToast.show('Horario actualizado.', 'success');
                } else {
                    window.CyberToast.show(data.mensaje || 'Horario inválido (10:00 a 02:00).', 'error');
                }
            } catch {
                window.CyberToast.show('Error al guardar horario.', 'error');
            }
        },

        async guardarExtra() {
            try {
                const { ok, data } = await window.apiFetch(`/api/sesiones/${encodeURIComponent(this.modSesion.pc)}/modificar`, {
                    method: 'PATCH',
                    body: JSON.stringify(this.modSesion)
                });
                if (ok) {
                    window.CyberToast.show(data.mensaje || 'Sesión modificada.', 'success');
                    this.modSesion = { pc: '', gatoCambio: '', horasExtra: 0, bebidasExtra: 0, snacksExtra: 0 };
                    await this.cargarDatosDesdeAPI();
                } else {
                    window.CyberToast.show(data.mensaje || 'No se pudo modificar la sesión.', 'error');
                }
            } catch {
                window.CyberToast.show('Error al modificar sesión.', 'error');
            }
        },

        async guardarReserva() {
            try {
                const { ok, data } = await window.apiFetch('/api/reservas', {
                    method: 'POST',
                    body: JSON.stringify(this.reservaManual)
                });
                if (ok && data.reserva) {
                    this.agenda.unshift(data.reserva);
                    this.reservaManual = { nombre: '', fecha: '', horas: 1, gato: '' };
                    window.CyberToast.show(data.mensaje || 'Reserva guardada.', 'success');
                } else {
                    window.CyberToast.show(data.mensaje || 'Error al agendar reserva.', 'error');
                }
            } catch {
                window.CyberToast.show('Error al guardar reserva.', 'error');
            }
        },

        atenderReservaEnPC(res) {
            this.nuevoCli = {
                nombre: res.nombre,
                pc: res.pcPreferido && this.pcsDisponibles.some(p => p.id === res.pcPreferido) ? res.pcPreferido : '',
                horas: res.horas || 1,
                gato: res.gato && this.gatosDisponibles.some(g => g.nombre === res.gato) ? res.gato : '',
                bebidas: res.bebidas || 0,
                snacks: res.snacks || 0,
                reservaId: res.id
            };
            this.abrirSeccion('sec-agregar-cliente', this.t('modAddClient'));
            window.CyberToast.show('Datos de la reserva precargados. Selecciona el PC para iniciar.', 'info');
        },

        async cancelarReserva(id) {
            if (!confirm('¿Cancelar esta reserva?')) return;
            try {
                const { ok, data } = await window.apiFetch(`/api/reservas/${encodeURIComponent(id)}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ estado: 'Cancelada' })
                });
                if (ok) {
                    const r = this.agenda.find(x => x.id === id);
                    if (r) r.estado = 'Cancelada';
                    window.CyberToast.show('Reserva cancelada.', 'info');
                } else {
                    window.CyberToast.show(data.mensaje || 'Error al cancelar.', 'error');
                }
            } catch {
                window.CyberToast.show('Error de red al cancelar reserva.', 'error');
            }
        },

        descargarPDFCierre(cierre) {
            if (!cierre || !window.CyberPDF) return;
            window.CyberPDF.descargarReporteCierre(
                {
                    fechaStr: cierre.fecha || new Date().toLocaleString(),
                    encargado: cierre.correo || this.datosPerfil.nombre || 'Turno',
                    montoTotal: cierre.total || 0
                },
                cierre.sesiones || [],
                this.precios
            );
        },

        async finalizarCierreCaja() {
            if (this.pcsOcupados.length > 0) {
                return window.CyberToast.show('Hay sesiones activas. Termina todos los PCs antes de cerrar caja.', 'warning');
            }
            if (this.totalClientes === 0) {
                return window.CyberToast.show('No hay sesiones registradas en este turno.', 'warning');
            }
            if (!confirm(`¿Confirmas cierre de caja por $${this.ingresosTotales.toLocaleString()} (${this.totalClientes} clientes)?`)) {
                return;
            }
            const sesionesSnapshot = [...this.registroClientes];
            const montoTotalSnapshot = this.ingresosTotales;
            try {
                const { ok, data } = await window.apiFetch('/api/cierres', { method: 'POST' });
                if (ok) {
                    if (window.CyberPDF) {
                        window.CyberPDF.descargarReporteCierre(
                            {
                                fechaStr: new Date().toLocaleString(),
                                encargado: this.datosPerfil.nombre || this.datosPerfil.correo || 'Encargado',
                                montoTotal: montoTotalSnapshot
                            },
                            sesionesSnapshot,
                            this.precios
                        );
                    }
                    window.CyberToast.show(data.mensaje || 'Cierre de caja completado y PDF descargado.', 'success');
                    await this.cargarDatosDesdeAPI();
                    this.volverAlMenu();
                } else {
                    window.CyberToast.show(data.mensaje || 'Error al cerrar caja.', 'error');
                }
            } catch {
                window.CyberToast.show('Error de conexión al cerrar caja.', 'error');
            }
        }
    }));
});
