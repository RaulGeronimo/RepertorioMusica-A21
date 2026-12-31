import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { UsuariosService } from '@core/services/usuarios.service';
import { CatalogosService } from '@core/services/catalogos.service';
import { AuthService } from '@core/services/auth.service';
import { RolResponse } from '@core/models/catalogos';
import { AlertasService } from '@core/services/alertas.service';
import { UsuarioResponse } from '@core/models/usuario';
import { PermisoSeccion, PermisosUsuarioResponse } from '@core/models/permiso';

type Accion = 'puedeVer' | 'puedeCrear' | 'puedeEditar' | 'puedeEliminar';

@Component({
  selector: 'app-usuario-permisos',
  standalone: false,
  templateUrl: './usuario-permisos.html',
  styleUrl: './usuario-permisos.css',
})
export class UsuarioPermisos implements OnInit {
  readonly acciones: { clave: Accion; etiqueta: string }[] = [
    { clave: 'puedeVer', etiqueta: 'Ver' },
    { clave: 'puedeCrear', etiqueta: 'Crear' },
    { clave: 'puedeEditar', etiqueta: 'Editar' },
    { clave: 'puedeEliminar', etiqueta: 'Eliminar' },
  ];

  //#region Buscador de usuario
  usuarios: UsuarioResponse[] = [];
  filtrados: UsuarioResponse[] = [];
  busqueda = new FormControl<string | UsuarioResponse>('', { nonNullable: true });
  seleccionado: UsuarioResponse | null = null;
  //#endregion Buscador de usuario

  roles: RolResponse[] = [];
  private usuarioActual = '';

  //#region Permisos del usuario elegido
  datos: PermisosUsuarioResponse | null = null;
  permisos: PermisoSeccion[] = []; // una entrada por módulo (sección)
  cargando = false;
  guardando = false;
  private instantanea = ''; // cómo estaban al cargar, para saber si hubo cambios
  //#endregion Permisos del usuario elegido

  // La app es zoneless: tras cada respuesta del servidor hay que avisar que la vista cambió
  constructor(
    private service: UsuariosService,
    private alerta: AlertasService,
    private catalogo: CatalogosService,
    private auth: AuthService,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.usuarioActual = this.auth.obtenerDatosUsuario()?.usuario ?? '';

    this.catalogo.getRol().subscribe({
      next: (roles) => {
        this.roles = roles;
        this.cdr.markForCheck();
      },
      error: (err: HttpErrorResponse) =>
        this.alerta.manejarError(err, 'No se pudo cargar la lista de roles'),
    });

    this.service.getUsuarios().subscribe({
      next: (lista) => {
        this.usuarios = lista;
        this.filtrar('');
        this.cdr.markForCheck();
      },
      error: (err: HttpErrorResponse) =>
        this.alerta.manejarError(err, 'No se pudo cargar la lista de usuarios'),
    });

    this.busqueda.valueChanges.subscribe((valor) => {
      // Al elegir una opción el valor es el objeto; solo se filtra cuando se escribe
      if (typeof valor === 'string') {
        this.filtrar(valor);
        this.cdr.markForCheck();
      }
    });
  }

  filtrar(texto: string) {
    const t = texto.trim().toLowerCase();
    this.filtrados = this.usuarios
      .filter(
        (u) =>
          !t ||
          [u.usuario, u.nombreCompleto, u.correo, u.rol].some((c) => c?.toLowerCase().includes(t)),
      )
      .slice(0, 50);
  }

  mostrar = (u: UsuarioResponse | string | null): string =>
    typeof u === 'object' && u ? u.usuario : (u ?? '');

  async seleccionar(u: UsuarioResponse) {
    if (this.seleccionado?.usuarioId === u.usuarioId) return;

    if (!(await this.confirmarDescarte())) {
      this.busqueda.setValue(this.seleccionado ?? '', { emitEvent: false });
      this.cdr.markForCheck();
      return;
    }

    this.seleccionado = u;
    this.cdr.markForCheck();
    this.cargar(u.usuarioId);
  }

