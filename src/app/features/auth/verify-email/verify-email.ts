import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AlertasService } from '@core/services/alertas.service';
import { AuthService } from '@core/services/auth.service';
import { FormValidationUtils } from '@shared/utils/form-validation.utils';

const SEGUNDOS_ESPERA = 60;

@Component({
  selector: 'app-verify-email',
  standalone: false,
  templateUrl: './verify-email.html',
  styleUrl: './verify-email.css',
})
export class VerifyEmail implements OnInit, OnDestroy {
  form: FormGroup;
  segundosRestantes = signal(0);
  private temporizador: ReturnType<typeof setInterval> | null = null;

  constructor(
    private service: AuthService,
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private alerta: AlertasService,
  ) {
    this.form = this.fb.group({
      correo: [
        '',
        [Validators.pattern('^[a-z0-9._%+-]+@[a-z0-9.-]+\\.[a-z]{2,4}$'), Validators.required],
      ],
      codigo: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
    });
  }

  ngOnInit(): void {
    document.body.style.overflowY = 'auto';
    document.documentElement.style.overflowY = 'auto';

    const correo = this.route.snapshot.queryParamMap.get('correo');
    if (correo) {
      this.form.patchValue({ correo });
      this.iniciarEspera(); // el código acaba de enviarse al registrarse
    }
  }

  ngOnDestroy(): void {
    if (this.temporizador) clearInterval(this.temporizador);
  }

  verificar() {
    const { correo, codigo } = this.form.value;

    this.service.verificarCorreo(correo.trim(), codigo.trim()).subscribe({
      next: () => {
        this.router.navigate(['login']);
        this.alerta.success(
          'Correo verificado',
          'Tu cuenta está activa. Ya puedes iniciar sesión.',
        );
      },
      error: (err: HttpErrorResponse) => {
        this.alerta.manejarError(err, 'Error al verificar el correo');
      },
    });
  }

  reenviar() {
    const control = this.form.get('correo');
    if (!control || control.invalid) {
      control?.markAsTouched();
      return;
    }

    this.service.reenviarCodigoVerificacion(control.value.trim()).subscribe({
      next: () => {
        this.iniciarEspera();
        this.alerta.success(
          'Revisa tu correo',
          'Si la cuenta está pendiente de verificar, te enviamos un nuevo código.',
        );
      },
      error: (err: HttpErrorResponse) => {
        this.alerta.manejarError(err, 'Error al reenviar el código');
      },
    });
  }

  private iniciarEspera() {
    if (this.temporizador) clearInterval(this.temporizador);
    this.segundosRestantes.set(SEGUNDOS_ESPERA);

    this.temporizador = setInterval(() => {
      this.segundosRestantes.update((s) => s - 1);
      if (this.segundosRestantes() <= 0 && this.temporizador) {
        clearInterval(this.temporizador);
        this.temporizador = null;
      }
    }, 1000);
  }

  //#region Error Msj
  getValidationClasses(controlName: string) {
    return FormValidationUtils.getValidationClasses(this.form.get(controlName));
  }

  private readonly errorMessages = {
    correo: {
      required: 'El campo Correo es requerido.',
      pattern: 'El correo no tiene un formato válido.',
    },
    codigo: {
      required: 'El código es requerido.',
      pattern: 'El código debe tener 6 dígitos.',
    },
  };

  getError(controlName: keyof typeof this.errorMessages): string | null {
    return FormValidationUtils.getErrorMessage(
      this.form.get(controlName),
      this.errorMessages[controlName],
    );
  }
  //#endregion Error Msj
}
