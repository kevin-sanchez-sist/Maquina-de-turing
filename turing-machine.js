/**
 * Máquina de Turing Avanzada
 * Simulador con múltiples operaciones y alfabeto ASCII completo
 * 
 * @author Equipo GLF - UTP
 * @version 2.0
 */

class TuringMachine {
    constructor() {
        // Símbolo especial para celda vacía
        this.BLANK = '□';
        this.MARKER = '✓';
        this.MARKER_X = '✗';
        this.SEPARATOR = '#';
        
        // Estado de la máquina
        this.tape = [];
        this.position = 0;
        this.currentState = 'q0';
        this.stepCount = 0;
        this.isRunning = false;
        this.isPaused = false;
        this.speed = 400;
        
        // Operación actual
        this.currentOperation = 'reverse';
        this.caesarShift = 3;
        
        // Resultado
        this.result = null;
        this.outputString = '';
        
        // Historial para visualización
        this.history = [];
        this.modifiedCells = new Set();
        
        // Definición de operaciones
        this.operations = {
            'reverse': new ReverseOperation(this),
            'palindrome': new PalindromeOperation(this),
            'unary-sum': new UnarySumOperation(this),
            'caesar': new CaesarOperation(this),
            'parentheses': new ParenthesesOperation(this),
            'uppercase': new UppercaseOperation(this),
            'lowercase': new LowercaseOperation(this),
            'duplicate': new DuplicateOperation(this)
        };
        
        this.initialize();
    }

    initialize() {
        // Obtener elementos del DOM
        this.elements = {
            tape: document.getElementById('tape'),
            tapeContainer: document.getElementById('tapeContainer'),
            head: document.getElementById('tapeHead'),
            headState: document.getElementById('headState'),
            state: document.getElementById('currentState'),
            symbol: document.getElementById('currentSymbol'),
            position: document.getElementById('currentPosition'),
            stepCount: document.getElementById('stepCount'),
            direction: document.getElementById('direction'),
            writing: document.getElementById('writing'),
            result: document.getElementById('result'),
            resultIcon: document.getElementById('resultIcon'),
            resultOutput: document.getElementById('resultOutput'),
            outputValue: document.getElementById('outputValue'),
            resultPanel: document.getElementById('resultPanel'),
            console: document.getElementById('console'),
            input: document.getElementById('inputString'),
            speedSlider: document.getElementById('speedSlider'),
            speedValue: document.getElementById('speedValue'),
            caesarShiftInput: document.getElementById('caesarShift'),
            caesarShiftGroup: document.getElementById('caesarShiftGroup'),
            transitionDisplay: document.getElementById('transitionDisplay'),
            diagramContainer: document.getElementById('diagramContainer')
        };

        this.bindEvents();
        this.initializeTape();
        this.addLog('Sistema inicializado correctamente', 'info');
        this.addLog('Selecciona una operación para comenzar', 'info');
    }

