import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '@environments/environment';
import { Usuario, UsuarioResponse } from '@core/models/usuario';
import { PermisosUsuarioResponse, PermisoUsuarioRequest } from '@core/models/permiso';

@Injectable({
  providedIn: 'root',
})
export class UsuariosService {
  API_URL = `${environment.apiUrl}/Auth`;

  constructor(private http: HttpClient) {}

  getUsuarios() {
    return this.http.get<UsuarioResponse[]>(`${this.API_URL}`);
  }

  getUsuario() {
    return this.http.get<UsuarioResponse>(`${this.API_URL}/usuario`);
  }

  update(usuarioId: number, usuario: Usuario) {
    return this.http.put(`${this.API_URL}/${usuarioId}`, usuario);
  }

  //#region Permisos por usuario (solo administradores)
  getPermisos(usuarioId: number) {
    return this.http.get<PermisosUsuarioResponse>(`${this.API_URL}/${usuarioId}/permisos`);
  }

  guardarPermisos(usuarioId: number, permisos: PermisoUsuarioRequest[]) {
    return this.http.put(`${this.API_URL}/${usuarioId}/permisos`, { permisos });
  }

  restablecerPermisos(usuarioId: number) {
    return this.http.delete(`${this.API_URL}/${usuarioId}/permisos`);
  }
  //#endregion Permisos por usuario

  exportarExcel() {
    return this.http.get(`${this.API_URL}/Exportar`, { responseType: 'blob' });
  }

  solicitarRecuperacion(correo: string) {
    return this.http.post(`${this.API_URL}/recuperar/solicitar`, { correo });
  }

  verificarCodigo(correo: string, codigo: string) {
    return this.http.post(`${this.API_URL}/recuperar/verificar`, { correo, codigo });
  }

  restablecerPassword(correo: string, codigo: string, password: string) {
    return this.http.post(`${this.API_URL}/recuperar/restablecer`, { correo, codigo, password });
  }
}
