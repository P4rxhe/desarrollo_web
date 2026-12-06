/* ========================================================================== */
/* COMPONENTE ALPINE: adminApp (Panel Admin + Poderes de Admin Cero + JWT)    */
/* ========================================================================== */
document.addEventListener('alpine:init', () => {
    Alpine.data('adminApp', () => ({
        ...window.CyberPerfilMixin(),
        vista: 'menu',
        tituloRuta: '',
        lang: window.CyberAuth.getLang(),
        menuPerfil: false,
        modalPerfil: false,
        mostrarCambioClave: false,
        cargando: true,
        errorCarga: '',

        inicialPerfil: 'A',
        datosPerfil: { id: '', nombre: '', nickname: '', correo: '', rol: 'admin', isAdminCero: false, idioma: 'es', fotoPerfil: '', gatoConfig: { color: 'negro', lentes: false, gorro: false, collar: false, corbatin: false, bufanda: false } },
        configForm: { nombre: '', nickname: '', idioma: 'es', fotoPerfil: '', passwordActual: '', passwordNueva: '', gatoConfig: { color: 'negro', lentes: false, gorro: false, collar: false, corbatin: false, bufanda: false } },
        guardandoPerfil: false,
        errorPerfil: '',

        busquedaPC: '',
        busquedaCuenta: '',
        filtroRolCuenta: 'todos',

        inventarioPCs: [],
        precios: { horaBase: 2500, horaExtra: 1000, gatoBase: 0, gatoExtra: 1500, bebida: 1200, snack: 800, imprimir: 150 },
        itemsExtra: [],
        nuevoItemPrecio: { nombre: '', categoria: 'Snack', precio: 1000 },
        anuncios: { activo: false, modo: 'permanente', intervaloPopoutSeg: 2, titulo: 'Hourtz', url: 'http://184.197.72.83/' },
        mascota: { activo: true, alcance: 'todos' },
        ubicacion: {
            nombre: 'Universidad Diego Portales · FIC',
            direccion: 'Av. Ejército Libertador 441, Santiago, Chile',
            mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Universidad+Diego+Portales+Facultad+de+Ingenieria+y+Ciencias+Santiago'
        },
        cursorPatita: { activo: false },
        cuentasSistema: [],
        inventarioGatos: [],
        sugerencias: [],
        modalSugerencias: false,

        nuevoPC: { id: '', categoria: 'Gamer RTX', estado: 'Disponible' },
        nuevaCuenta: { rol: 'encargado', nombre: '', nickname: '', correo: '', pass: '', turno: 'Por definir' },
        nuevoGato: { nombre: '', tipo: '' },
        modal: {
            cuenta: { abierto: false, data: {} },
            gato: { abierto: false, data: {} }
        },

        async init() {
            const usuarioLocal = window.CyberAuth.requireAuth('admin');
            if (!usuarioLocal) return;

            this.aplicarPerfilLocal(usuarioLocal);
            await this.cargarDatosDesdeAPI();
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
            const base = (u.nickname || u.nombre || u.correo || 'A').trim();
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
                const [resPerfil, resPCs, resPrecios, resCuentas, resGatos, resSug] = await Promise.all([
                    window.apiFetch('/api/perfil'),
                    window.apiFetch('/api/pcs'),
                    window.apiFetch('/api/precios'),
                    window.apiFetch('/api/cuentas'),
                    window.apiFetch('/api/gatos'),
                    window.apiFetch('/api/sugerencias')
                ]);

                if (resPerfil.ok && resPerfil.data) {
                    window.CyberAuth.updateUser(resPerfil.data);
                    this.aplicarPerfilLocal(resPerfil.data);
                }
                if (resPCs.ok && Array.isArray(resPCs.data)) this.inventarioPCs = resPCs.data;
                if (resPrecios.ok && resPrecios.data) {
                    this.precios = resPrecios.data.tarifas || resPrecios.data;
                    this.itemsExtra = Array.isArray(resPrecios.data.itemsExtra) ? resPrecios.data.itemsExtra : [];
                    if (resPrecios.data.anuncios) {
                        this.anuncios = { intervaloPopoutSeg: 2, ...this.anuncios, ...resPrecios.data.anuncios };
                    }
                    if (resPrecios.data.mascota) {
                        this.mascota = { alcance: 'todos', ...this.mascota, ...resPrecios.data.mascota };
                    }
                    if (resPrecios.data.ubicacion) {
                        this.ubicacion = { ...this.ubicacion, ...resPrecios.data.ubicacion };
                    }
                    if (resPrecios.data.cursorPatita) {
                        this.cursorPatita = { ...this.cursorPatita, ...resPrecios.data.cursorPatita };
                    }
                    window.CyberCatMascot.setEnabled(window.CyberCatMascot.isAllowedForRole(this.mascota, 'admin'));
                }
                if (resCuentas.ok && Array.isArray(resCuentas.data)) this.cuentasSistema = resCuentas.data;
                if (resGatos.ok && Array.isArray(resGatos.data)) this.inventarioGatos = resGatos.data;
                if (resSug && resSug.ok && Array.isArray(resSug.data)) this.sugerencias = resSug.data;
            } catch (err) {
                this.errorCarga = 'Error al cargar datos del panel administrador.';
            } finally {
                this.cargando = false;
            }
        },

        get sugerenciasPendientesCount() {
            return this.sugerencias.filter(s => s.estado !== 'solucionado').length;
        },

        async abrirBuzonSugerencias() {
            this.modalSugerencias = true;
            try {
                const res = await window.apiFetch('/api/sugerencias', { skipAuthRedirect: true });
                if (res.ok && Array.isArray(res.data)) this.sugerencias = res.data;
            } catch {}
        },

        async marcarSugerenciaSolucionada(id) {
            try {
                const { ok } = await window.apiFetch(`/api/sugerencias/${encodeURIComponent(id)}`, { method: 'PATCH' });
                if (ok) {
                    const item = this.sugerencias.find(s => s.id === id);
                    if (item) item.estado = 'solucionado';
                    window.CyberToast.show('Sugerencia marcada como solucionada.', 'success');
                }
            } catch {}
        },

        async eliminarSugerencia(id, ev) {
            try {
                const card = ev && ev.target ? ev.target.closest('div[style*="border-radius: 12px"]') : null;
                if (window.CyberDestroyFX) {
                    await window.CyberDestroyFX.lanzar(card, false);
                }
                const { ok } = await window.apiFetch(`/api/sugerencias/${encodeURIComponent(id)}`, { method: 'DELETE' });
                if (ok) {
                    this.sugerencias = this.sugerencias.filter(s => s.id !== id);
                    window.CyberToast.show('⚡ Sugerencia aniquilada cuánticamente.', 'info');
                }
            } catch {}
        },

        async eliminarTodasSugerencias(ev) {
            if (!confirm('¿Ejecutar PURGA CUÁNTICA y eliminar todas las sugerencias del buzón?')) return;
            try {
                const box = (this.$refs && this.$refs.listaSugerenciasBox) || (ev && ev.target ? ev.target.closest('.modal-contenido') : null);
                if (window.CyberDestroyFX) {
                    await window.CyberDestroyFX.lanzar(box, true);
                }
                const { ok } = await window.apiFetch('/api/sugerencias', { method: 'DELETE' });
                if (ok) {
                    this.sugerencias = [];
                    window.CyberToast.show('💥 Purga orbital completada. Buzón vaciado.', 'info');
                }
            } catch {}
        },

        // Filtros reactivos
        get pcsFiltrados() {
            const q = this.busquedaPC.trim().toLowerCase();
            if (!q) return this.inventarioPCs;
            return this.inventarioPCs.filter(pc =>
                (pc.id && pc.id.toLowerCase().includes(q)) ||
                (pc.categoria && pc.categoria.toLowerCase().includes(q)) ||
                (pc.estado && pc.estado.toLowerCase().includes(q))
            );
        },

        get cuentasFiltradas() {
            const q = this.busquedaCuenta.trim().toLowerCase();
            return this.cuentasSistema.filter(c => {
                if (this.filtroRolCuenta !== 'todos' && c.rol !== this.filtroRolCuenta) return false;
                if (!q) return true;
                return (
                    (c.id && String(c.id).toLowerCase().includes(q)) ||
                    (c.nombre && c.nombre.toLowerCase().includes(q)) ||
                    (c.nickname && c.nickname.toLowerCase().includes(q)) ||
                    (c.correo && c.correo.toLowerCase().includes(q))
                );
            });
        },

        puedeGestionarCuenta(cuenta) {
            if (cuenta.rol !== 'admin') return true;
            return Boolean(this.datosPerfil.isAdminCero);
        },

        // Navegación & Perfil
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
                    this.errorPerfil = data.mensaje || 'Error al guardar configuraciones.';
                }
            } catch {
                this.errorPerfil = 'Error de conexión.';
            } finally {
                this.guardandoPerfil = false;
            }
        },

        // --- 1. Gestión de PCs ---
        async agregarPC() {
            try {
                const { ok, data } = await window.apiFetch('/api/pcs', {
                    method: 'POST',
                    body: JSON.stringify(this.nuevoPC)
                });
                if (ok && data.pc) {
                    this.inventarioPCs.push(data.pc);
                    this.nuevoPC = { id: '', categoria: 'Gamer RTX', estado: 'Disponible' };
                    window.CyberToast.show(data.mensaje || 'Equipo agregado.', 'success');
                } else {
                    window.CyberToast.show(data.mensaje || 'No se pudo agregar el equipo.', 'error');
                }
            } catch {
                window.CyberToast.show('Error al agregar equipo.', 'error');
            }
        },

        async cambiarEstadoPC(idPC) {
            const pc = this.inventarioPCs.find(p => p.id === idPC);
            if (!pc) return;
            const nuevoEstado = pc.estado === 'Disponible' ? 'Mantenimiento' : 'Disponible';
            try {
                const { ok, data } = await window.apiFetch(`/api/pcs/${encodeURIComponent(idPC)}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ estado: nuevoEstado })
                });
                if (ok) {
                    pc.estado = data.nuevoEstado || nuevoEstado;
                    window.CyberToast.show(`${idPC}: ${pc.estado}`, 'info');
                } else {
                    window.CyberToast.show(data.mensaje || 'Error al actualizar equipo.', 'error');
                }
            } catch {
                window.CyberToast.show('Error de conexión.', 'error');
            }
        },

        async eliminarPC(idPC) {
            if (!confirm(`¿Eliminar el equipo ${idPC}?`)) return;
            try {
                const { ok, data } = await window.apiFetch(`/api/pcs/${encodeURIComponent(idPC)}`, { method: 'DELETE' });
                if (ok) {
                    this.inventarioPCs = this.inventarioPCs.filter(p => p.id !== idPC);
                    window.CyberToast.show(data.mensaje || 'PC eliminado.', 'success');
                } else {
                    window.CyberToast.show(data.mensaje || 'Error al eliminar PC.', 'error');
                }
            } catch {
                window.CyberToast.show('Error de conexión.', 'error');
            }
        },

        // --- 2. Gestión de Precios y Configuración Global ---
        async agregarItemPrecio() {
            const nombre = (this.nuevoItemPrecio.nombre || '').trim();
            if (!nombre) return;
            this.itemsExtra.push({
                id: 'ITEM-' + Date.now(),
                nombre,
                categoria: this.nuevoItemPrecio.categoria || 'Snack',
                precio: Math.max(0, Number(this.nuevoItemPrecio.precio) || 0)
            });
            this.nuevoItemPrecio = { nombre: '', categoria: 'Snack', precio: 1000 };
            await this.guardarPrecios();
        },

        async eliminarItemPrecio(id) {
            this.itemsExtra = this.itemsExtra.filter(it => it.id !== id);
            await this.guardarPrecios();
        },

        async guardarPrecios() {
            try {
                const bodyPayload = {
                    tarifas: this.precios,
                    itemsExtra: this.itemsExtra,
                    anuncios: this.anuncios,
                    mascota: {
                        ...this.mascota,
                        activo: this.mascota.alcance !== 'ninguno'
                    }
                };
                if (this.datosPerfil.isAdminCero) {
                    bodyPayload.ubicacion = this.ubicacion;
                    bodyPayload.cursorPatita = this.cursorPatita;
                }
                const { ok, data } = await window.apiFetch('/api/precios', {
                    method: 'POST',
                    body: JSON.stringify(bodyPayload)
                });
                if (ok) {
                    if (Array.isArray(data.itemsExtra)) this.itemsExtra = data.itemsExtra;
                    if (data.anuncios) this.anuncios = { ...this.anuncios, ...data.anuncios };
                    if (data.mascota) this.mascota = { ...this.mascota, ...data.mascota };
                    if (data.ubicacion) this.ubicacion = { ...this.ubicacion, ...data.ubicacion };
                    if (data.cursorPatita) this.cursorPatita = { ...this.cursorPatita, ...data.cursorPatita };
                    window.CyberCatMascot.setEnabled(window.CyberCatMascot.isAllowedForRole(this.mascota, 'admin'));
                    window.CyberToast.show(data.mensaje || 'Precios y configuración guardados correctamente.', 'success');
                } else {
                    window.CyberToast.show(data.mensaje || 'Error al guardar.', 'error');
                }
            } catch {
                window.CyberToast.show('Error de conexión.', 'error');
            }
        },

        // --- 3. Gestión de Cuentas (con permisos Admin Cero) ---
        async agregarCuenta() {
            try {
                const { ok, data } = await window.apiFetch('/api/cuentas', {
                    method: 'POST',
                    body: JSON.stringify(this.nuevaCuenta)
                });
                if (ok && data.cuenta) {
                    this.cuentasSistema.push(data.cuenta);
                    this.nuevaCuenta = { rol: 'encargado', nombre: '', nickname: '', correo: '', pass: '', turno: 'Por definir' };
                    window.CyberToast.show(data.mensaje || 'Cuenta creada.', 'success');
                } else {
                    window.CyberToast.show(data.mensaje || 'No se pudo crear la cuenta.', 'error');
                }
            } catch {
                window.CyberToast.show('Error de conexión.', 'error');
            }
        },

        abrirModalCuenta(cuenta) {
            this.modal.cuenta.data = { ...cuenta, pass: '' };
            this.modal.cuenta.abierto = true;
        },

        async guardarEdicionCuenta() {
            const d = this.modal.cuenta.data;
            try {
                const { ok, data } = await window.apiFetch(`/api/cuentas/${encodeURIComponent(d.id)}`, {
                    method: 'PUT',
                    body: JSON.stringify({
                        nombre: d.nombre,
                        nickname: d.nickname,
                        correo: d.correo,
                        turno: d.turno,
                        pass: d.pass
                    })
                });
                if (ok && data.cuenta) {
                    const idx = this.cuentasSistema.findIndex(c => c.id === d.id && c.rol === d.rol);
                    if (idx !== -1) this.cuentasSistema[idx] = data.cuenta;
                    if (data.cuenta.id === this.datosPerfil.id && data.cuenta.rol === this.datosPerfil.rol) {
                        window.CyberAuth.updateUser(data.cuenta);
                        this.aplicarPerfilLocal(data.cuenta);
                    }
                    this.modal.cuenta.abierto = false;
                    window.CyberToast.show(data.mensaje || 'Cuenta actualizada.', 'success');
                } else {
                    window.CyberToast.show(data.mensaje || 'No se pudo actualizar la cuenta.', 'error');
                }
            } catch {
                window.CyberToast.show('Error al actualizar cuenta.', 'error');
            }
        },

        async eliminarCuenta(cuenta) {
            if (!confirm(`¿Seguro que deseas eliminar la cuenta de "${cuenta.nombre}" (${cuenta.rol})?`)) return;
            try {
                const { ok, data } = await window.apiFetch(`/api/cuentas/${encodeURIComponent(cuenta.id)}`, {
                    method: 'DELETE'
                });
                if (ok) {
                    this.cuentasSistema = this.cuentasSistema.filter(c => !(c.id === cuenta.id && c.rol === cuenta.rol));
                    window.CyberToast.show(data.mensaje || 'Cuenta eliminada.', 'success');
                } else {
                    window.CyberToast.show(data.mensaje || 'No se pudo eliminar.', 'error');
                }
            } catch {
                window.CyberToast.show('Error de conexión al eliminar cuenta.', 'error');
            }
        },

        // --- 4. Gestión de Gatos ---
        async agregarGato() {
            try {
                const { ok, data } = await window.apiFetch('/api/gatos', {
                    method: 'POST',
                    body: JSON.stringify(this.nuevoGato)
                });
                if (ok && data.gato) {
                    this.inventarioGatos.push(data.gato);
                    this.nuevoGato = { nombre: '', tipo: '' };
                    window.CyberToast.show(data.mensaje || 'Acompañante registrado.', 'success');
                } else {
                    window.CyberToast.show(data.mensaje || 'Error al registrar gato.', 'error');
                }
            } catch {
                window.CyberToast.show('Error de conexión.', 'error');
            }
        },

        abrirModalGato(gato) {
            this.modal.gato.data = { ...gato };
            this.modal.gato.abierto = true;
        },

        async guardarEdicionGato() {
            const d = this.modal.gato.data;
            try {
                const { ok, data } = await window.apiFetch(`/api/gatos/${encodeURIComponent(d.id)}`, {
                    method: 'PUT',
                    body: JSON.stringify({ nombre: d.nombre, tipo: d.tipo })
                });
                if (ok && data.gato) {
                    const idx = this.inventarioGatos.findIndex(g => g.id === d.id);
                    if (idx !== -1) this.inventarioGatos[idx] = data.gato;
                    this.modal.gato.abierto = false;
                    window.CyberToast.show(data.mensaje || 'Acompañante actualizado.', 'success');
                } else {
                    window.CyberToast.show(data.mensaje || 'Error al modificar gato.', 'error');
                }
            } catch {
                window.CyberToast.show('Error de conexión.', 'error');
            }
        },

        async eliminarGato(idGato, nombreGato) {
            if (!confirm(`¿Dar de baja a "${nombreGato}"?`)) return;
            try {
                const { ok, data } = await window.apiFetch(`/api/gatos/${encodeURIComponent(idGato)}`, { method: 'DELETE' });
                if (ok) {
                    this.inventarioGatos = this.inventarioGatos.filter(g => g.id !== idGato);
                    window.CyberToast.show(data.mensaje || 'Acompañante eliminado.', 'success');
                } else {
                    window.CyberToast.show(data.mensaje || 'Error al eliminar gato.', 'error');
                }
            } catch {
                window.CyberToast.show('Error de conexión.', 'error');
            }
        }
    }));
});
