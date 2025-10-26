import { Component, OnInit, OnDestroy, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { io, Socket } from 'socket.io-client';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit, OnDestroy {
  protected readonly title = signal('Monitor PC');
  
  socket: Socket | null = null;
  serverUrl = signal('http://localhost:3000');
  
  // Estado de conexión
  connectionStatus = signal('Desconectado');
  statusClass = signal('disconnected');
  
  // Datos del PC
  hostname = signal('-');
  ip = signal('-');
  mac = signal('-');
  platform = signal('-');
  timestamp = signal('-');

  ngOnInit() {
    // Cargar URL guardada
    const savedUrl = localStorage.getItem('pcMonitorServer');
    if (savedUrl) {
      this.serverUrl.set(savedUrl);
    }
    
    // Auto-conectar después de un breve delay
    setTimeout(() => this.testLocal(), 1000);
  }

  ngOnDestroy() {
    this.disconnectServer();
  }

  testLocal() {
    this.serverUrl.set('https://horarios.loca.lt');
    this.connectServer();
  }

  testServeo() {
    const serveoUrl = prompt('Ingresa tu URL de Serveo (ej: https://abc123.serveo.net):', 'https://tu-servidor.serveo.net');
    if (serveoUrl) {
      this.serverUrl.set(serveoUrl);
      this.connectServer();
    }
  }

  connectServer() {
    const url = this.serverUrl().trim();
    
    if (!url) {
      alert('Ingresa una URL válida');
      return;
    }

    // Desconectar si ya existe conexión
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }

    console.log('Conectando a:', url);
    this.updateStatus('Conectando...', 'disconnected');
    
    try {
      this.socket = io(url, {
        timeout: 10000,
        reconnectionAttempts: 3,
        transports: ['websocket', 'polling']
      });

      this.setupSocketEvents();
      
    } catch (error) {
      console.error('Error:', error);
      this.updateStatus('Error de conexión', 'disconnected');
    }
  }

  disconnectServer() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.updateStatus('Desconectado', 'disconnected');
    this.clearDisplay();
  }

  setupSocketEvents() {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('✅ Conectado al servidor');
      this.updateStatus('Conectado ✅', 'connected');
    });

    this.socket.on('disconnect', () => {
      console.log('❌ Desconectado');
      this.updateStatus('Desconectado ❌', 'disconnected');
    });

    this.socket.on('connect_error', (error: any) => {
      console.error('❌ Error de conexión:', error);
      
      if (error.message?.includes('CORS') || error.message?.includes('polling')) {
        this.updateStatus('Error CORS - Verifica servidor', 'disconnected');
        this.showCorsHelp();
      } else if (error.message?.includes('502')) {
        this.updateStatus('Serveo no funciona - Usa localhost', 'disconnected');
      } else {
        this.updateStatus('Error: ' + error.message, 'disconnected');
      }
    });

    // Escuchar eventos de información
    this.socket.on('pc-info-updated', (data: any) => this.updateDisplay(data));
    this.socket.on('pc-info', (data: any) => this.updateDisplay(data));
  }

  showCorsHelp() {
    setTimeout(() => {
      alert('Problema de CORS detectado.\n\nEn tu servidor NestJS, verifica que en main.ts tengas:\n\napp.enableCors({\n  origin: "*",\n  methods: "GET,HEAD,PUT,PATCH,POST,DELETE",\n  credentials: true,\n});\n\nY en tu Gateway:\n\n@WebSocketGateway({\n  cors: {\n    origin: "*",\n    methods: ["GET", "POST"]\n  }\n})');
    }, 500);
  }

  updateStatus(message: string, type: string) {
    this.connectionStatus.set(message);
    this.statusClass.set(type);
  }

  updateDisplay(data: any) {
    this.hostname.set(data.hostname || '-');
    this.ip.set(data.ip || '-');
    this.mac.set(data.mac || '-');
    this.platform.set(data.platform || '-');
    this.timestamp.set(new Date().toLocaleString());
  }

  clearDisplay() {
    this.hostname.set('-');
    this.ip.set('-');
    this.mac.set('-');
    this.platform.set('-');
    this.timestamp.set('-');
  }

  requestUpdate() {
    if (this.socket && this.socket.connected) {
      this.socket.emit('refresh-info');
    } else {
      alert('Primero conecta al servidor');
    }
  }

  onServerUrlChange(event: Event) {
    const input = event.target as HTMLInputElement;
    this.serverUrl.set(input.value);
    localStorage.setItem('pcMonitorServer', input.value);
  }
}