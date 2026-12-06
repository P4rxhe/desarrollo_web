/* ========================================================================== */
/* COMPONENTE ALPINE: authApp (Login JWT, Registro Seguro y CyberSnake v2)    */
/* ========================================================================== */
document.addEventListener('alpine:init', () => {
    Alpine.data('authApp', () => ({
        vista: 'login',
        lang: window.CyberAuth.getLang(),
        cargando: false,
        mensajeError: '',
        mensajeExito: '',
        sesionActiva: null,

        verPasswordLogin: false,
        mostrarImagenTemporal: false,
        temporizadorImagen: null,
        mostrarSnake: false,
        mostrarFnaf: false,
        fnafMuted: false,
        fnafUrl: 'https://dorukyum.github.io/FNAF-Web/',
        registroClicsSecretos: [],

        hoyISO: new Date().toISOString().slice(0, 10),
        loginData: { correo: '', password: '' },
        regData: { nombre: '', nickname: '', correo: '', fechaNacimiento: '', password: '', confirm: '' },

        init() {
            const params = new URLSearchParams(window.location.search);
            if (params.get('expired') === '1') {
                this.mensajeError = this.t('sessionExpiredMsg');
            }

            const token = window.CyberAuth.getToken();
            const user = window.CyberAuth.getUser();
            if (token && user && user.rol) {
                this.sesionActiva = user;
            }
        },

        t(key) {
            return window.CyberI18n.t(key, this.lang);
        },

        cambiarIdioma(nuevo) {
            this.lang = window.CyberAuth.setLang(nuevo);
        },

        irASesionActiva() {
            if (this.sesionActiva && this.sesionActiva.rol) {
                window.location.href = `${this.sesionActiva.rol}.html`;
            }
        },

        cerrarSesionExistente() {
            window.CyberAuth.clearSession();
            this.sesionActiva = null;
        },

        mostrarRegistro() {
            this.mensajeError = '';
            this.mensajeExito = '';
            this.vista = 'registro';
        },

        volverLogin() {
            this.mensajeError = '';
            this.vista = 'login';
        },

        // ==================================================================
        // EASTER EGG: AUDIO, IMAGEN Y ACTIVACIÓN DE CYBERSNAKE v2
        // ==================================================================
        registrarClicSecreto() {
            const audio = document.getElementById('audio-secreto');
            if (audio) {
                audio.currentTime = 0;
                audio.play().catch(() => {});
            }

            this.mostrarImagenTemporal = true;
            if (this.temporizadorImagen) clearTimeout(this.temporizadorImagen);

            this.temporizadorImagen = setTimeout(() => {
                this.mostrarImagenTemporal = false;
                if (audio) audio.pause();
            }, 1800);

            const ahora = Date.now();
            this.registroClicsSecretos.push(ahora);
            this.registroClicsSecretos = this.registroClicsSecretos.filter(t => ahora - t <= 90000);

            if (this.registroClicsSecretos.length >= 2) {
                setTimeout(() => {
                    this.mostrarImagenTemporal = false;
                    if (audio) audio.pause();
                    this.mostrarSnake = true;
                    iniciarJuegoSnake();
                }, 450);
                this.registroClicsSecretos = [];
            }
        },

        abrirRickroll() {
            window.open('https://www.youtube.com/watch?v=dQw4w9WgXcQ', '_blank', 'noopener,noreferrer');
        },

        abrirJuegoAzul() {
            this.mostrarFnaf = true;
            this.$nextTick(() => {
                const canvas = document.getElementById('lienzo-fnaf');
                if (canvas && window.CyberFNAF) {
                    window.CyberFNAF.init(canvas);
                }
            });
        },

        alternarSonidoFnaf() {
            if (window.CyberFNAF) {
                this.fnafMuted = window.CyberFNAF.toggleMute();
            }
        },

        reiniciarFnaf() {
            if (window.CyberFNAF) {
                window.CyberFNAF.startGame();
            }
        },

        cerrarFnaf() {
            this.mostrarFnaf = false;
            if (window.CyberFNAF) {
                window.CyberFNAF.stop();
            }
        },

        cerrarSnake() {
            this.mostrarSnake = false;
            detenerJuegoSnake();
        },

        // ==================================================================
        // INICIO DE SESIÓN CON API EXPRESS + JWT
        // ==================================================================
        async procesarLogin() {
            this.mensajeError = '';
            this.mensajeExito = '';
            this.cargando = true;

            const correo = this.loginData.correo.trim().toLowerCase();
            const password = this.loginData.password.trim();

            try {
                const { ok, data } = await window.apiFetch('/api/login', {
                    method: 'POST',
                    skipAuthRedirect: true,
                    body: JSON.stringify({ correo, password })
                });

                if (ok && data.token && data.usuario) {
                    window.CyberAuth.setSession(data.token, data.usuario);
                    const rol = data.usuario.rol;
                    window.location.href = `${rol}.html`;
                    return;
                }

                this.mensajeError = data.mensaje || 'Credenciales incorrectas.';
            } catch (err) {
                this.mensajeError = 'No se pudo conectar con el servidor de CyberCaté.';
            } finally {
                this.cargando = false;
            }
        },

        // ==================================================================
        // REGISTRO DE CLIENTES CON HASH BCRYPT EN MONGODB
        // ==================================================================
        async procesarRegistro() {
            this.mensajeError = '';
            this.mensajeExito = '';

            if (this.regData.password !== this.regData.confirm) {
                this.mensajeError = this.lang === 'en'
                    ? 'Passwords do not match.'
                    : 'Las contraseñas no coinciden.';
                return;
            }

            this.cargando = true;
            const correo = this.regData.correo.trim().toLowerCase();

            try {
                const { ok, data } = await window.apiFetch('/api/registro', {
                    method: 'POST',
                    skipAuthRedirect: true,
                    body: JSON.stringify({
                        nombre: this.regData.nombre.trim(),
                        nickname: this.regData.nickname.trim(),
                        correo,
                        fechaNacimiento: this.regData.fechaNacimiento || '',
                        password: this.regData.password.trim(),
                        idioma: this.lang
                    })
                });

                if (ok) {
                    this.loginData.correo = correo;
                    this.loginData.password = '';
                    this.regData = { nombre: '', nickname: '', correo: '', fechaNacimiento: '', password: '', confirm: '' };
                    this.vista = 'login';
                    this.mensajeExito = data.mensaje || '¡Cuenta creada exitosamente! Ya puedes iniciar sesión.';
                    window.CyberToast.show(this.mensajeExito, 'success');
                } else {
                    this.mensajeError = data.mensaje || 'No se pudo completar el registro.';
                }
            } catch (error) {
                this.mensajeError = 'Error de conexión al intentar registrar la cuenta.';
            } finally {
                this.cargando = false;
            }
        }
    }));
});

