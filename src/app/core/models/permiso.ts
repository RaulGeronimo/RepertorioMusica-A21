export interface Permiso {
  usuarioId    : number;
  rolId        : number;
  rol          : string;
  seccionId    : number;
  seccion      : string;
  puedeCrear   : boolean;
  puedeEditar  : boolean;
  puedeEliminar: boolean;
  puedeVer     : boolean;
}

  // ---- Administración de permisos por usuario ----
export interface PermisoSeccion {
  seccionId    : number;
  seccion      : string;
  descripcion  : string;
  puedeVer     : boolean;
  puedeCrear   : boolean;
  puedeEditar  : boolean;
  puedeEliminar: boolean;
    // Tope del rol: lo máximo que se le puede asignar (Ver siempre se permite)
  permiteCrear   : boolean;
  permiteEditar  : boolean;
  permiteEliminar: boolean;
}

export interface PermisosUsuarioResponse {
  usuarioId: number;
  usuario  : string;
  rol      : string;
  esAdmin  : boolean;
  permisos : PermisoSeccion[];
}

export interface PermisoUsuarioRequest {
  seccionId    : number;
  puedeVer     : boolean;
  puedeCrear   : boolean;
  puedeEditar  : boolean;
  puedeEliminar: boolean;
}
