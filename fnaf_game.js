/* ========================================================================== */
/* MOTOR NATIVO 60FPS: FIVE NIGHTS AT CYBERCATÉ / FREDDY'S 1 + WEB AUDIO      */
/* ========================================================================== */
window.CyberFNAF = {
    canvas: null,
    ctx: null,
    rafId: null,
    running: false,
    muted: false,
    audioCtx: null,
    fanNode: null,
    fanGain: null,
    lastTick: 0,

    // Estado del juego
    phase: 'title', // 'title' | 'playing' | 'powerout' | 'jumpscare' | 'win'
    panX: 0.5, // 0 = izquierda, 1 = derecha
    targetPanX: 0.5,
    leftDoor: false,
    rightDoor: false,
    leftLight: false,
    rightLight: false,
    camOpen: false,
    currentCam: '1A',
    power: 100,
    hour: 0, // 0 = 12 AM ... 6 = 6 AM
    hourTimer: 0,
    staticSeed: 0,
    jumpscareWho: '',
    jumpscareTimer: 0,
    powerOutTimer: 0,

    // IA Animatrónicos (ubicaciones: '1A','1B','1C','2A','2B','4A','4B','DOOR_L','DOOR_R')
    ai: {
        bonnie: { loc: '1A', timer: 6.5 },
        chica: { loc: '1A', timer: 7.5 },
        freddy: { loc: '1A', timer: 11.0 },
        foxy: { stage: 0, timer: 9.0 } // 0..3 (3 = corriendo al pasillo)
    },

    cams: [
        { id: '1A', name: 'CAM 1A · Escenario' },
        { id: '1B', name: 'CAM 1B · Comedor' },
        { id: '1C', name: 'CAM 1C · Pirate Cove' },
        { id: '2A', name: 'CAM 2A · Pasillo Oeste' },
        { id: '4A', name: 'CAM 4A · Pasillo Este' }
    ],

    init(canvasEl) {
        this.canvas = canvasEl;
        this.ctx = canvasEl.getContext('2d');
        this.bindEvents();
        this.phase = 'title';
        this.startLoop();
    },

    bindEvents() {
        if (this.canvas._fnafBound) return;
        this.canvas._fnafBound = true;

        this.canvas.addEventListener('mousemove', (e) => {
            if (this.phase !== 'playing' || this.camOpen) return;
            const rect = this.canvas.getBoundingClientRect();
            const nx = (e.clientX - rect.left) / rect.width;
            this.targetPanX = Math.max(0, Math.min(1, nx));
        });

        this.canvas.addEventListener('click', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            const x = ((e.clientX - rect.left) / rect.width) * 900;
            const y = ((e.clientY - rect.top) / rect.height) * 540;
            this.handleClick(x, y);
        });
    },

    ensureAudio() {
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return null;
            if (!this.audioCtx) this.audioCtx = new Ctx();
            if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
            return this.audioCtx;
        } catch {
            return null;
        }
    },

    startFanHum() {
        if (this.muted) return;
        const ctx = this.ensureAudio();
        if (!ctx || this.fanNode) return;
        try {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.value = 58;
            const filter = ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 140;
            gain.gain.value = 0.035;
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            this.fanNode = osc;
            this.fanGain = gain;
        } catch {}
    },

    stopFanHum() {
        try {
            if (this.fanNode) {
                this.fanNode.stop();
                this.fanNode.disconnect();
                this.fanNode = null;
            }
        } catch {}
    },

    playTone(freq, dur, type = 'square', vol = 0.08, endFreq = null) {
        if (this.muted) return;
        const ctx = this.ensureAudio();
        if (!ctx) return;
        try {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = type;
            const now = ctx.currentTime;
            osc.frequency.setValueAtTime(freq, now);
            if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
            gain.gain.setValueAtTime(vol, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + dur + 0.02);
        } catch {}
    },

    playNoise(dur, vol = 0.06, cutoff = 1200) {
        if (this.muted) return;
        const ctx = this.ensureAudio();
        if (!ctx) return;
        try {
            const len = Math.floor(ctx.sampleRate * dur);
            const buf = ctx.createBuffer(1, len, ctx.sampleRate);
            const data = buf.getChannelData(0);
            for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
            const src = ctx.createBufferSource();
            src.buffer = buf;
            const filter = ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.value = cutoff;
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(vol, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
            src.connect(filter);
            filter.connect(gain);
            gain.connect(ctx.destination);
            src.start();
        } catch {}
    },

    playJumpscareScream() {
        if (this.muted) return;
        this.playNoise(0.85, 0.24, 900);
        this.playTone(180, 0.8, 'sawtooth', 0.16, 720);
        setTimeout(() => this.playTone(620, 0.55, 'square', 0.12, 240), 80);
    },

    playToreadorNote(step) {
        const notes = [392, 440, 392, 330, 392, 440, 392, 330, 293.66, 330, 349.23, 392];
        const f = notes[step % notes.length];
        this.playTone(f, 0.28, 'triangle', 0.09);
    },

    toggleMute() {
        this.muted = !this.muted;
        if (this.muted) this.stopFanHum();
        else if (this.phase === 'playing') this.startFanHum();
        return this.muted;
    },

    startGame() {
        this.ensureAudio();
        this.phase = 'playing';
        this.panX = 0.5;
        this.targetPanX = 0.5;
        this.leftDoor = false;
        this.rightDoor = false;
        this.leftLight = false;
        this.rightLight = false;
        this.camOpen = false;
        this.currentCam = '1A';
        this.power = 100;
        this.hour = 0;
        this.hourTimer = 0;
        this.ai = {
            bonnie: { loc: '1A', timer: 7.0 },
            chica: { loc: '1A', timer: 8.5 },
            freddy: { loc: '1A', timer: 12.0 },
            foxy: { stage: 0, timer: 10.0 }
        };
        this.startFanHum();
        this.playTone(520, 0.12, 'sine', 0.08, 780);
    },

    stop() {
        this.running = false;
        this.stopFanHum();
        if (this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
    },

    startLoop() {
        if (this.running) return;
        this.running = true;
        this.lastTick = performance.now();
        const tick = (now) => {
            if (!this.running) return;
            const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTick) / 1000));
            this.lastTick = now;
            this.update(dt);
            this.render();
            this.rafId = requestAnimationFrame(tick);
        };
        this.rafId = requestAnimationFrame(tick);
    },

    getUsage() {
        let u = 1;
        if (this.leftDoor) u++;
        if (this.rightDoor) u++;
        if (this.leftLight || this.rightLight) u++;
        if (this.camOpen) u++;
        return Math.min(4, u);
    },

    triggerJumpscare(who) {
        this.phase = 'jumpscare';
        this.jumpscareWho = who;
        this.jumpscareTimer = 1.6;
        this.camOpen = false;
        this.stopFanHum();
        this.playJumpscareScream();
    },

    update(dt) {
        this.staticSeed += dt * 60;
        if (this.phase === 'playing') {
            this.panX += (this.targetPanX - this.panX) * Math.min(1, dt * 8);

            // Reloj: ~18 seg por hora (12 AM a 6 AM = ~108 seg)
            this.hourTimer += dt;
            if (this.hourTimer >= 18) {
                this.hourTimer = 0;
                this.hour++;
                this.playTone(880, 0.15, 'triangle', 0.06);
                if (this.hour >= 6) {
                    this.phase = 'win';
                    this.stopFanHum();
                    this.playTone(523, 0.25, 'triangle', 0.12, 784);
                    setTimeout(() => this.playTone(659, 0.35, 'triangle', 0.12, 1046), 220);
                    return;
                }
            }

            // Consumo de energía
            const usage = this.getUsage();
            this.power -= dt * (0.28 + usage * 0.36);
            if (this.power <= 0) {
                this.power = 0;
                this.leftDoor = false;
                this.rightDoor = false;
                this.leftLight = false;
                this.rightLight = false;
                this.camOpen = false;
                this.phase = 'powerout';
                this.powerOutTimer = 4.2;
                this.stopFanHum();
                return;
            }

            // IA de Bonnie (Izquierda)
            this.ai.bonnie.timer -= dt;
            if (this.ai.bonnie.timer <= 0) {
                this.ai.bonnie.timer = 5.5 + Math.random() * 4.5;
                if (this.ai.bonnie.loc === '1A') this.ai.bonnie.loc = '1B';
                else if (this.ai.bonnie.loc === '1B') this.ai.bonnie.loc = '2A';
                else if (this.ai.bonnie.loc === '2A') {
                    this.ai.bonnie.loc = 'DOOR_L';
                    this.playNoise(0.18, 0.05, 300);
                } else if (this.ai.bonnie.loc === 'DOOR_L') {
                    if (this.leftDoor) {
                        this.ai.bonnie.loc = '1B';
                        this.playNoise(0.2, 0.08, 200);
                    } else {
                        this.triggerJumpscare('BONNIE');
                    }
                }
            }

            // IA de Chica (Derecha)
            this.ai.chica.timer -= dt;
            if (this.ai.chica.timer <= 0) {
                this.ai.chica.timer = 6.0 + Math.random() * 4.5;
                if (this.ai.chica.loc === '1A') this.ai.chica.loc = '1B';
                else if (this.ai.chica.loc === '1B') this.ai.chica.loc = '4A';
                else if (this.ai.chica.loc === '4A') {
                    this.ai.chica.loc = 'DOOR_R';
                    this.playNoise(0.18, 0.05, 320);
                } else if (this.ai.chica.loc === 'DOOR_R') {
                    if (this.rightDoor) {
                        this.ai.chica.loc = '1B';
                        this.playNoise(0.2, 0.08, 220);
                    } else {
                        this.triggerJumpscare('CHICA');
                    }
                }
            }

            // IA de Foxy (Pirate Cove 1C -> Puerta Izquierda)
            if (!(this.camOpen && this.currentCam === '1C')) {
                this.ai.foxy.timer -= dt;
                if (this.ai.foxy.timer <= 0) {
                    this.ai.foxy.timer = 8.0 + Math.random() * 4.0;
                    this.ai.foxy.stage++;
                    if (this.ai.foxy.stage >= 3) {
                        if (this.leftDoor) {
                            this.ai.foxy.stage = 0;
                            this.power = Math.max(0, this.power - 4);
                            this.playNoise(0.35, 0.14, 180);
                        } else {
                            this.triggerJumpscare('FOXY');
                        }
                    }
                }
            }

            // IA de Freddy (más activo desde 2 AM)
            if (this.hour >= 2) {
                this.ai.freddy.timer -= dt;
                if (this.ai.freddy.timer <= 0) {
                    this.ai.freddy.timer = 7.5 + Math.random() * 4.0;
                    if (this.ai.freddy.loc === '1A') this.ai.freddy.loc = '1B';
                    else if (this.ai.freddy.loc === '1B') this.ai.freddy.loc = '4A';
                    else if (this.ai.freddy.loc === '4A') this.ai.freddy.loc = 'DOOR_R';
                    else if (this.ai.freddy.loc === 'DOOR_R') {
                        if (this.rightDoor) this.ai.freddy.loc = '4A';
                        else this.triggerJumpscare('FREDDY');
                    }
                }
            }
        } else if (this.phase === 'powerout') {
            const prevStep = Math.floor(this.powerOutTimer * 3);
            this.powerOutTimer -= dt;
            const nextStep = Math.floor(this.powerOutTimer * 3);
            if (nextStep !== prevStep && this.powerOutTimer > 0.4) {
                this.playToreadorNote(12 - nextStep);
            }
            if (this.powerOutTimer <= 0) {
                this.triggerJumpscare('FREDDY');
            }
        } else if (this.phase === 'jumpscare') {
            this.jumpscareTimer -= dt;
        }
    },

    handleClick(x, y) {
        if (this.phase === 'title' || this.phase === 'win' || (this.phase === 'jumpscare' && this.jumpscareTimer <= 0)) {
            this.startGame();
            return;
        }
        if (this.phase !== 'playing') return;

        // Botón toggle Monitor de Cámaras (barra inferior)
        if (x >= 260 && x <= 640 && y >= 488 && y <= 532) {
            this.camOpen = !this.camOpen;
            this.leftLight = false;
            this.rightLight = false;
            this.playNoise(0.14, 0.08, 1800);
            this.playTone(this.camOpen ? 640 : 420, 0.08, 'sine', 0.06);
            return;
        }

        if (this.camOpen) {
            // Clic en botones de cámara en el minimapa (esquina inferior derecha)
            const camBoxes = [
                { id: '1A', x: 650, y: 270 },
                { id: '1B', x: 650, y: 315 },
                { id: '1C', x: 560, y: 360 },
                { id: '2A', x: 560, y: 410 },
                { id: '4A', x: 740, y: 410 }
            ];
            for (const b of camBoxes) {
                if (x >= b.x && x <= b.x + 82 && y >= b.y && y <= b.y + 34) {
                    this.currentCam = b.id;
                    this.playTone(920, 0.06, 'square', 0.05);
                    this.playNoise(0.1, 0.05, 2200);
                    return;
                }
            }
            return;
        }

        // Controles de puerta/luz izquierda y derecha según panX
        const offset = (this.panX - 0.5) * 260;
        const leftPanelX = 128 - offset;
        const rightPanelX = 772 - offset;

        // Izquierda: DOOR (y: 230..280) y LIGHT (y: 295..345)
        if (x >= leftPanelX - 28 && x <= leftPanelX + 28) {
            if (y >= 230 && y <= 280) {
                this.leftDoor = !this.leftDoor;
                this.playNoise(0.22, 0.14, 240);
                this.playTone(110, 0.18, 'triangle', 0.12, 65);
                return;
            }
            if (y >= 295 && y <= 345) {
                this.leftLight = !this.leftLight;
                this.rightLight = false;
                this.playTone(220, 0.07, 'sawtooth', 0.04);
                return;
            }
        }

        // Derecha: DOOR y LIGHT
        if (x >= rightPanelX - 28 && x <= rightPanelX + 28) {
            if (y >= 230 && y <= 280) {
                this.rightDoor = !this.rightDoor;
                this.playNoise(0.22, 0.14, 240);
                this.playTone(110, 0.18, 'triangle', 0.12, 65);
                return;
            }
            if (y >= 295 && y <= 345) {
                this.rightLight = !this.rightLight;
                this.leftLight = false;
                this.playTone(220, 0.07, 'sawtooth', 0.04);
                return;
            }
        }
    },

    drawAnimatronic(ctx, who, x, y, scale = 1) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);

        const colors = {
            FREDDY: { main: '#78350f', light: '#b45309', acc: '#0f172a' },
            BONNIE: { main: '#4338ca', light: '#818cf8', acc: '#dc2626' },
            CHICA: { main: '#eab308', light: '#fef08a', acc: '#f97316' },
            FOXY: { main: '#b91c1c', light: '#f87171', acc: '#111827' }
        }[who] || { main: '#78350f', light: '#b45309', acc: '#0f172a' };

        // Cuerpo
        ctx.fillStyle = colors.main;
        ctx.beginPath();
        ctx.roundRect(-34, 28, 68, 86, 18);
        ctx.fill();

        // Cabeza
        ctx.beginPath();
        ctx.ellipse(0, -10, 36, 34, 0, 0, Math.PI * 2);
        ctx.fill();

        // Orejas
        if (who === 'BONNIE') {
            ctx.fillRect(-26, -75, 16, 42);
            ctx.fillRect(10, -75, 16, 42);
        } else if (who === 'FREDDY' || who === 'FOXY') {
            ctx.beginPath(); ctx.arc(-28, -36, 12, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(28, -36, 12, 0, Math.PI * 2); ctx.fill();
        }
        if (who === 'FREDDY') {
            ctx.fillStyle = '#09090b';
            ctx.fillRect(-16, -68, 32, 26);
            ctx.fillRect(-24, -44, 48, 6);
        }

        // Hocico / Pico
        ctx.fillStyle = colors.light;
        ctx.beginPath();
        ctx.ellipse(0, 6, 20, 14, 0, 0, Math.PI * 2);
        ctx.fill();

        // Ojos brillantes en la oscuridad
        ctx.fillStyle = '#000000';
        ctx.beginPath(); ctx.arc(-13, -15, 9, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(13, -15, 9, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = '#f8fafc';
        ctx.beginPath(); ctx.arc(-13, -15, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(13, -15, 3.2, 0, Math.PI * 2); ctx.fill();

        // Dientes
        ctx.fillStyle = '#e2e8f0';
        for (let tx = -12; tx <= 12; tx += 8) {
            ctx.fillRect(tx - 2, 16, 4, 6);
        }

        ctx.restore();
    },

    render() {
        const ctx = this.ctx;
        if (!ctx) return;
        ctx.clearRect(0, 0, 900, 540);

        if (this.phase === 'title') {
            ctx.fillStyle = '#05070b';
            ctx.fillRect(0, 0, 900, 540);
            this.drawAnimatronic(ctx, 'FREDDY', 670, 290, 2.2);
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.fillRect(0, 0, 900, 540);

            ctx.fillStyle = '#f8fafc';
            ctx.font = 'bold 42px monospace';
            ctx.fillText('FIVE NIGHTS AT', 64, 150);
            ctx.fillStyle = '#60a5fa';
            ctx.font = 'bold 50px monospace';
            ctx.fillText("FREDDY'S 1", 64, 210);
            ctx.fillStyle = '#94a3b8';
            ctx.font = '18px monospace';
            ctx.fillText('Edición CyberCaté · 60 FPS + Audio', 64, 252);

            ctx.fillStyle = '#2563eb';
            ctx.beginPath();
            ctx.roundRect(64, 310, 250, 58, 12);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 22px monospace';
            ctx.fillText('▶ INICIAR NOCHE 1', 84, 346);
            return;
        }

        if (this.phase === 'win') {
            ctx.fillStyle = '#020617';
            ctx.fillRect(0, 0, 900, 540);
            ctx.fillStyle = '#fde047';
            ctx.font = 'bold 84px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('6:00 AM', 450, 250);
            ctx.fillStyle = '#34d399';
            ctx.font = '24px monospace';
            ctx.fillText('¡SOBREVIVISTE LA NOCHE! · Clic para jugar otra vez', 450, 320);
            ctx.textAlign = 'left';
            return;
        }

        if (this.phase === 'jumpscare') {
            const shakeX = (Math.random() - 0.5) * 28;
            const shakeY = (Math.random() - 0.5) * 28;
            ctx.fillStyle = this.jumpscareTimer > 0 && Math.floor(this.jumpscareTimer * 25) % 2 === 0 ? '#450a0a' : '#09090b';
            ctx.fillRect(0, 0, 900, 540);
            this.drawAnimatronic(ctx, this.jumpscareWho || 'FREDDY', 450 + shakeX, 280 + shakeY, 3.6);
            if (this.jumpscareTimer <= 0) {
                ctx.fillStyle = 'rgba(0,0,0,0.75)';
                ctx.fillRect(0, 0, 900, 540);
                ctx.fillStyle = '#ef4444';
                ctx.font = 'bold 54px monospace';
                ctx.textAlign = 'center';
                ctx.fillText('GAME OVER', 450, 250);
                ctx.fillStyle = '#e2e8f0';
                ctx.font = '20px monospace';
                ctx.fillText('Haz clic para intentar de nuevo', 450, 310);
                ctx.textAlign = 'left';
            }
            return;
        }

        if (this.phase === 'powerout') {
            ctx.fillStyle = '#020307';
            ctx.fillRect(0, 0, 900, 540);
            if (Math.floor(this.powerOutTimer * 6) % 2 === 0) {
                this.drawAnimatronic(ctx, 'FREDDY', 170, 260, 1.3);
            }
            ctx.fillStyle = '#64748b';
            ctx.font = '16px monospace';
            ctx.fillText('SIN ENERGÍA...', 24, 36);
            return;
        }

        // FASE PLAYING
        if (this.camOpen) {
            this.renderCameraView(ctx);
        } else {
            this.renderOfficeView(ctx);
        }

        // HUD superior derecho (Hora) e inferior izquierdo (Energía)
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 26px monospace';
        ctx.textAlign = 'right';
        ctx.fillText((this.hour === 0 ? '12' : String(this.hour)) + ' AM', 876, 42);
        ctx.font = '14px monospace';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText('NOCHE 1', 876, 64);
        ctx.textAlign = 'left';

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 18px monospace';
        ctx.fillText(`Energía: ${Math.ceil(this.power)}%`, 24, 496);
        ctx.fillText('Uso:', 24, 522);
        const usage = this.getUsage();
        for (let i = 0; i < 4; i++) {
            ctx.fillStyle = i < usage ? (i >= 3 ? '#ef4444' : (i === 2 ? '#facc15' : '#22c55e')) : '#1e293b';
            ctx.fillRect(80 + i * 22, 507, 16, 18);
        }

        // Barra toggle de cámara
        ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(260, 488, 380, 44, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 16px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(this.camOpen ? '▼ CERRAR MONITOR DE CÁMARAS' : '▲ ABRIR MONITOR DE CÁMARAS', 450, 516);
        ctx.textAlign = 'left';
    },

    renderOfficeView(ctx) {
        const offset = (this.panX - 0.5) * 260;

        // Fondo oficina
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, 900, 540);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-150 - offset, 70, 1200, 340);

        // Ventana central y póster CyberCaté
        ctx.fillStyle = '#020617';
        ctx.fillRect(310 - offset, 110, 280, 170);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 6;
        ctx.strokeRect(310 - offset, 110, 280, 170);

        // Escritorio + monitor + ventilador
        ctx.fillStyle = '#334155';
        ctx.fillRect(240 - offset, 330, 420, 150);
        ctx.fillStyle = '#09090b';
        ctx.fillRect(280 - offset, 265, 90, 65);

        // Puerta Izquierda
        ctx.fillStyle = this.leftLight ? '#1e293b' : '#020617';
        ctx.fillRect(20 - offset, 90, 88, 330);
        if (this.leftLight && this.ai.bonnie.loc === 'DOOR_L' && !this.leftDoor) {
            this.drawAnimatronic(ctx, 'BONNIE', 64 - offset, 250, 1.15);
        }
        if (this.leftDoor) {
            ctx.fillStyle = '#475569';
            ctx.fillRect(20 - offset, 90, 88, 330);
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 3;
            ctx.strokeRect(20 - offset, 90, 88, 330);
        }

        // Puerta Derecha
        ctx.fillStyle = this.rightLight ? '#1e293b' : '#020617';
        ctx.fillRect(792 - offset, 90, 88, 330);
        if (this.rightLight && (this.ai.chica.loc === 'DOOR_R' || this.ai.freddy.loc === 'DOOR_R') && !this.rightDoor) {
            this.drawAnimatronic(ctx, this.ai.freddy.loc === 'DOOR_R' ? 'FREDDY' : 'CHICA', 836 - offset, 250, 1.15);
        }
        if (this.rightDoor) {
            ctx.fillStyle = '#475569';
            ctx.fillRect(792 - offset, 90, 88, 330);
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 3;
            ctx.strokeRect(792 - offset, 90, 88, 330);
        }

        // Botones Puerta / Luz Izquierda
        const lx = 128 - offset;
        ctx.fillStyle = this.leftDoor ? '#ef4444' : '#22c55e';
        ctx.fillRect(lx - 26, 230, 52, 48);
        ctx.fillStyle = this.leftLight ? '#fde047' : '#64748b';
        ctx.fillRect(lx - 26, 295, 52, 48);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 11px monospace';
        ctx.fillText('DOOR', lx - 15, 258);
        ctx.fillText('LIGHT', lx - 18, 323);

        // Botones Puerta / Luz Derecha
        const rx = 772 - offset;
        ctx.fillStyle = this.rightDoor ? '#ef4444' : '#22c55e';
        ctx.fillRect(rx - 26, 230, 52, 48);
        ctx.fillStyle = this.rightLight ? '#fde047' : '#64748b';
        ctx.fillRect(rx - 26, 295, 52, 48);
        ctx.fillStyle = '#0f172a';
        ctx.fillText('DOOR', rx - 15, 258);
        ctx.fillText('LIGHT', rx - 18, 323);
    },

    renderCameraView(ctx) {
        ctx.fillStyle = '#030712';
        ctx.fillRect(0, 0, 900, 540);

        // Dibujar sala según cámara
        ctx.fillStyle = '#111827';
        ctx.fillRect(40, 40, 820, 430);

        if (this.currentCam === '1A') {
            if (this.ai.freddy.loc === '1A') this.drawAnimatronic(ctx, 'FREDDY', 450, 250, 1.5);
            if (this.ai.bonnie.loc === '1A') this.drawAnimatronic(ctx, 'BONNIE', 260, 265, 1.4);
            if (this.ai.chica.loc === '1A') this.drawAnimatronic(ctx, 'CHICA', 640, 265, 1.4);
        } else if (this.currentCam === '1B') {
            if (this.ai.freddy.loc === '1B') this.drawAnimatronic(ctx, 'FREDDY', 450, 250, 1.3);
            if (this.ai.bonnie.loc === '1B') this.drawAnimatronic(ctx, 'BONNIE', 280, 260, 1.3);
            if (this.ai.chica.loc === '1B') this.drawAnimatronic(ctx, 'CHICA', 620, 260, 1.3);
        } else if (this.currentCam === '1C') {
            ctx.fillStyle = '#4c1d95';
            ctx.fillRect(280, 110, 140, 280);
            ctx.fillRect(480, 110, 140, 280);
            if (this.ai.foxy.stage >= 1) {
                this.drawAnimatronic(ctx, 'FOXY', 450, 265, 1.1 + this.ai.foxy.stage * 0.25);
            }
        } else if (this.currentCam === '2A') {
            if (this.ai.bonnie.loc === '2A') this.drawAnimatronic(ctx, 'BONNIE', 450, 260, 1.6);
        } else if (this.currentCam === '4A') {
            if (this.ai.chica.loc === '4A') this.drawAnimatronic(ctx, 'CHICA', 380, 260, 1.5);
            if (this.ai.freddy.loc === '4A') this.drawAnimatronic(ctx, 'FREDDY', 530, 260, 1.5);
        }

        // Estática CRT
        ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
        for (let i = 0; i < 65; i++) {
            const sy = (Math.sin(this.staticSeed + i * 19) * 0.5 + 0.5) * 480;
            ctx.fillRect(40, sy, 820, 2);
        }

        // Indicador REC
        if (Math.floor(this.staticSeed / 15) % 2 === 0) {
            ctx.fillStyle = '#ef4444';
            ctx.beginPath(); ctx.arc(72, 72, 10, 0, Math.PI * 2); ctx.fill();
        }
        const camObj = this.cams.find(c => c.id === this.currentCam);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 20px monospace';
        ctx.fillText(camObj ? camObj.name : this.currentCam, 94, 79);

        // Minimapa de cámaras
        const camBoxes = [
            { id: '1A', x: 650, y: 270 },
            { id: '1B', x: 650, y: 315 },
            { id: '1C', x: 560, y: 360 },
            { id: '2A', x: 560, y: 410 },
            { id: '4A', x: 740, y: 410 }
        ];
        for (const b of camBoxes) {
            ctx.fillStyle = this.currentCam === b.id ? '#22c55e' : '#1e293b';
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 2;
            ctx.fillRect(b.x, b.y, 82, 34);
            ctx.strokeRect(b.x, b.y, 82, 34);
            ctx.fillStyle = this.currentCam === b.id ? '#052e16' : '#f8fafc';
            ctx.font = 'bold 14px monospace';
            ctx.fillText(b.id, b.x + 26, b.y + 22);
        }
    }
};