/* ========================================================================== */
/* MOTOR DE CYBERSNAKE v3 (60fps Lerp, Partículas, Cola de Direcciones, Touch)*/
/* ========================================================================== */
let rafSnake = null;
let serpiente = [];
let serpientePrev = [];
let particulasSnake = [];
let comida = { x: 0, y: 0 };
let dx = 24;
let dy = 0;
let colaDirecciones = [];
let puntuacionSnake = 0;
let recordSnake = parseInt(localStorage.getItem('cybercate_snake_best') || '0', 10) || 0;
let juegoPausado = false;
let juegoTerminado = false;
let velocidadBaseMs = 85;
let velocidadMs = 85;
let ultimoTickSnake = 0;
let pulsoComida = 0;
const cuadricula = 24; // 480 / 24 = 20x20 celdas exactas

function cambiarVelocidadBaseSnake(ms, btn) {
    velocidadBaseMs = ms;
    velocidadMs = Math.max(55, velocidadBaseMs - Math.floor(puntuacionSnake / 5) * 6);
    document.querySelectorAll('[data-snake-speed]').forEach(el => el.classList.remove('activo'));
    if (btn) btn.classList.add('activo');
}

function iniciarJuegoSnake() {
    const canvas = document.getElementById('lienzo-snake');
    if (!canvas) return;

    const pantallaPerdiste = document.getElementById('pantalla-perdiste');
    const pantallaPausa = document.getElementById('pantalla-pausa-snake');
    const btnPausa = document.getElementById('btn-pausa-snake');
    if (pantallaPerdiste) pantallaPerdiste.style.display = 'none';
    if (pantallaPausa) pantallaPausa.style.display = 'none';
    if (btnPausa) btnPausa.innerText = '⏸ Pausa';

    juegoPausado = false;
    juegoTerminado = false;
    puntuacionSnake = 0;
    velocidadMs = velocidadBaseMs;
    colaDirecciones = [];
    particulasSnake = [];

    serpiente = [
        { x: cuadricula * 10, y: cuadricula * 10 },
        { x: cuadricula * 9, y: cuadricula * 10 },
        { x: cuadricula * 8, y: cuadricula * 10 }
    ];
    serpientePrev = serpiente.map(s => ({ ...s }));
    dx = cuadricula;
    dy = 0;
    ultimoTickSnake = performance.now();

    actualizarMarcadoresSnake();
    generarComidaSnake(canvas);

    document.removeEventListener('keydown', manejarTeclasSnake);
    document.addEventListener('keydown', manejarTeclasSnake);
    configurarSwipeSnake(canvas);

    if (rafSnake) cancelAnimationFrame(rafSnake);
    const loop = (ahora) => {
        if (!rafSnake) return;
        if (!juegoPausado && !juegoTerminado) {
            if (ahora - ultimoTickSnake >= velocidadMs) {
                ultimoTickSnake = ahora;
                actualizarJuegoSnake(canvas);
            }
            const progreso = Math.min(1, Math.max(0, (ahora - ultimoTickSnake) / velocidadMs));
            dibujarEscenaSnake(canvas, progreso);
        } else {
            dibujarEscenaSnake(canvas, 1);
        }
        rafSnake = requestAnimationFrame(loop);
    };
    rafSnake = requestAnimationFrame(loop);
}