    bindEvents() {
        // Botones principales
        document.getElementById('loadBtn').addEventListener('click', () => this.loadTape());
        document.getElementById('stepBtn').addEventListener('click', () => this.step());
        document.getElementById('runBtn').addEventListener('click', () => this.run());
        document.getElementById('pauseBtn').addEventListener('click', () => this.pause());
        document.getElementById('resetBtn').addEventListener('click', () => this.reset());

        // Selección de operación
        document.querySelectorAll('.operation-card').forEach(card => {
            card.addEventListener('click', () => this.selectOperation(card));
        });

        // Control de velocidad
        this.elements.speedSlider.addEventListener('input', (e) => {
            this.speed = 1050 - parseInt(e.target.value);
            this.elements.speedValue.textContent = `${this.speed}ms`;
        });

        // Scroll de la cinta
        document.getElementById('scrollLeft').addEventListener('click', () => {
            this.elements.tapeContainer.scrollLeft -= 100;
        });
        document.getElementById('scrollRight').addEventListener('click', () => {
            this.elements.tapeContainer.scrollLeft += 100;
        });

        // Enter en input
        this.elements.input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.loadTape();
        });

        // Actualizar shift de César
        if (this.elements.caesarShiftInput) {
            this.elements.caesarShiftInput.addEventListener('change', (e) => {
                this.caesarShift = parseInt(e.target.value) || 3;
            });
        }
    }

    selectOperation(card) {
        // Remover selección anterior
        document.querySelectorAll('.operation-card').forEach(c => c.classList.remove('active'));
        
        // Seleccionar nueva operación
        card.classList.add('active');
        this.currentOperation = card.dataset.operation;
        
        // Mostrar/ocultar controles específicos
        if (this.elements.caesarShiftGroup) {
            this.elements.caesarShiftGroup.style.display = 
                this.currentOperation === 'caesar' ? 'flex' : 'none';
        }
        
        this.addLog(`Operación seleccionada: ${this.getOperationName()}`, 'info');
        this.reset();
    }

    getOperationName() {
        const names = {
            'reverse': 'Invertir Cadena',
            'palindrome': 'Verificar Palíndromo',
            'unary-sum': 'Suma Unaria',
            'caesar': 'Cifrado César',
            'parentheses': 'Balance de Paréntesis',
            'uppercase': 'Convertir a Mayúsculas',
            'lowercase': 'Convertir a Minúsculas',
            'duplicate': 'Duplicar Cadena'
        };
        return names[this.currentOperation] || this.currentOperation;
    }

    initializeTape(content = '') {
        // Crear cinta con celdas vacías
        const minCells = 15;
        this.tape = [];
        
        // Añadir espacios vacíos al inicio
        for (let i = 0; i < 3; i++) {
            this.tape.push(this.BLANK);
        }
        
        // Añadir contenido si existe
        if (content) {
            for (const char of content) {
                this.tape.push(char);
            }
        }
        
        // Añadir espacios vacíos al final
        while (this.tape.length < minCells) {
            this.tape.push(this.BLANK);
        }
        
        // Añadir más espacios para operaciones que expanden
        for (let i = 0; i < 10; i++) {
            this.tape.push(this.BLANK);
        }
        
        this.position = content ? 3 : 0;
        this.renderTape();
    }

    loadTape() {
        const input = this.elements.input.value;
        
        if (!input && this.currentOperation !== 'parentheses') {
            this.addLog('Error: Ingrese una cadena primero', 'error');
            VisualEffects.showToast('Ingrese una cadena', 'error');
            return;
        }

        // Validar entrada según operación
        if (!this.validateInput(input)) {
            return;
        }

        // Reiniciar estado
        this.currentState = 'q0';
        this.stepCount = 0;
        this.result = null;
        this.outputString = '';
        this.modifiedCells.clear();
        this.history = [];

        // Preparar la cinta según la operación
        const operation = this.operations[this.currentOperation];
        if (operation && operation.prepareTape) {
            operation.prepareTape(input);
        } else {
            this.initializeTape(input);
        }

        this.updateDisplay();
        this.addLog(`Cadena cargada: "${input}"`, 'success');
        this.addLog(`Operación: ${this.getOperationName()}`, 'info');
        this.addLog(`Longitud: ${input.length} caracteres`, 'info');
        
        // Reiniciar panel de resultado
        this.resetResultPanel();
        
        VisualEffects.showToast('Cadena cargada correctamente', 'success');
    }

    validateInput(input) {
        const operation = this.operations[this.currentOperation];
        
        if (operation && operation.validate) {
            const validation = operation.validate(input);
            if (!validation.valid) {
                this.addLog(`Error: ${validation.message}`, 'error');
                VisualEffects.showToast(validation.message, 'error');
                return false;
            }
        }
        
        return true;
    }

    renderTape() {
        this.elements.tape.innerHTML = '';
        
        this.tape.forEach((symbol, index) => {
            const cell = document.createElement('div');
            cell.className = 'cell';
            
            if (index === this.position) {
                cell.classList.add('active');
            }
            if (symbol === this.BLANK) {
                cell.classList.add('blank');
            }
            if (this.modifiedCells.has(index)) {
                cell.classList.add('modified');
            }
            
            cell.textContent = symbol;
            
            // Añadir índice de celda
            const indexLabel = document.createElement('span');
            indexLabel.className = 'cell-index';
            indexLabel.textContent = index;
            cell.appendChild(indexLabel);
            
            this.elements.tape.appendChild(cell);
        });

        this.updateHeadPosition();
        this.scrollToHead();
    }

    updateHeadPosition() {
        const cells = this.elements.tape.querySelectorAll('.cell');
        
        if (cells[this.position]) {
            const cell = cells[this.position];
            const tapeRect = this.elements.tape.getBoundingClientRect();
            const cellRect = cell.getBoundingClientRect();
            
            const left = cellRect.left - tapeRect.left + (cellRect.width / 2);
            this.elements.head.style.left = `${left}px`;
            this.elements.head.style.transform = 'translateX(-50%)';
        }
        
        // Actualizar estado en el cabezal
        this.elements.headState.textContent = this.currentState;
    }

    scrollToHead() {
        const cells = this.elements.tape.querySelectorAll('.cell');
        if (cells[this.position]) {
            const container = this.elements.tapeContainer;
            const cell = cells[this.position];
            const containerWidth = container.clientWidth;
            const cellLeft = cell.offsetLeft;
            const cellWidth = cell.offsetWidth;
            
            const scrollPosition = cellLeft - (containerWidth / 2) + (cellWidth / 2);
            container.scrollTo({
                left: scrollPosition,
                behavior: 'smooth'
            });
        }
    }

    step() {
        if (this.tape.length === 0 || this.tape.every(c => c === this.BLANK)) {
            this.addLog('Error: Primero cargue una cadena', 'error');
            return false;
        }

        if (this.result !== null) {
            this.addLog('La máquina ya terminó su ejecución', 'warning');
            return false;
        }

        // Obtener operación actual
        const operation = this.operations[this.currentOperation];
        
        if (!operation) {
            this.addLog('Error: Operación no válida', 'error');
            return false;
        }

        // Guardar estado anterior para el historial
        this.history.push({
            tape: [...this.tape],
            position: this.position,
            state: this.currentState
        });

        // Ejecutar un paso de la operación
        const result = operation.step();
        
        this.stepCount++;
        
        // Actualizar visualización
        this.renderTape();
        this.updateDisplay();
        
        // Verificar si terminó
        if (result.finished) {
            this.finishExecution(result);
            return false;
        }

        return true;
    }

    run() {
        if (this.isRunning) return;
        
        this.isRunning = true;
        this.isPaused = false;
        
        // Mostrar botón de pausa
        document.getElementById('runBtn').style.display = 'none';
        document.getElementById('pauseBtn').style.display = 'flex';
        
        this.addLog('Ejecución automática iniciada', 'info');

        const execute = () => {
            if (!this.isRunning || this.isPaused) return;
            
            const canContinue = this.step();
            
            if (canContinue && this.isRunning) {
                setTimeout(execute, this.speed);
            } else {
                this.isRunning = false;
                document.getElementById('runBtn').style.display = 'flex';
                document.getElementById('pauseBtn').style.display = 'none';
            }
        };
        
        execute();
    }

    pause() {
        this.isPaused = true;
        this.isRunning = false;
        
        document.getElementById('runBtn').style.display = 'flex';
        document.getElementById('pauseBtn').style.display = 'none';
        
        this.addLog('Ejecución pausada', 'warning');
    }

    reset() {
        this.isRunning = false;
        this.isPaused = false;
        this.tape = [];
        this.position = 0;
        this.currentState = 'q0';
        this.stepCount = 0;
        this.result = null;
        this.outputString = '';
        this.modifiedCells.clear();
        this.history = [];
        
        // Reiniciar operación
        const operation = this.operations[this.currentOperation];
        if (operation && operation.reset) {
            operation.reset();
        }
        
        this.elements.input.value = '';
        this.initializeTape();
        this.updateDisplay();
        this.resetResultPanel();
        
        // Mostrar botón de ejecutar
        document.getElementById('runBtn').style.display = 'flex';
        document.getElementById('pauseBtn').style.display = 'none';
        
        this.addLog('Sistema reiniciado', 'info');
    }

    resetResultPanel() {
        this.elements.resultIcon.textContent = '⏳';
        this.elements.result.textContent = 'Esperando ejecución...';
        this.elements.result.className = 'result-value';
        this.elements.resultOutput.style.display = 'none';
        this.elements.resultPanel.style.borderColor = '';
        this.elements.resultPanel.style.boxShadow = '';
    }

    finishExecution(result) {
        this.result = result.accepted;
        this.outputString = result.output || '';
        this.isRunning = false;
        
        // Mostrar botón de ejecutar
        document.getElementById('runBtn').style.display = 'flex';
        document.getElementById('pauseBtn').style.display = 'none';
        
        // Actualizar panel de resultado
        if (result.accepted) {
            this.elements.result.textContent = result.message || '✅ Operación completada';
            this.addLog(`✅ ${result.message || 'Operación completada exitosamente'}`, 'success');
        } else {
            this.elements.result.textContent = result.message || '❌ Operación fallida';
            this.addLog(`❌ ${result.message || 'La operación falló'}`, 'error');
        }
        
        // Mostrar salida si existe
        if (this.outputString) {
            this.elements.resultOutput.style.display = 'block';
            this.elements.outputValue.textContent = this.outputString;
            this.addLog(`Salida: "${this.outputString}"`, 'success');
        }
        
        // Animar resultado
        VisualEffects.animateResult(result.accepted);
        
        this.addLog(`Total de pasos: ${this.stepCount}`, 'info');
    }

    updateDisplay() {
        this.elements.state.textContent = this.currentState;
        this.elements.symbol.textContent = this.tape[this.position] || this.BLANK;
        this.elements.position.textContent = this.position;
        this.elements.stepCount.textContent = this.stepCount;
        
        // Actualizar transición actual
        this.updateTransitionDisplay();
    }

    updateTransitionDisplay() {
        const display = this.elements.transitionDisplay;
        if (!display) return;
        
        const operation = this.operations[this.currentOperation];
        if (operation && operation.getCurrentTransition) {
            const trans = operation.getCurrentTransition();
            display.innerHTML = `
                <span class="trans-from">${trans.from}</span>
                <span class="trans-arrow">→</span>
                <span class="trans-read">${trans.read}</span>
                <span class="trans-arrow">/</span>
                <span class="trans-write">${trans.write}</span>
                <span class="trans-arrow">,</span>
                <span class="trans-dir">${trans.direction}</span>
                <span class="trans-arrow">→</span>
                <span class="trans-to">${trans.to}</span>
            `;
        }
    }

    // Métodos auxiliares para operaciones
    read() {
        return this.tape[this.position] || this.BLANK;
    }

    write(symbol) {
        if (this.position >= 0 && this.position < this.tape.length) {
            this.tape[this.position] = symbol;
            this.modifiedCells.add(this.position);
            this.elements.writing.textContent = symbol;
        }
    }

    moveRight() {
        this.position++;
        // Expandir cinta si es necesario
        while (this.position >= this.tape.length) {
            this.tape.push(this.BLANK);
        }
        this.elements.direction.textContent = '→ Derecha';
    }

    moveLeft() {
        if (this.position > 0) {
            this.position--;
        }
        this.elements.direction.textContent = '← Izquierda';
    }

    stay() {
        this.elements.direction.textContent = '• Quieto';
    }

    setState(state) {
        this.currentState = state;
    }

    expandTapeRight(count = 5) {
        for (let i = 0; i < count; i++) {
            this.tape.push(this.BLANK);
        }
    }

    expandTapeLeft(count = 5) {
        for (let i = 0; i < count; i++) {
            this.tape.unshift(this.BLANK);
            this.position++;
        }
    }

    addLog(message, type = 'info') {
        const log = document.createElement('div');
        log.className = `console-line ${type}`;
        
        const timestamp = new Date().toLocaleTimeString();
        log.innerHTML = `<span class="timestamp">[${timestamp}]</span> > ${message}`;
        
        this.elements.console.appendChild(log);
        this.elements.console.scrollTop = this.elements.console.scrollHeight;
    }

    // Obtener string resultante de la cinta (sin blancos)
    getTapeContent() {
        return this.tape.filter(c => c !== this.BLANK).join('');
    }
}