  async limpiar() {
    if (!(await this.confirmarDescarte())) return;

    this.seleccionado = null;
    this.datos = null;
    this.permisos = [];
    this.instantanea = '';
    this.busqueda.setValue('');
    this.cdr.markForCheck();
  }

  private async confirmarDescarte(): Promise<boolean> {
    if (!this.modificado) return true;

    return this.alerta.mostrarAlertaConfirmacion(
      'Hay cambios sin guardar',
      'Si continúas, se perderán los cambios de los permisos.',
      'Sí, descartar',
      'Cancelar',
    );
  }

  //#region Carga y guardado
  cargar(usuarioId: number) {
    this.cargando = true;
    this.cdr.markForCheck();

    this.service.getPermisos(usuarioId).subscribe({
      next: (res) => {
        this.datos = res;
        this.permisos = res.permisos;
        this.instantanea = this.firma();
        this.cargando = false;
        this.cdr.markForCheck();
      },
      error: (err: HttpErrorResponse) => {
        this.cargando = false;
        this.cdr.markForCheck();
        this.alerta.manejarError(err, 'No se pudieron cargar los permisos');
      },
    });
  }

  guardar() {
    if (!this.datos) return;
    this.guardando = true;
    this.cdr.markForCheck();

    const request = this.permisos.map((p) => ({
      seccionId: p.seccionId,
      puedeVer: p.puedeVer,
      puedeCrear: p.puedeCrear,
      puedeEditar: p.puedeEditar,
      puedeEliminar: p.puedeEliminar,
    }));

    this.service.guardarPermisos(this.datos.usuarioId, request).subscribe({
      next: () => {
        this.guardando = false;
        this.cdr.markForCheck();
        this.alerta.infotroast(
          `Los permisos de '${this.datos!.usuario}' fueron actualizados`,
          'Permisos Actualizados',
        );
        this.cargar(this.datos!.usuarioId);
      },
      error: (err: HttpErrorResponse) => {
        this.guardando = false;
        this.cdr.markForCheck();
        this.alerta.manejarError(err, 'Error al guardar los permisos');
      },
    });
  }

  async restablecer() {
    if (!this.datos) return;

    const confirmado = await this.alerta.mostrarAlertaConfirmacion(
      '¿Restablecer permisos?',
      `'${this.datos.usuario}' volverá a tener los permisos iniciales del rol ${this.datos.rol}.`,
      'Sí, restablecer',
      'Cancelar',
    );
    if (!confirmado) return;

    this.service.restablecerPermisos(this.datos.usuarioId).subscribe({
      next: () => {
        this.alerta.infotroast(
          `Los permisos de '${this.datos!.usuario}' volvieron a los iniciales de su rol`,
          'Permisos Restablecidos',
        );
        this.cargar(this.datos!.usuarioId);
      },
      error: (err: HttpErrorResponse) =>
        this.alerta.manejarError(err, 'Error al restablecer los permisos'),
    });
  }

  // El rol del usuario "Admin" (id 1) y el propio no se pueden cambiar (igual que en la lista de usuarios)
  get rolBloqueado(): boolean {
    const u = this.seleccionado;
    return !u || u.usuarioId === 1 || u.usuario === this.usuarioActual || this.guardando;
  }

  async cambiarRol(nuevoRolId: number, select: HTMLSelectElement) {
    const u = this.seleccionado;
    if (!u || nuevoRolId === u.rolId || this.rolBloqueado) return;

    const nombre = this.roles.find((r) => r.RolId === nuevoRolId)?.Rol ?? '';
    const aviso = this.modificado ? ' Los cambios sin guardar se perderán.' : '';

    const confirmado = await this.alerta.mostrarAlertaConfirmacion(
      '¿Cambiar el rol?',
      `'${u.usuario}' pasará a «${nombre}» y sus permisos se reiniciarán a los iniciales de ese rol.${aviso}`,
      'Sí, cambiar',
      'Cancelar',
    );
    if (!confirmado) {
      select.value = String(u.rolId);
      return;
    }

    // Mismo envío que usa la lista de usuarios para cambiar el rol
    this.service.update(u.usuarioId, { ...u, rol: nuevoRolId } as any).subscribe({
      next: () => {
        u.rolId = nuevoRolId;
        u.rol = nombre;
        this.alerta.infotroast(`'${u.usuario}' ahora tiene el rol ${nombre}`, 'Rol actualizado');
        this.cargar(u.usuarioId);
      },
      error: (err: HttpErrorResponse) => {
        select.value = String(u.rolId);
        this.alerta.manejarError(err, 'No se pudo cambiar el rol');
      },
    });
  }