function detenerJuegoSnake() {
    if (rafSnake) cancelAnimationFrame(rafSnake);
    rafSnake = null;
    document.removeEventListener('keydown', manejarTeclasSnake);
}

function alternarPausaSnake() {
    if (juegoTerminado) return;
    juegoPausado = !juegoPausado;
    const pantallaPausa = document.getElementById('pantalla-pausa-snake');
    const btnPausa = document.getElementById('btn-pausa-snake');
    if (pantallaPausa) pantallaPausa.style.display = juegoPausado ? 'flex' : 'none';
    if (btnPausa) btnPausa.innerText = juegoPausado ? '▶ Seguir' : '⏸ Pausa';
}

function moverSnakeManual(nx, ny) {
    if (juegoPausado || juegoTerminado) return;
    const targetDx = nx * cuadricula;
    const targetDy = ny * cuadricula;

    // Verificar contra dirección actual o última de la cola
    const dirActual = colaDirecciones.length > 0
        ? colaDirecciones[colaDirecciones.length - 1]
        : { dx, dy };

    // Evitar girar 180 grados sobre sí mismo
    if ((targetDx !== 0 && dirActual.dx === -targetDx) || (targetDy !== 0 && dirActual.dy === -targetDy)) return;
    if (targetDx === dirActual.dx && targetDy === dirActual.dy) return;

    colaDirecciones.push({ dx: targetDx, dy: targetDy });

    // Si ya pasó más de un 25% del tiempo del tick, procesar el giro de inmediato para respuesta instantánea
    const ahora = performance.now();
    const tiempoTranscurrido = ahora - ultimoTickSnake;
    const canvas = document.getElementById('lienzo-snake');
    if (tiempoTranscurrido > velocidadMs * 0.25 && canvas) {
        ultimoTickSnake = ahora;
        actualizarJuegoSnake(canvas);
    }
}

