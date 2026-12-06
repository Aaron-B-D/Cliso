import { AfterViewInit, Directive, ElementRef, EventEmitter, NgZone, OnDestroy, Output } from '@angular/core';

import { CheckUtils } from 'src/app/shared/utils/check.utils';

/**
 * Avisa de si el contenido de un elemento se sale por los lados (hay que desplazarlo para verlo todo). Vuelve a comprobarlo cuando
 * cambia el tamaño del elemento o lo que lleva dentro, y solo emite cuando el resultado cambia.
 */
@Directive({
	selector: '[appOverflow]'
})
export class OverflowDirective implements AfterViewInit, OnDestroy {
	//#region DECORATORS

	/** Se emite con `true` si el contenido se sale por los lados y con `false` si cabe entero. */
	@Output() public overflowChanged: EventEmitter<boolean> = new EventEmitter<boolean>();

	//#endregion DECORATORS

	//#region PRIVATE CONSTANTS

	/** Píxeles de diferencia que se toleran antes de dar por hecho que el contenido se sale (redondeos del navegador). */
	private static readonly _TOLERANCE_PX: number = 1;

	//#endregion PRIVATE CONSTANTS

	//#region PRIVATE PROPERTIES

	/** Elemento vigilado. */
	private readonly _Host: ElementRef<HTMLElement>;

	/** Temporizador de la primera comprobación. Es `null` si ya se hizo o no llegó a ponerse. */
	private _InitialTimer: number | null = null;

	/** Último resultado emitido. Es `null` mientras no se ha emitido ninguno. */
	private _LastResult: boolean | null = null;

	/** Observa los cambios de lo que lleva dentro el elemento. Es `null` hasta que arranca. */
	private _MutationObserver: MutationObserver | null = null;

	/** Zona de Angular. */
	private readonly _NgZone: NgZone;

	/** Observa los cambios de tamaño del elemento. Es `null` hasta que arranca. */
	private _ResizeObserver: ResizeObserver | null = null;

	//#endregion PRIVATE PROPERTIES

	//#region EMITTERS

	private emitOverflowChanged(isOverflowing: boolean): void {
		// Los observadores del navegador avisan fuera de la zona de Angular: se vuelve a entrar para que la pantalla se refresque
		this._NgZone.run((): void => this.overflowChanged.emit(isOverflowing));
	}

	//#endregion EMITTERS

	//#region CONSTRUCTOR

	/**
	 * @param host Elemento vigilado.
	 * @param ngZone Zona de Angular, para refrescar la pantalla cuando cambia el resultado.
	 */
	constructor(host: ElementRef<HTMLElement>, ngZone: NgZone) {
		this._Host = host;
		this._NgZone = ngZone;
	}

	//#endregion CONSTRUCTOR

	//#region ANGULAR LIFECYCLE

	public ngAfterViewInit(): void {
		// Primera comprobación, ya con el contenido pintado; después avisan los observadores
		this._InitialTimer = window.setTimeout((): void => {
			this._InitialTimer = null;
			this.check();
		});
		this._ResizeObserver = new ResizeObserver((): void => this.check());
		this._ResizeObserver.observe(this._Host.nativeElement);
		this._MutationObserver = new MutationObserver((): void => this.check());
		this._MutationObserver.observe(this._Host.nativeElement, { childList: true });
	}

	public ngOnDestroy(): void {
		if (!CheckUtils.IsNull(this._InitialTimer)) {
			window.clearTimeout(this._InitialTimer);
			this._InitialTimer = null;
		} else {
			// La primera comprobación ya se hizo
		}

		this._ResizeObserver?.disconnect();
		this._ResizeObserver = null;
		this._MutationObserver?.disconnect();
		this._MutationObserver = null;
		this.overflowChanged.complete();
	}

	//#endregion ANGULAR LIFECYCLE

	//#region PRIVATE METHODS

	/** Comprueba si el contenido se sale por los lados y, si el resultado es distinto del anterior, lo emite. */
	private check(): void {
		const element: HTMLElement = this._Host.nativeElement;
		const isOverflowing: boolean = element.scrollWidth > element.clientWidth + OverflowDirective._TOLERANCE_PX;

		if (CheckUtils.IsNull(this._LastResult) || this._LastResult !== isOverflowing) {
			this._LastResult = isOverflowing;
			this.emitOverflowChanged(isOverflowing);
		} else {
			// El resultado es el mismo: no hay nada que avisar
		}
	}

	//#endregion PRIVATE METHODS
}