  descartar() {
    if (this.datos) this.cargar(this.datos.usuarioId);
  }
  //#endregion Carga y guardado

  //#region Estado general
  get bloqueado(): boolean {
    return !this.datos || this.datos.esAdmin || this.guardando;
  }

  get modificado(): boolean {
    return !!this.datos && this.firma() !== this.instantanea;
  }

  // true si el rol del usuario solo permite "Ver" en todos los módulos (Visualizador)
  get soloVer(): boolean {
    return (
      !!this.datos &&
      !this.datos.esAdmin &&
      this.permisos.every((p) => !p.permiteCrear && !p.permiteEditar && !p.permiteEliminar)
    );
  }

  private firma(): string {
    return JSON.stringify(
      this.permisos.map((p) => [
        p.seccionId,
        p.puedeVer,
        p.puedeCrear,
        p.puedeEditar,
        p.puedeEliminar,
      ]),
    );
  }
  //#endregion Estado general

  //#region Check de cada acción
  // Tope del rol: "Ver" siempre se puede; las demás acciones dependen del rol del usuario
  permite(p: PermisoSeccion, accion: Accion): boolean {
    switch (accion) {
      case 'puedeCrear':
        return p.permiteCrear;
      case 'puedeEditar':
        return p.permiteEditar;
      case 'puedeEliminar':
        return p.permiteEliminar;
      default:
        return true;
    }
  }

  cambiar(p: PermisoSeccion, accion: Accion, valor: boolean) {
    if (this.bloqueado || !this.permite(p, accion)) return;

    p[accion] = valor;

    // Crear, editar o eliminar requieren poder ver; quitar "ver" quita todo lo demás.
    if (valor && accion !== 'puedeVer') p.puedeVer = true;
    if (!valor && accion === 'puedeVer') p.puedeCrear = p.puedeEditar = p.puedeEliminar = false;
  }

  //#endregion Check de cada acción

  //#region Check "Todo" de cada módulo
  // Solo cuentan las acciones que el rol permite (las demás quedan deshabilitadas)
  private accionesModulo(p: PermisoSeccion) {
    return this.acciones.filter((a) => this.permite(p, a.clave));
  }

  private activosModulo(p: PermisoSeccion): number {
    return this.accionesModulo(p).filter((a) => p[a.clave]).length;
  }

  moduloCompleto(p: PermisoSeccion): boolean {
    return this.activosModulo(p) === this.accionesModulo(p).length;
  }

  moduloParcial(p: PermisoSeccion): boolean {
    const n = this.activosModulo(p);
    return n > 0 && n < this.accionesModulo(p).length;
  }

  cambiarModulo(p: PermisoSeccion, valor: boolean) {
    if (this.bloqueado) return;

    // Marca/desmarca solo lo que el rol permite; lo demás sigue en false
    this.accionesModulo(p).forEach((a) => (p[a.clave] = valor));
  }
  //#endregion Check "Todo" de cada módulo

  //#region Check "Todos los módulos"
  get total(): number {
    return this.permisos.reduce((suma, p) => suma + this.accionesModulo(p).length, 0);
  }

  get activos(): number {
    return this.permisos.reduce((suma, p) => suma + this.activosModulo(p), 0);
  }

  get todoMarcado(): boolean {
    return this.total > 0 && this.activos === this.total;
  }

  get algunoMarcado(): boolean {
    return this.activos > 0 && !this.todoMarcado;
  }

  cambiarTodo(valor: boolean) {
    if (this.bloqueado) return;

    this.permisos.forEach((p) => this.cambiarModulo(p, valor));
  }
  //#endregion Check "Todos los módulos"
}