/* ===========================================
   OPERACIONES DE LA MÁQUINA DE TURING
   =========================================== */

/**
 * Clase base para operaciones
 */
class TuringOperation {
    constructor(machine) {
        this.machine = machine;
        this.lastTransition = { from: 'q0', read: '□', write: '□', direction: 'R', to: 'q0' };
    }

    validate(input) {
        return { valid: true };
    }

    prepareTape(input) {
        this.machine.initializeTape(input);
    }

    reset() {
        // Override en subclases si es necesario
    }

    step() {
        return { finished: true, accepted: false, message: 'Operación no implementada' };
    }

    getCurrentTransition() {
        return this.lastTransition;
    }

    setTransition(from, read, write, direction, to) {
        this.lastTransition = { from, read, write, direction, to };
    }
}

/**
 * OPERACIÓN: Invertir Cadena
 * Algoritmo simplificado: Lee cada carácter desde el final y lo copia a un área de salida
 */
class ReverseOperation extends TuringOperation {
    constructor(machine) {
        super(machine);
        this.phase = 'go_to_end';
        this.inputString = '';
        this.reversedChars = [];
        this.inputLength = 0;
    }

    reset() {
        this.phase = 'go_to_end';
        this.inputString = '';
        this.reversedChars = [];
        this.inputLength = 0;
    }

