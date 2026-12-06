import { Directive, HostBinding, HostListener, Input } from '@angular/core';

/**
 * Pone en solo lectura un selector de color (`input type="color"`): se ve como el resto de campos, con el cursor de acción no
 * permitida, pero ni el ratón ni el teclado abren el selector ni cambian el color (el atributo `readonly` no vale para este tipo).
 */
@Directive({
	selector: '[appColorReadOnly]'
})
export class ColorReadOnlyDirective {
	//#region DECORATORS

	/** `true` si el selector solo se puede leer: activa la clase global que pone el cursor de acción no permitida. */
	@HostBinding('class.colorReadOnlyDir')
	public IsFieldReadOnly: boolean = false;

	/** `true` para que el selector de color solo se pueda leer. */
	@Input('appColorReadOnly')
	public set IsReadOnly(isReadOnly: boolean) {
		this.IsFieldReadOnly = isReadOnly;
	}

	/**
	 * Evita que un clic abra el selector de color en solo lectura.
	 * @param event Clic.
	 */
	@HostListener('click', ['$event'])
	public OnClicked(event: Event): void {
		if (this.IsFieldReadOnly) {
			event.preventDefault();
		} else {
			// Se puede editar: el clic abre el selector
		}
	}

	/**
	 * Evita que una tecla abra el selector de color en solo lectura, menos la que sirve para salir del campo.
	 * @param event Tecla pulsada.
	 */
	@HostListener('keydown', ['$event'])
	public OnKeyDown(event: KeyboardEvent): void {
		if (this.IsFieldReadOnly && event.key !== ColorReadOnlyDirective._ALLOWED_KEY) {
			event.preventDefault();
		} else {
			// Se puede editar, o es la tecla para salir del campo: sigue su curso
		}
	}

	//#endregion DECORATORS

	//#region PRIVATE CONSTANTS

	/** Tecla que sí se deja pasar en solo lectura, para poder salir del campo. */
	private static readonly _ALLOWED_KEY: string = 'Tab';

	//#endregion PRIVATE CONSTANTS
}
