export class LobbyConnection {
  readonly base=location.hostname==='deathfight.localhost'||location.port==='5173'
    ? 'https://deathfight.maxiprivat.workers.dev/' : location.origin;
  socket?: WebSocket;
  onMessage: (data: any) => void = () => {};
  onStatus: (status: string) => void = () => {};
  onFailure: () => void = () => {};
  async create(quarry=false) {
    const response = await fetch(new URL(quarry?'/api/lobbies?map=quarry':'/api/lobbies', this.base), {method:'POST'});
    if (!response.ok) throw new Error('Lobby konnte nicht erstellt werden. Prüfe deine Verbindung.');
    return (await response.json()).code as string;
  }
  connect(code: string, name: string) {
    this.close();
    const url = new URL(`/api/lobbies/${encodeURIComponent(code)}/ws`, this.base);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'; url.searchParams.set('name', name);
    const socket = this.socket = new WebSocket(url);
    socket.onopen = () => socket===this.socket && this.onStatus(`Lobby ${code} verbunden`);
    socket.onmessage = event => { if(socket!==this.socket)return; try { this.onMessage(JSON.parse(event.data)); } catch { this.onStatus('Ungültige Serverantwort'); } };
    socket.onerror = () => {if(socket!==this.socket)return;this.onStatus('Verbindung fehlgeschlagen. Lobby-Code und Internet prüfen.');this.onFailure();};
    socket.onclose = () => {if(socket!==this.socket)return;this.onStatus('Verbindung geschlossen. Erneut verbinden oder Training starten.');this.onFailure();};
  }
  send(data: unknown) { if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(data)); }
  close() { if(this.socket) { this.socket.onclose=null;this.socket.onopen=null;this.socket.onmessage=null;this.socket.onerror=null; this.socket.close(); this.socket=undefined; } }
}