    prepareTape(input) {
        this.inputString = input;
        this.inputLength = input.length;
        this.reversedChars = [];
        this.machine.tape = [];
        
        // Marcador de inicio
        this.machine.tape.push(this.machine.SEPARATOR);
        
        // Cadena de entrada
        for (const char of input) {
            this.machine.tape.push(char);
        }
        
        // Separador entre entrada y salida
        this.machine.tape.push(this.machine.SEPARATOR);
        
        // Espacio para salida invertida
        for (let i = 0; i < input.length; i++) {
            this.machine.tape.push(this.machine.BLANK);
        }
        
        // Marcador final
        this.machine.tape.push(this.machine.SEPARATOR);
        
        // Espacios extra
        for (let i = 0; i < 3; i++) {
            this.machine.tape.push(this.machine.BLANK);
        }
        
        this.machine.position = 1; // Empezar después del marcador inicial
        this.phase = 'go_to_end';
        
        this.machine.renderTape();
    }

    step() {
        const m = this.machine;
        const current = m.read();

        switch (this.phase) {
            case 'go_to_end':
                // Ir al final de la cadena de entrada (hasta el separador)
                if (current !== m.SEPARATOR && current !== m.MARKER) {
                    this.setTransition(m.currentState, current, current, 'R', 'q0');
                    m.moveRight();
                } else if (current === m.SEPARATOR && m.position > 1) {
                    // Llegamos al separador, retroceder para buscar último carácter
                    this.setTransition(m.currentState, current, current, 'L', 'q1');
                    m.moveLeft();
                    m.setState('q1');
                    this.phase = 'find_last';
                } else {
                    m.moveRight();
                }
                break;

            case 'find_last':
                // Encontrar último carácter no marcado (yendo hacia la izquierda)
                if (current === m.MARKER) {
                    // Si hay marcador, seguir buscando a la izquierda
                    if (m.position > 1) {
                        this.setTransition(m.currentState, current, current, 'L', 'q1');
                        m.moveLeft();
                    } else {
                        // Llegamos al inicio, todos están marcados
                        this.phase = 'finish';
                        m.setState('q_finish');
                    }
                } else if (current === m.SEPARATOR) {
                    // Llegamos al marcador de inicio, todos procesados
                    this.phase = 'finish';
                    m.setState('q_finish');
                } else if (current !== m.BLANK) {
                    // Encontramos un carácter sin marcar, guardarlo
                    this.currentChar = current;
                    this.reversedChars.push(current);
                    this.setTransition(m.currentState, current, m.MARKER, 'R', 'q2');
                    m.write(m.MARKER);
                    m.setState('q2');
                    this.phase = 'go_to_output';
                    m.moveRight();
                } else {
                    // Celda vacía inesperada, seguir buscando
                    if (m.position > 1) {
                        m.moveLeft();
                    } else {
                        this.phase = 'finish';
                        m.setState('q_finish');
                    }
                }
                break;

            case 'go_to_output':
                // Ir hacia la derecha hasta pasar el separador y llegar al área de salida
                if (current === m.SEPARATOR) {
                    // Pasamos el separador, ahora buscar posición vacía
                    m.moveRight();
                    m.setState('q3');
                    this.phase = 'find_output_pos';
                } else {
                    this.setTransition(m.currentState, current, current, 'R', 'q2');
                    m.moveRight();
                }
                break;

            case 'find_output_pos':
                // Encontrar primera posición vacía en el área de salida
                if (current === m.BLANK) {
                    // Escribir el carácter aquí
                    this.setTransition(m.currentState, m.BLANK, this.currentChar, 'L', 'q4');
                    m.write(this.currentChar);
                    m.setState('q4');
                    this.phase = 'return_to_input';
                    m.moveLeft();
                } else if (current === m.SEPARATOR) {
                    // Llegamos al final sin encontrar espacio (no debería pasar)
                    this.phase = 'finish';
                    m.setState('q_finish');
                } else {
                    // Ya hay algo escrito, buscar siguiente posición
                    this.setTransition(m.currentState, current, current, 'R', 'q3');
                    m.moveRight();
                }
                break;

            case 'return_to_input':
                // Volver al área de entrada para buscar el siguiente carácter
                if (current === m.SEPARATOR) {
                    // Pasamos el separador, ahora ir al final de la entrada
                    m.moveLeft();
                    m.setState('q1');
                    this.phase = 'find_last';
                } else {
                    this.setTransition(m.currentState, current, current, 'L', 'q4');
                    m.moveLeft();
                }
                break;

            case 'finish':
                // Terminamos, mostrar resultado
                m.setState('accept');
                const output = this.reversedChars.join('');
                return {
                    finished: true,
                    accepted: true,
                    message: 'Cadena invertida correctamente',
                    output: output
                };
        }

        return { finished: false };
    }
}

/**
 * OPERACIÓN: Verificar Palíndromo
 * Algoritmo: Compara primer y último carácter, los marca, repite
 */
class PalindromeOperation extends TuringOperation {
    constructor(machine) {
        super(machine);
        this.phase = 'read_first';
        this.firstChar = null;
    }

    reset() {
        this.phase = 'read_first';
        this.firstChar = null;
    }