function manejarTeclasSnake(evento) {
    const key = evento.key.toLowerCase();

    if (key === ' ' || key === 'p') {
        evento.preventDefault();
        if (juegoTerminado) {
            iniciarJuegoSnake();
        } else {
            alternarPausaSnake();
        }
        return;
    }

    if (key === 'enter' && juegoTerminado) {
        evento.preventDefault();
        iniciarJuegoSnake();
        return;
    }

    if (key === 'arrowleft' || key === 'a') {
        evento.preventDefault();
        moverSnakeManual(-1, 0);
    } else if (key === 'arrowup' || key === 'w') {
        evento.preventDefault();
        moverSnakeManual(0, -1);
    } else if (key === 'arrowright' || key === 'd') {
        evento.preventDefault();
        moverSnakeManual(1, 0);
    } else if (key === 'arrowdown' || key === 's') {
        evento.preventDefault();
        moverSnakeManual(0, 1);
    }
}

function configurarSwipeSnake(canvas) {
    if (canvas.dataset.swipeReady) return;
    canvas.dataset.swipeReady = '1';
    let touchStartX = 0;
    let touchStartY = 0;

    canvas.addEventListener('touchstart', (e) => {
        const t = e.touches[0];
        touchStartX = t.clientX;
        touchStartY = t.clientY;
    }, { passive: true });

    canvas.addEventListener('touchend', (e) => {
        const t = e.changedTouches[0];
        const diffX = t.clientX - touchStartX;
        const diffY = t.clientY - touchStartY;
        if (Math.abs(diffX) < 18 && Math.abs(diffY) < 18) return;
        if (Math.abs(diffX) > Math.abs(diffY)) {
            moverSnakeManual(diffX > 0 ? 1 : -1, 0);
        } else {
            moverSnakeManual(0, diffY > 0 ? 1 : -1);
        }
    }, { passive: true });
}

function actualizarMarcadoresSnake() {
    const marcador = document.getElementById('marcador-snake');
    const recordEl = document.getElementById('record-snake');
    const nivelEl = document.getElementById('nivel-snake');
    const nivel = Math.floor(puntuacionSnake / 5) + 1;

    if (marcador) marcador.innerText = puntuacionSnake;
    if (recordEl) recordEl.innerText = recordSnake;
    if (nivelEl) nivelEl.innerText = nivel;
}

function crearParticulasSnake(x, y) {
    const colores = ['#fbbf24', '#34d399', '#38bdf8', '#f472b6'];
    for (let i = 0; i < 14; i++) {
        const angulo = (Math.PI * 2 * i) / 14 + Math.random() * 0.3;
        const vel = 1.4 + Math.random() * 2.6;
        particulasSnake.push({
            x: x + cuadricula / 2,
            y: y + cuadricula / 2,
            vx: Math.cos(angulo) * vel,
            vy: Math.sin(angulo) * vel,
            vida: 1,
            color: colores[i % colores.length],
            radio: 2.2 + Math.random() * 2.2
        });
    }
}

function actualizarJuegoSnake(canvas) {
    if (juegoPausado || juegoTerminado) return;

    if (colaDirecciones.length > 0) {
        const nextDir = colaDirecciones.shift();
        dx = nextDir.dx;
        dy = nextDir.dy;
    }

    const cabeza = { x: serpiente[0].x + dx, y: serpiente[0].y + dy };

    // Verificar colisión antes de mover
    if (
        cabeza.x < 0 ||
        cabeza.x >= canvas.width ||
        cabeza.y < 0 ||
        cabeza.y >= canvas.height ||
        serpiente.some(seg => seg.x === cabeza.x && seg.y === cabeza.y)
    ) {
        juegoTerminado = true;
        const pantallaPerdiste = document.getElementById('pantalla-perdiste');
        const resumen = document.getElementById('resumen-final-snake');
        if (resumen) {
            resumen.innerText = `Puntos: ${puntuacionSnake} · Récord: ${recordSnake}`;
        }
        if (pantallaPerdiste) pantallaPerdiste.style.display = 'flex';
        return;
    }

    serpientePrev = serpiente.map(seg => ({ ...seg }));
    serpiente.unshift(cabeza);

    if (cabeza.x === comida.x && cabeza.y === comida.y) {
        puntuacionSnake++;
        if (puntuacionSnake > recordSnake) {
            recordSnake = puntuacionSnake;
            localStorage.setItem('cybercate_snake_best', String(recordSnake));
        }

        crearParticulasSnake(comida.x, comida.y);
        // Acelerar sutilmente cada 5 puntos hasta un límite cómodo
        velocidadMs = Math.max(55, velocidadBaseMs - Math.floor(puntuacionSnake / 5) * 6);

        actualizarMarcadoresSnake();
        generarComidaSnake(canvas);
        serpientePrev.push({ ...serpientePrev[serpientePrev.length - 1] });
    } else {
        serpiente.pop();
    }
}

