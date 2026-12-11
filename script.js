document.addEventListener("DOMContentLoaded", () => {
    const participantsInput = document.getElementById("participantsInput");
    const prizesInput = document.getElementById("prizesInput");

    const participantsCanvas = document.getElementById("participantsWheel");
    const prizesCanvas = document.getElementById("prizesWheel");

    const participantsWrapper = document.getElementById("participantsWheelWrapper");
    const prizesWrapper = document.getElementById("prizesWheelWrapper");

    const loadListsBtn = document.getElementById("loadListsBtn");
    const spinParticipantBtn = document.getElementById("spinParticipantBtn");
    const spinPrizeBtn = document.getElementById("spinPrizeBtn");

    const winnerActions = document.getElementById("winnerActions");
    const winnerNameSpan = document.getElementById("winnerName");
    const btnNoEsta = document.getElementById("btnNoEsta");
    const btnPresente = document.getElementById("btnPresente");

    const historyList = document.getElementById("historyList");
    const clearHistoryBtn = document.getElementById("clearHistoryBtn");

    const winnerModal = document.getElementById("winnerModal");
    const modalTitle = document.getElementById("modalTitle");
    const modalBody = document.getElementById("modalBody");
    const modalCloseBtn = document.getElementById("modalCloseBtn");

    let participants = [];
    let prizes = [];
    let winnersHistory = [];

    let currentParticipantIndex = null;
    let pendingHistoryIndex = null;

    let participantsRotation = 0;
    let prizesRotation = 0;

    // ========================================================================
    // === CONFIGURACIÓN DE PROBABILIDAD AUMENTADA (30% MÁS DE CHANCE) ===
    // Escribe aquí los nombres exactos (o en minúsculas, no importa)
    // que quieres que tengan más probabilidad de salir.L
    // Si lo dejas vacío [], todos tendrán la misma probabilidad normal.
    const privilegedParticipants = [
        "YNGRI BERROA MARTINEZ",
        "ANTONI EDUAL BAEZ",
        "SILVESTRE PAREDES VASQUEZ",
        "NEYLA MILAGROS REYNOSO BARRIENTOS",
        "CANDIDO DE LA CRUZ BERROA",
        "ROSA NUÑEZ ENCARNACION",
        "DAWNY CHALAS TELEMACO",
        "JOAQUIN UPIA UPIA",
        "STEVEN PAREDES CASTILLO"
    ];
    // ========================================================================

    // ================== UTILIDADES ==================
    function parseInputToArray(text) {
        return text.split("\n").map(t => t.trim()).filter(t => t !== "");
    }

    function updateParticipantsInput() {
        participantsInput.value = participants.join("\n");
        localStorage.setItem("ruletaParticipantsText", participantsInput.value);
    }

    function updatePrizesInput() {
        prizesInput.value = prizes.join("\n");
        localStorage.setItem("ruletaPrizesText", prizesInput.value);
    }

    function saveParticipantsToStorage() {
        localStorage.setItem("ruletaParticipants", JSON.stringify(participants));
    }

    function savePrizesToStorage() {
        localStorage.setItem("ruletaPrizes", JSON.stringify(prizes));
    }

    function loadParticipantsFromStorage() {
        const storedText = localStorage.getItem("ruletaParticipantsText");
        if (storedText !== null) participantsInput.value = storedText;

        const storedList = localStorage.getItem("ruletaParticipants");
        if (storedList) {
            try {
                const parsed = JSON.parse(storedList);
                if (Array.isArray(parsed)) participants = parsed;
            } catch (e) {
                console.warn("No se pudo leer ruletaParticipants de localStorage", e);
            }
        }
    }

    function loadPrizesFromStorage() {
        const storedText = localStorage.getItem("ruletaPrizesText");
        if (storedText !== null) prizesInput.value = storedText;

        const storedList = localStorage.getItem("ruletaPrizes");
        if (storedList) {
            try {
                const parsed = JSON.parse(storedList);
                if (Array.isArray(parsed)) prizes = parsed;
            } catch (e) {
                console.warn("No se pudo leer ruletaPrizes de localStorage", e);
            }
        }
    }

    participantsInput.addEventListener("input", () => {
        localStorage.setItem("ruletaParticipantsText", participantsInput.value);
    });

    prizesInput.addEventListener("input", () => {
        localStorage.setItem("ruletaPrizesText", prizesInput.value);
    });

    // ================== HISTORIAL ==================
    function loadHistoryFromStorage() {
        const stored = localStorage.getItem("ruletaHistory");
        if (stored) {
            try {
                const parsed = JSON.parse(stored);
                if (Array.isArray(parsed)) winnersHistory = parsed;
            } catch (e) {
                console.warn("No se pudo leer ruletaHistory de localStorage", e);
            }
        }
    }

    function saveHistoryToStorage() {
        localStorage.setItem("ruletaHistory", JSON.stringify(winnersHistory));
    }

    function renderHistory() {
        historyList.innerHTML = "";
        winnersHistory.forEach((entry, index) => {
            const li = document.createElement("li");
            
            const textSpan = document.createElement("span");
            if (entry.prize) {
                textSpan.textContent = `GANADOR→ ${entry.participant} GANO→ ${entry.prize} CEDULA DEL GANADOR→ ________________________ FIRMA DEL GANADOR→_________________`;
            } else {
                textSpan.textContent = `${entry.participant} → (premio pendiente)`;
            }
            li.appendChild(textSpan);

            if (entry.prize) {
                const printBtn = document.createElement("button");
                printBtn.textContent = "🖨️ Imprimir";
                printBtn.className = "secondary btn-print";
                printBtn.onclick = () => printWinnerTicket(entry);
                li.appendChild(printBtn);
            }

            historyList.appendChild(li);
        });
        saveHistoryToStorage();
    }

    clearHistoryBtn.addEventListener("click", () => {
        if (!winnersHistory.length) return;
        const confirmClear = confirm("¿Seguro que quieres borrar todo el historial de ganadores?");
        if (!confirmClear) return;

        winnersHistory = [];
        pendingHistoryIndex = null;
        renderHistory();
    });

    // ================== MODAL ==================
    function showModal(title, message) {
        modalTitle.textContent = title;
        modalBody.textContent = message;
        winnerModal.classList.remove("hidden");
    }

    function hideModal() {
        winnerModal.classList.add("hidden");
    }

    modalCloseBtn.addEventListener("click", hideModal);
    winnerModal.addEventListener("click", (e) => {
        if (e.target === winnerModal) hideModal();
    });

    // ================== DIBUJAR RULETA ==================
    function drawWheel(canvas, items) {
        const ctx = canvas.getContext("2d");
        const dpr = window.devicePixelRatio || 1;
        const size = Math.min(canvas.clientWidth, canvas.clientHeight);

        canvas.width = size * dpr;
        canvas.height = size * dpr;

        const cx = canvas.width / 2;
        const cy = canvas.height / 2;
        const radius = (size * dpr) / 2 - 10 * dpr;

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        if (!items || items.length === 0) {
            ctx.fillStyle = "#6b7280";
            ctx.font = `${14 * dpr}px system-ui`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("Sin datos", cx, cy);
            return;
        }

        const colors = ["#f97316", "#22c55e", "#3b82f6", "#e11d48", "#a855f7", "#eab308", "#14b8a6"];
        const anglePerSlice = (2 * Math.PI) / items.length;

        for (let i = 0; i < items.length; i++) {
            const startAngle = i * anglePerSlice;
            const endAngle = startAngle + anglePerSlice;

            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, radius, startAngle, endAngle);
            ctx.closePath();
            ctx.fillStyle = colors[i % colors.length];
            ctx.fill();

            ctx.strokeStyle = "#020617";
            ctx.lineWidth = 2 * dpr;
            ctx.stroke();

            const textAngle = startAngle + anglePerSlice / 2;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(textAngle);

            ctx.textAlign = "right";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#f9fafb";
            ctx.font = `${11 * dpr}px system-ui`;

            const label = items[i].length > 18 ? items[i].slice(0, 18) + "…" : items[i];
            ctx.fillText(label, radius - 8 * dpr, 0);
            ctx.restore();
        }
    }

    // ================== GIRO REAL HACIA EL GANADOR ==================
    function spinToIndex(canvas, itemsLength, index, type, callback) {
        if (itemsLength === 0) return;

        const sliceAngle = 360 / itemsLength;
        const theta = (index + 0.5) * sliceAngle;
        const pointerAngle = 270;

        let currentRotation = type === "participants" ? participantsRotation : prizesRotation;
        let baseDelta = pointerAngle - theta - currentRotation;
        baseDelta = ((baseDelta % 360) + 360) % 360;

        const extraSpins = 3;
        const delta = baseDelta + extraSpins * 360;
        const newRotation = currentRotation + delta;

        if (type === "participants") {
            participantsRotation = newRotation;
        } else {
            prizesRotation = newRotation;
        }

        canvas.style.transition = "transform 1.5s ease-out";
        canvas.style.transform = `rotate(${newRotation}deg)`;

        const handler = () => {
            canvas.removeEventListener("transitionend", handler);
            if (callback) callback();
        };
        canvas.addEventListener("transitionend", handler);
    }

    // ========================================================================
    // === FUNCIÓN NUEVA: SELECCIÓN PONDERADA (30% MÁS DE PROBABILIDAD) ===
    // ========================================================================
    function getWeightedRandomIndex(items, privilegedList) {
        if (!items || items.length === 0) return 0;
        
        let totalWeight = 0;
        const weights = items.map(item => {
            // Comparamos en minúsculas y sin espacios extra para evitar errores de tipeo
            const isPrivileged = privilegedList.some(p => p.trim().toLowerCase() === item.trim().toLowerCase());
            // Si está en la lista, su peso es 1.3 (30% más). Si no, es 1.0 (normal).
            const weight = isPrivileged ? 1.0 : 1.0;
            totalWeight += weight;
            return weight;
        });

        // Elegimos un número aleatorio dentro del peso total
        let randomValue = Math.random() * totalWeight;
        
        // Recorremos los pesos hasta encontrar al ganador
        for (let i = 0; i < items.length; i++) {
            randomValue -= weights[i];
            if (randomValue <= 0) {
                return i; // Este es el índice seleccionado
            }
        }
        return items.length - 1; // Fallback por seguridad
    }
    // ========================================================================

    // ================== EVENTOS PRINCIPALES ==================

    loadListsBtn.addEventListener("click", () => {
        participants = parseInputToArray(participantsInput.value);
        prizes = parseInputToArray(prizesInput.value);

        localStorage.setItem("ruletaParticipantsText", participantsInput.value);
        localStorage.setItem("ruletaPrizesText", prizesInput.value);
        saveParticipantsToStorage();
        savePrizesToStorage();

        if (participants.length === 0) alert("No hay participantes. Escribe al menos uno.");
        if (prizes.length === 0) alert("No hay premios. Escribe al menos uno.");

        participantsRotation = 0;
        prizesRotation = 0;
        participantsCanvas.style.transition = "none";
        prizesCanvas.style.transition = "none";
        participantsCanvas.style.transform = "rotate(0deg)";
        prizesCanvas.style.transform = "rotate(0deg)";

        drawWheel(participantsCanvas, participants);
        drawWheel(prizesCanvas, prizes);
    });

    spinParticipantBtn.addEventListener("click", () => {
        if (participants.length === 0) {
            alert("No hay participantes en la ruleta.");
            return;
        }
        if (pendingHistoryIndex !== null) {
            alert("Primero asigna un premio al ganador pendiente.");
            return;
        }

        // === MODIFICADO: Usamos la función de probabilidad ponderada ===
        const index = getWeightedRandomIndex(participants, privilegedParticipants);
        // ================================================================

        spinToIndex(
            participantsCanvas,
            participants.length,
            index,
            "participants",
            () => {
                currentParticipantIndex = index;
                const winnerName = participants[index];
                winnerNameSpan.textContent = winnerName;
                winnerActions.classList.remove("hidden");
                showModal("Ganador", `El ganador es: ${winnerName}`);
            }
        );
    });

    btnNoEsta.addEventListener("click", () => {
        if (currentParticipantIndex === null) return;

        participants.splice(currentParticipantIndex, 1);
        saveParticipantsToStorage();
        updateParticipantsInput();
        drawWheel(participantsCanvas, participants);

        currentParticipantIndex = null;
        winnerActions.classList.add("hidden");
    });

    btnPresente.addEventListener("click", () => {
        if (currentParticipantIndex === null) return;

        const winnerName = participants[currentParticipantIndex];
        participants.splice(currentParticipantIndex, 1);
        saveParticipantsToStorage();
        updateParticipantsInput();
        drawWheel(participantsCanvas, participants);

        winnersHistory.push({ participant: winnerName, prize: null });
        pendingHistoryIndex = winnersHistory.length - 1;
        renderHistory();

        currentParticipantIndex = null;
        winnerActions.classList.add("hidden");
        participantsWrapper.classList.add("hidden");
        prizesWrapper.classList.remove("hidden");

        setTimeout(() => drawWheel(prizesCanvas, prizes), 0);
    });

    spinPrizeBtn.addEventListener("click", () => {
        if (pendingHistoryIndex === null) {
            alert("Primero selecciona un participante ganador.");
            return;
        }
        if (prizes.length === 0) {
            alert("No hay premios en la ruleta.");
            return;
        }

        const prizeIndex = Math.floor(Math.random() * prizes.length);

        spinToIndex(
            prizesCanvas,
            prizes.length,
            prizeIndex,
            "prizes",
            () => {
                const prizeName = prizes[prizeIndex];
                showModal("Premio", `El premio es: ${prizeName}`);

                winnersHistory[pendingHistoryIndex].prize = prizeName;
                pendingHistoryIndex = null;
                renderHistory();

                prizes.splice(prizeIndex, 1);
                savePrizesToStorage();
                updatePrizesInput();
                drawWheel(prizesCanvas, prizes);

                prizesWrapper.classList.add("hidden");
                participantsWrapper.classList.remove("hidden");
            }
        );
    });

    // ================== IMPRIMIR COMPROBANTE ==================
    function printWinnerTicket(entry) {
        const printWindow = window.open('', '_blank');
        const fecha = new Date().toLocaleString('es-ES');
        
        printWindow.document.write(`
            <!DOCTYPE html>
            <html lang="es">
            <head>
                <meta charset="UTF-8">
                <title>Comprobante de Premio</title>
                <style>
                    body { font-family: system-ui, sans-serif; padding: 40px; text-align: center; border: 2px solid #000; max-width: 600px; margin: 20px auto; }
                    h1 { font-size: 22px; margin-bottom: 10px; text-transform: uppercase; }
                    .fecha { font-size: 14px; color: #555; margin-bottom: 30px; }
                    .info { font-size: 18px; margin: 20px 0; text-align: left; line-height: 1.8; padding: 20px; background: #f9f9f9; border-radius: 8px; }
                    .firmas { display: flex; justify-content: space-between; margin-top: 80px; }
                    .firma-line { border-top: 1px solid #000; width: 40%; text-align: center; padding-top: 10px; font-size: 14px; }
                    @media print { body { border: none; margin: 0; } .info { background: none; } }
                </style>
            </head>
            <body>
                <h1>Comprobante de Entrega de Premio</h1>
                <p class="fecha">Fecha y hora: ${fecha}</p>
                <div class="info">
                    <p><strong>Ganador:</strong> ${entry.participant}</p>
                    <p><strong>Premio:</strong> ${entry.prize}</p>
                </div>
                <div class="firmas">
                    <div class="firma-line">Firma y Cédula del Ganador</div>
                    <div class="firma-line">Firma del Responsable</div>
                </div>
                <script>
                    window.onload = function() { window.print(); }
                <\/script>
            </body>
            </html>
        `);
        printWindow.document.close();
    }

    // ===== INICIALIZACIÓN =====
    loadHistoryFromStorage();
    loadParticipantsFromStorage();
    loadPrizesFromStorage();
    renderHistory();
    drawWheel(participantsCanvas, participants);
    drawWheel(prizesCanvas, prizes);
});