    step() {
        const m = this.machine;
        const current = m.read();

        switch (this.phase) {
            case 'read_first':
                if (current === m.BLANK || current === m.MARKER) {
                    // Cadena vacía o todo marcado = palíndromo
                    if (current === m.BLANK) {
                        m.moveRight();
                        return { finished: false };
                    }
                    m.setState('accept');
                    return {
                        finished: true,
                        accepted: true,
                        message: '✅ ¡Es un palíndromo!',
                        output: 'Palíndromo válido'
                    };
                }
                
                // Guardar primer carácter y marcarlo
                this.firstChar = current;
                this.setTransition(m.currentState, current, m.MARKER, 'R', 'q1');
                m.write(m.MARKER);
                m.setState('q1');
                this.phase = 'go_to_end';
                m.moveRight();
                break;

            case 'go_to_end':
                // Ir al final de la cadena
                if (current !== m.BLANK && current !== m.MARKER) {
                    this.setTransition(m.currentState, current, current, 'R', 'q1');
                    m.moveRight();
                } else {
                    // Retroceder para leer último carácter
                    this.setTransition(m.currentState, current, current, 'L', 'q2');
                    m.moveLeft();
                    m.setState('q2');
                    this.phase = 'read_last';
                }
                break;

            case 'read_last':
                if (current === m.MARKER) {
                    // Solo había un carácter, es palíndromo
                    m.setState('accept');
                    return {
                        finished: true,
                        accepted: true,
                        message: '✅ ¡Es un palíndromo!',
                        output: 'Palíndromo válido'
                    };
                }
                
                if (current !== m.BLANK) {
                    // Comparar con el primer carácter
                    if (current.toLowerCase() === this.firstChar.toLowerCase()) {
                        // Coinciden, marcar y continuar
                        this.setTransition(m.currentState, current, m.MARKER, 'L', 'q3');
                        m.write(m.MARKER);
                        m.setState('q3');
                        this.phase = 'go_to_start';
                        m.moveLeft();
                    } else {
                        // No coinciden, no es palíndromo
                        m.setState('reject');
                        return {
                            finished: true,
                            accepted: false,
                            message: `❌ No es palíndromo ('${this.firstChar}' ≠ '${current}')`,
                            output: 'No es palíndromo'
                        };
                    }
                }
                break;

            case 'go_to_start':
                // Volver al inicio para siguiente comparación
                if (current !== m.MARKER && current !== m.BLANK) {
                    this.setTransition(m.currentState, current, current, 'L', 'q3');
                    m.moveLeft();
                } else if (current === m.MARKER || current === m.BLANK) {
                    this.setTransition(m.currentState, current, current, 'R', 'q0');
                    m.moveRight();
                    m.setState('q0');
                    this.phase = 'read_first';
                }
                break;
        }

        return { finished: false };
    }
}

/**
 * OPERACIÓN: Suma Unaria
 * Formato: 111+11 (3+2) → 11111 (5)
 */
class UnarySumOperation extends TuringOperation {
    constructor(machine) {
        super(machine);
        this.phase = 'find_plus';
    }

    validate(input) {
        if (!/^1*\+1*$/.test(input)) {
            return {
                valid: false,
                message: 'Formato inválido. Use: 111+11 (números en unario con +)'
            };
        }
        return { valid: true };
    }

    reset() {
        this.phase = 'find_plus';
    }

    step() {
        const m = this.machine;
        const current = m.read();

        switch (this.phase) {
            case 'find_plus':
                // Buscar el símbolo +
                if (current === '1') {
                    this.setTransition(m.currentState, '1', '1', 'R', 'q0');
                    m.moveRight();
                } else if (current === '+') {
                    // Reemplazar + por 1
                    this.setTransition(m.currentState, '+', '1', 'R', 'q1');
                    m.write('1');
                    m.setState('q1');
                    this.phase = 'go_to_end';
                    m.moveRight();
                } else if (current === m.BLANK) {
                    // No hay +, error
                    return {
                        finished: true,
                        accepted: false,
                        message: 'Error: No se encontró el símbolo +'
                    };
                }
                break;

            case 'go_to_end':
                // Ir al final
                if (current === '1') {
                    this.setTransition(m.currentState, '1', '1', 'R', 'q1');
                    m.moveRight();
                } else {
                    // Retroceder para borrar el último 1
                    this.setTransition(m.currentState, current, current, 'L', 'q2');
                    m.moveLeft();
                    m.setState('q2');
                    this.phase = 'remove_last';
                }
                break;

            case 'remove_last':
                // Borrar el último 1 (ajuste por el + convertido)
                if (current === '1') {
                    this.setTransition(m.currentState, '1', m.BLANK, 'L', 'q3');
                    m.write(m.BLANK);
                    m.setState('accept');
                    
                    // Contar resultado
                    const result = m.tape.filter(c => c === '1').length;
                    return {
                        finished: true,
                        accepted: true,
                        message: `Suma completada: ${result} en unario`,
                        output: '1'.repeat(result)
                    };
                }
                break;
        }

        return { finished: false };
    }
}

/**
 * OPERACIÓN: Cifrado César
 * Desplaza cada letra N posiciones en el alfabeto
 */
class CaesarOperation extends TuringOperation {
    constructor(machine) {
        super(machine);
        this.phase = 'process';
    }

    reset() {
        this.phase = 'process';
    }

    step() {
        const m = this.machine;
        const current = m.read();
        // Leer el shift actualizado desde el input
        const shiftInput = document.getElementById('caesarShift');
        const shift = shiftInput ? parseInt(shiftInput.value) || 3 : m.caesarShift;

        if (this.phase === 'process') {
            if (current === m.BLANK || current === m.SEPARATOR) {
                // Llegamos al final
                m.setState('accept');
                const output = m.getTapeContent();
                return {
                    finished: true,
                    accepted: true,
                    message: `Cifrado César (+${shift}) completado`,
                    output: output
                };
            }

            // Procesar carácter
            let newChar = current;
            
            if (/[a-z]/.test(current)) {
                const code = current.charCodeAt(0);
                newChar = String.fromCharCode(((code - 97 + shift) % 26) + 97);
            } else if (/[A-Z]/.test(current)) {
                const code = current.charCodeAt(0);
                newChar = String.fromCharCode(((code - 65 + shift) % 26) + 65);
            }
            
            this.setTransition(m.currentState, current, newChar, 'R', 'q0');
            m.write(newChar);
            m.moveRight();
        }

        return { finished: false };
    }
}