function dibujarEscenaSnake(canvas, progreso = 1) {
    const ctx = canvas.getContext('2d');
    pulsoComida += 0.09;

    // Fondo cyber oscuro con viñeta sutil
    const gradFondo = ctx.createRadialGradient(
        canvas.width / 2, canvas.height / 2, 40,
        canvas.width / 2, canvas.height / 2, canvas.width * 0.72
    );
    gradFondo.addColorStop(0, '#0b1224');
    gradFondo.addColorStop(1, '#060913');
    ctx.fillStyle = gradFondo;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Cuadrícula sutil futurista
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.065)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= canvas.width; x += cuadricula) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    for (let y = 0; y <= canvas.height; y += cuadricula) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }

    // Comida neón pulsante con anillo orbital
    const cx = comida.x + cuadricula / 2;
    const cy = comida.y + cuadricula / 2;
    const radio = (cuadricula / 2 - 4) + Math.sin(pulsoComida * 1.4) * 1.6;

    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radio + 4, pulsoComida, pulsoComida + Math.PI * 1.35);
    ctx.stroke();

    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(cx, cy, radio, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(cx - 2.5, cy - 2.5, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Partículas al comer
    for (let i = particulasSnake.length - 1; i >= 0; i--) {
        const p = particulasSnake[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vida -= 0.045;
        if (p.vida <= 0) {
            particulasSnake.splice(i, 1);
            continue;
        }
        ctx.save();
        ctx.globalAlpha = p.vida;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radio * p.vida, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // Serpiente interpolada suavemente a 60fps
    for (let idx = serpiente.length - 1; idx >= 0; idx--) {
        const curr = serpiente[idx];
        const prev = serpientePrev[idx] || curr;
        const ix = prev.x + (curr.x - prev.x) * progreso;
        const iy = prev.y + (curr.y - prev.y) * progreso;
        const esCabeza = idx === 0;
        const t = idx / Math.max(1, serpiente.length - 1);

        ctx.save();
        ctx.fillStyle = esCabeza ? '#34d399' : (t < 0.45 ? '#10b981' : (t < 0.8 ? '#38bdf8' : '#818cf8'));
        if (esCabeza) {
            ctx.shadowColor = '#34d399';
            ctx.shadowBlur = 14;
        }
        const pad = esCabeza ? 1.2 : 2.2;
        const r = esCabeza ? 7 : 6;
        dibujarRectRedondeado(ctx, ix + pad, iy + pad, cuadricula - pad * 2, cuadricula - pad * 2, r);
        ctx.fill();
        ctx.restore();

        if (esCabeza) {
            // Orejitas cyber-gato sutiles y ojos direccionales
            ctx.fillStyle = '#070b14';
            const ojo1 = { x: ix + (dx < 0 ? 6 : 15), y: iy + (dy > 0 ? 15 : 7) };
            const ojo2 = { x: ix + (dx > 0 ? 15 : (dx < 0 ? 6 : 7)), y: iy + (dy < 0 ? 7 : 15) };
            ctx.beginPath();
            ctx.arc(ojo1.x, ojo1.y, 2.3, 0, Math.PI * 2);
            ctx.arc(ojo2.x, ojo2.y, 2.3, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

function dibujarRectRedondeado(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

function generarComidaSnake(canvas) {
    const cols = canvas.width / cuadricula;
    const rows = canvas.height / cuadricula;
    let nueva;
    do {
        nueva = {
            x: Math.floor(Math.random() * cols) * cuadricula,
            y: Math.floor(Math.random() * rows) * cuadricula
        };
    } while (serpiente.some(seg => seg.x === nueva.x && seg.y === nueva.y));
    comida = nueva;
}