/**
 * OPERACIÓN: Balance de Paréntesis
 * Verifica que los paréntesis estén balanceados
 */
class ParenthesesOperation extends TuringOperation {
    constructor(machine) {
        super(machine);
        this.phase = 'scan';
        this.depth = 0;
    }

    validate(input) {
        if (!/^[\(\)\[\]\{\}]*$/.test(input)) {
            return {
                valid: false,
                message: 'Solo se permiten paréntesis: () [] {}'
            };
        }
        if (input.length === 0) {
            return {
                valid: false,
                message: 'Ingrese una cadena de paréntesis'
            };
        }
        return { valid: true };
    }

    reset() {
        this.phase = 'scan';
        this.depth = 0;
    }

    prepareTape(input) {
        this.machine.tape = [];
        
        // Área de conteo (profundidad)
        this.machine.tape.push(this.machine.SEPARATOR);
        
        // Entrada
        for (const char of input) {
            this.machine.tape.push(char);
        }
        
        this.machine.tape.push(this.machine.SEPARATOR);
        
        // Espacios extra
        for (let i = 0; i < 5; i++) {
            this.machine.tape.push(this.machine.BLANK);
        }
        
        this.machine.position = 1;
        this.depth = 0;
        this.machine.renderTape();
    }

    step() {
        const m = this.machine;
        const current = m.read();
        
        const openBrackets = '([{';
        const closeBrackets = ')]}';
        const pairs = { ')': '(', ']': '[', '}': '{' };

        if (current === m.SEPARATOR || current === m.BLANK) {
            // Fin de la cadena
            if (this.depth === 0) {
                m.setState('accept');
                return {
                    finished: true,
                    accepted: true,
                    message: '✅ ¡Paréntesis balanceados!',
                    output: 'Balanceado correctamente'
                };
            } else {
                m.setState('reject');
                return {
                    finished: true,
                    accepted: false,
                    message: `❌ Faltan ${this.depth} cierre(s)`,
                    output: 'No balanceado'
                };
            }
        }

        if (openBrackets.includes(current)) {
            // Paréntesis de apertura
            this.depth++;
            this.setTransition(m.currentState, current, m.MARKER, 'R', `q${this.depth}`);
            m.write(m.MARKER);
            m.setState(`q${this.depth}`);
            m.addLog(`Apertura '${current}' - Profundidad: ${this.depth}`, 'info');
        } else if (closeBrackets.includes(current)) {
            // Paréntesis de cierre
            if (this.depth === 0) {
                m.setState('reject');
                return {
                    finished: true,
                    accepted: false,
                    message: `❌ Cierre '${current}' sin apertura`,
                    output: 'No balanceado'
                };
            }
            this.depth--;
            this.setTransition(m.currentState, current, m.MARKER, 'R', `q${this.depth}`);
            m.write(m.MARKER);
            m.setState(`q${this.depth}`);
            m.addLog(`Cierre '${current}' - Profundidad: ${this.depth}`, 'info');
        }

        m.moveRight();
        return { finished: false };
    }
}

/**
 * OPERACIÓN: Convertir a Mayúsculas
 */
class UppercaseOperation extends TuringOperation {
    constructor(machine) {
        super(machine);
    }

    step() {
        const m = this.machine;
        const current = m.read();

        if (current === m.BLANK || current === m.SEPARATOR) {
            m.setState('accept');
            const output = m.getTapeContent();
            return {
                finished: true,
                accepted: true,
                message: 'Conversión a mayúsculas completada',
                output: output
            };
        }

        // Convertir a mayúscula si es letra minúscula
        let newChar = current;
        if (/[a-z]/.test(current)) {
            newChar = current.toUpperCase();
        }

        this.setTransition(m.currentState, current, newChar, 'R', 'q0');
        m.write(newChar);
        m.moveRight();

        return { finished: false };
    }
}

/**
 * OPERACIÓN: Convertir a Minúsculas
 */
class LowercaseOperation extends TuringOperation {
    constructor(machine) {
        super(machine);
    }

    step() {
        const m = this.machine;
        const current = m.read();

        if (current === m.BLANK || current === m.SEPARATOR) {
            m.setState('accept');
            const output = m.getTapeContent();
            return {
                finished: true,
                accepted: true,
                message: 'Conversión a minúsculas completada',
                output: output
            };
        }

        // Convertir a minúscula si es letra mayúscula
        let newChar = current;
        if (/[A-Z]/.test(current)) {
            newChar = current.toLowerCase();
        }

        this.setTransition(m.currentState, current, newChar, 'R', 'q0');
        m.write(newChar);
        m.moveRight();

        return { finished: false };
    }
}

/**
 * OPERACIÓN: Duplicar Cadena
 * Copia la cadena al final: "abc" → "abcabc"
 */
class DuplicateOperation extends TuringOperation {
    constructor(machine) {
        super(machine);
        this.phase = 'find_char';
        this.currentChar = null;
        this.inputLength = 0;
        this.originalChars = [];
        this.charIndex = 0;
    }

    reset() {
        this.phase = 'find_char';
        this.currentChar = null;
        this.inputLength = 0;
        this.originalChars = [];
        this.charIndex = 0;
    }

    prepareTape(input) {
        this.inputLength = input.length;
        this.originalChars = input.split('');
        this.charIndex = 0;
        this.machine.tape = [];
        
        // Espacio inicial
        this.machine.tape.push(this.machine.BLANK);
        
        // Cadena de entrada
        for (const char of input) {
            this.machine.tape.push(char);
        }
        
        // Separador
        this.machine.tape.push(this.machine.SEPARATOR);
        
        // Espacio para la copia
        for (let i = 0; i < input.length + 10; i++) {
            this.machine.tape.push(this.machine.BLANK);
        }
        
        this.machine.position = 1;
        this.machine.renderTape();
    }

    step() {
        const m = this.machine;
        const current = m.read();

        switch (this.phase) {
            case 'find_char':
                if (current === m.SEPARATOR) {
                    // Terminamos de copiar todo, ahora restaurar
                    this.phase = 'go_to_start';
                    m.setState('q_restore');
                    m.moveLeft();
                    this.charIndex = this.inputLength - 1;
                } else if (current === m.BLANK && m.position > 0) {
                    m.moveRight();
                } else if (current === m.MARKER) {
                    // Saltar marcadores
                    m.moveRight();
                } else if (current !== m.BLANK) {
                    // Guardar carácter y marcarlo
                    this.currentChar = current;
                    this.setTransition(m.currentState, current, m.MARKER, 'R', 'q1');
                    m.write(m.MARKER);
                    m.setState('q1');
                    this.phase = 'go_to_copy';
                    m.moveRight();
                } else {
                    m.moveRight();
                }
                break;

            case 'go_to_copy':
                // Ir hasta el área de copia (después del separador)
                if (current === m.SEPARATOR) {
                    m.moveRight();
                    m.setState('q2');
                    this.phase = 'find_empty';
                } else {
                    m.moveRight();
                }
                break;

            case 'find_empty':
                // Encontrar posición vacía para escribir
                if (current === m.BLANK) {
                    this.setTransition(m.currentState, m.BLANK, this.currentChar, 'L', 'q3');
                    m.write(this.currentChar);
                    m.setState('q3');
                    this.phase = 'return';
                    m.moveLeft();
                } else {
                    m.moveRight();
                }
                break;

            case 'return':
                // Volver al inicio para siguiente carácter
                if (current === m.SEPARATOR) {
                    // Seguir retrocediendo
                    m.moveLeft();
                } else if (current === m.MARKER && m.position > 0) {
                    // Buscar siguiente no marcado
                    m.moveRight();
                    m.setState('q0');
                    this.phase = 'find_char';
                } else if (current === m.BLANK && m.position <= 1) {
                    // Llegamos al inicio
                    m.moveRight();
                    m.setState('q0');
                    this.phase = 'find_char';
                } else {
                    m.moveLeft();
                }
                break;

            case 'go_to_start':
                // Ir al inicio para restaurar marcadores
                if (m.position > 1) {
                    m.moveLeft();
                } else {
                    m.moveRight();
                    this.phase = 'restore';
                    this.charIndex = 0;
                }
                break;

            case 'restore':
                // Restaurar caracteres marcados
                if (current === m.MARKER) {
                    const originalChar = this.originalChars[this.charIndex];
                    this.setTransition(m.currentState, m.MARKER, originalChar, 'R', 'q_restore');
                    m.write(originalChar);
                    this.charIndex++;
                    m.moveRight();
                } else if (current === m.SEPARATOR) {
                    m.setState('accept');
                    // Construir salida
                    const original = this.originalChars.join('');
                    const output = original + original;
                    return {
                        finished: true,
                        accepted: true,
                        message: 'Cadena duplicada correctamente',
                        output: output
                    };
                } else {
                    m.moveRight();
                }
                break;
        }

        return { finished: false };
    }
}


// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
    window.turingMachine = new TuringMachine();
    window.stateDiagram = new StateDiagram();
});

/**
 * Clase para dibujar el diagrama de estados
 */
class StateDiagram {
    constructor() {
        this.canvas = document.getElementById('stateDiagram');
        if (!this.canvas) return;
        
        this.ctx = this.canvas.getContext('2d');
        this.states = [];
        this.transitions = [];
        this.currentState = 'q0';
        this.currentOperation = 'reverse';
        
        this.resize();
        window.addEventListener('resize', () => this.resize());
        
        // Actualizar cada 100ms
        setInterval(() => this.update(), 100);
        
        this.draw();
    }
    
    resize() {
        const container = this.canvas.parentElement;
        this.canvas.width = container.clientWidth - 40;
        this.canvas.height = 280;
        this.draw();
    }
    
    update() {
        if (window.turingMachine) {
            const newState = window.turingMachine.currentState;
            const newOp = window.turingMachine.currentOperation;
            
            if (newState !== this.currentState || newOp !== this.currentOperation) {
                this.currentState = newState;
                this.currentOperation = newOp;
                this.draw();
            }
        }
    }
    
    getStatesForOperation(operation) {
        const stateConfigs = {
            'reverse': {
                states: ['q0', 'q1', 'q2', 'q3', 'q4', 'accept'],
                descriptions: {
                    'q0': 'Ir al final',
                    'q1': 'Buscar último',
                    'q2': 'Ir a salida',
                    'q3': 'Escribir',
                    'q4': 'Volver',
                    'accept': 'Fin ✓'
                }
            },
            'palindrome': {
                states: ['q0', 'q1', 'q2', 'q3', 'accept', 'reject'],
                descriptions: {
                    'q0': 'Leer primero',
                    'q1': 'Ir al final',
                    'q2': 'Comparar',
                    'q3': 'Volver',
                    'accept': 'Sí ✓',
                    'reject': 'No ✗'
                }
            },
            'unary-sum': {
                states: ['q0', 'q1', 'q2', 'accept'],
                descriptions: {
                    'q0': 'Buscar +',
                    'q1': 'Ir al final',
                    'q2': 'Ajustar',
                    'accept': 'Fin ✓'
                }
            },
            'caesar': {
                states: ['q0', 'accept'],
                descriptions: {
                    'q0': 'Cifrar',
                    'accept': 'Fin ✓'
                }
            },
            'parentheses': {
                states: ['q0', 'q1', 'q2', 'accept', 'reject'],
                descriptions: {
                    'q0': 'Leer',
                    'q1': 'Prof +1',
                    'q2': 'Prof -1',
                    'accept': 'Bal ✓',
                    'reject': 'No bal ✗'
                }
            },
            'uppercase': {
                states: ['q0', 'accept'],
                descriptions: {
                    'q0': 'Convertir',
                    'accept': 'Fin ✓'
                }
            },
            'lowercase': {
                states: ['q0', 'accept'],
                descriptions: {
                    'q0': 'Convertir',
                    'accept': 'Fin ✓'
                }
            },
            'duplicate': {
                states: ['q0', 'q1', 'q2', 'q3', 'q4', 'accept'],
                descriptions: {
                    'q0': 'Buscar char',
                    'q1': 'Ir a copia',
                    'q2': 'Escribir',
                    'q3': 'Volver',
                    'q4': 'Restaurar',
                    'accept': 'Fin ✓'
                }
            }
        };
        
        return stateConfigs[operation] || stateConfigs['reverse'];
    }
    
    draw() {
        if (!this.ctx) return;
        
        const ctx = this.ctx;
        const width = this.canvas.width;
        const height = this.canvas.height;
        
        // Limpiar canvas
        ctx.clearRect(0, 0, width, height);
        
        // Obtener estados para la operación actual
        const config = this.getStatesForOperation(this.currentOperation);
        const states = config.states;
        const descriptions = config.descriptions;
        
        // Calcular posiciones de los estados
        const statePositions = [];
        const radius = 30;
        const padding = 60;
        const availableWidth = width - padding * 2;
        const spacing = availableWidth / (states.length - 1 || 1);
        
        states.forEach((state, i) => {
            let x, y;
            if (states.length <= 4) {
                // Línea horizontal
                x = padding + i * spacing;
                y = height / 2;
            } else {
                // Dos filas
                const row = i < Math.ceil(states.length / 2) ? 0 : 1;
                const col = row === 0 ? i : i - Math.ceil(states.length / 2);
                const itemsInRow = row === 0 ? Math.ceil(states.length / 2) : Math.floor(states.length / 2);
                const rowSpacing = availableWidth / (itemsInRow - 1 || 1);
                
                x = padding + col * rowSpacing;
                y = row === 0 ? height / 3 : (height * 2) / 3;
            }
            
            statePositions.push({ state, x, y, desc: descriptions[state] });
        });
        
        // Dibujar transiciones (flechas)
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 2;
        
        for (let i = 0; i < statePositions.length - 1; i++) {
            const from = statePositions[i];
            const to = statePositions[i + 1];
            
            // Calcular puntos de inicio y fin (en el borde del círculo)
            const angle = Math.atan2(to.y - from.y, to.x - from.x);
            const startX = from.x + radius * Math.cos(angle);
            const startY = from.y + radius * Math.sin(angle);
            const endX = to.x - radius * Math.cos(angle);
            const endY = to.y - radius * Math.sin(angle);
            
            // Dibujar línea
            ctx.beginPath();
            ctx.moveTo(startX, startY);
            ctx.lineTo(endX, endY);
            ctx.stroke();
            
            // Dibujar flecha
            const arrowSize = 10;
            const arrowAngle = Math.PI / 6;
            ctx.beginPath();
            ctx.moveTo(endX, endY);
            ctx.lineTo(
                endX - arrowSize * Math.cos(angle - arrowAngle),
                endY - arrowSize * Math.sin(angle - arrowAngle)
            );
            ctx.moveTo(endX, endY);
            ctx.lineTo(
                endX - arrowSize * Math.cos(angle + arrowAngle),
                endY - arrowSize * Math.sin(angle + arrowAngle)
            );
            ctx.stroke();
        }
        
        // Dibujar estados (círculos)
        statePositions.forEach(({ state, x, y, desc }) => {
            const isActive = state === this.currentState || 
                            (this.currentState && this.currentState.startsWith('q') && state === this.currentState);
            const isAccept = state === 'accept';
            const isReject = state === 'reject';
            
            // Círculo exterior (para estados finales)
            if (isAccept || isReject) {
                ctx.beginPath();
                ctx.arc(x, y, radius + 5, 0, Math.PI * 2);
                ctx.strokeStyle = isAccept ? '#00ff88' : '#ff4444';
                ctx.lineWidth = 2;
                ctx.stroke();
            }
            
            // Círculo principal
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            
            if (isActive) {
                ctx.fillStyle = isAccept ? '#00ff88' : isReject ? '#ff4444' : '#0080ff';
                ctx.shadowColor = isAccept ? '#00ff88' : isReject ? '#ff4444' : '#0080ff';
                ctx.shadowBlur = 20;
            } else {
                ctx.fillStyle = '#1a1a2e';
                ctx.shadowBlur = 0;
            }
            ctx.fill();
            
            ctx.strokeStyle = isActive ? '#fff' : '#444';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.shadowBlur = 0;
            
            // Texto del estado
            ctx.fillStyle = isActive ? (isAccept || isReject ? '#000' : '#fff') : '#888';
            ctx.font = 'bold 14px JetBrains Mono, monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(state, x, y);
            
            // Descripción debajo
            ctx.fillStyle = '#666';
            ctx.font = '11px Inter, sans-serif';
            ctx.fillText(desc || '', x, y + radius + 15);
        });
        
        // Flecha de inicio
        const startState = statePositions[0];
        if (startState) {
            ctx.strokeStyle = '#00ff88';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(startState.x - radius - 30, startState.y);
            ctx.lineTo(startState.x - radius - 5, startState.y);
            ctx.stroke();
            
            // Punta de flecha
            ctx.beginPath();
            ctx.moveTo(startState.x - radius - 5, startState.y);
            ctx.lineTo(startState.x - radius - 12, startState.y - 5);
            ctx.moveTo(startState.x - radius - 5, startState.y);
            ctx.lineTo(startState.x - radius - 12, startState.y + 5);
            ctx.stroke();
            
            // Texto "inicio"
            ctx.fillStyle = '#00ff88';
            ctx.font = '10px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('inicio', startState.x - radius - 20, startState.y - 12);
        }
    }
}
