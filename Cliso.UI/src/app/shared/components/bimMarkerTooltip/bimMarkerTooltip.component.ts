import { Component, ElementRef, EventEmitter, OnDestroy, OnInit, Output } from '@angular/core';

import { BimViewerMarkerLinkTarget } from 'src/app/shared/components/bimViewer/bimViewer.definitions';
import { BimViewerMarker } from 'src/app/shared/components/bimViewer/models/bimViewerMarker.models';
import { IBimMarkerTooltipAccess } from 'src/app/shared/definitions/bimModelViewer.definitions';
import { STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { CheckUtils } from 'src/app/shared/utils/check.utils';

/** La información emergente está lista: trae el acceso con el que se le puede operar. */
export class BimMarkerTooltipCompiledEvent {
	//#region PUBLIC PROPERTIES

	/** Acceso para operar la información emergente. */
	public readonly Access: IBimMarkerTooltipAccess;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param access Acceso para operar la información emergente.
	 */
	constructor(access: IBimMarkerTooltipAccess) {
		this.Access = access;
	}

	//#endregion CONSTRUCTOR
}

/**
 * Información emergente de un marcador, junto al puntero. Cubre la zona sobre la que se coloca, de la que toma el tamaño para no
 * salirse de ella, y no recibe el puntero salvo en la propia información. Qué marcador se enseña y dónde se le pide con el
 * `Access` que entrega en `compiled`.
 */
@Component({
	selector: 'app-bim-marker-tooltip',
	templateUrl: './bimMarkerTooltip.component.html',
	styleUrl: './bimMarkerTooltip.component.scss'
})
export class BimMarkerTooltipComponent implements OnInit, OnDestroy {
	//#region DECORATORS

	/** Se emite cuando la información emergente está lista, con el acceso para operarla. */
	@Output() public compiled: EventEmitter<BimMarkerTooltipCompiledEvent> = new EventEmitter<BimMarkerTooltipCompiledEvent>();

	//#endregion DECORATORS

	//#region PRIVATE CONSTANTS

	/** Milisegundos que la información sigue visible tras dejar el puntero el marcador, para poder llegar hasta ella. */
	private readonly _HIDE_DELAY_MS: number = 300;

	/** Ancho máximo, en píxeles, de la información cuando hay sitio de sobra. */
	private readonly _MAX_WIDTH_PX: number = 288;

	/** Separación, en píxeles, entre el puntero y la información. */
	private readonly _OFFSET_PX: number = 14;

	/** Protocolo `http` tal y como lo devuelve `URL.protocol`. */
	private readonly _PROTOCOL_HTTP: string = 'http:';

	/** Protocolo `https` tal y como lo devuelve `URL.protocol`. */
	private readonly _PROTOCOL_HTTPS: string = 'https:';

	/** Destino con el que un enlace se abre en la pestaña actual. */
	private readonly _TARGET_CURRENT_TAB: string = '_self';

	/** Destino con el que un enlace se abre en una ventana nueva. */
	private readonly _TARGET_NEW_WINDOW: string = '_blank';

	//#endregion PRIVATE CONSTANTS

	//#region PUBLIC PROPERTIES

	/** Distancia de la información al borde inferior de la zona, en píxeles. Es `null` si se coloca desde el borde superior. */
	public Bottom: number | null = null;

	/** Descripción del marcador. */
	public Description: string = STRING_UNDEFINED;

	/** `true` si el marcador tiene una descripción que mostrar. */
	public HasDescription: boolean = false;

	/** `true` si el marcador tiene un enlace válido que mostrar. */
	public HasLink: boolean = false;

	/** `true` si el marcador tiene un título que mostrar. */
	public HasTitle: boolean = false;

	/** `true` si la información está visible. */
	public IsVisible: boolean = false;

	/** Distancia de la información al borde izquierdo de la zona, en píxeles. Es `null` si se coloca desde el borde derecho. */
	public Left: number | null = null;

	/** Destino con el que se abre el enlace. */
	public LinkTarget: string = this._TARGET_NEW_WINDOW;

	/** Dirección del enlace. */
	public LinkUrl: string = STRING_UNDEFINED;

	/** Alto máximo de la información, en píxeles: el que queda entre el puntero y el borde hacia el que se extiende. */
	public MaxHeight: number = 0;

	/** Ancho máximo de la información, en píxeles. */
	public MaxWidth: number = 0;

	/** Distancia de la información al borde derecho de la zona, en píxeles. Es `null` si se coloca desde el borde izquierdo. */
	public Right: number | null = null;

	/** Título del marcador. */
	public Title: string = STRING_UNDEFINED;

	/** Distancia de la información al borde superior de la zona, en píxeles. Es `null` si se coloca desde el borde inferior. */
	public Top: number | null = null;

	//#endregion PUBLIC PROPERTIES

	//#region PRIVATE PROPERTIES

	/** Acciones con las que se opera la información desde fuera. */
	private readonly _Access: IBimMarkerTooltipAccess = {
		Hide: (): void => this.scheduleHide(),
		Show: (marker: BimViewerMarker, x: number, y: number): void => this.show(marker, x, y)
	};

	/** Elemento que cubre la zona sobre la que se coloca la información. */
	private readonly _Host: ElementRef<HTMLElement>;

	/** Temporizador que oculta la información. Es `null` si no hay ninguno pendiente. */
	private _HideTimer: number | null = null;

	//#endregion PRIVATE PROPERTIES

	//#region EMITTERS

	private emitCompiled(): void {
		this.compiled.emit(new BimMarkerTooltipCompiledEvent(this._Access));
	}

	//#endregion EMITTERS

	//#region CONSTRUCTOR

	/**
	 * @param host Elemento que cubre la zona sobre la que se coloca la información.
	 */
	constructor(host: ElementRef<HTMLElement>) {
		this._Host = host;
	}

	//#endregion CONSTRUCTOR

	//#region ANGULAR LIFECYCLE

	public ngOnInit(): void {
		this.emitCompiled();
	}

	public ngOnDestroy(): void {
		this.cancelHide();
		this.compiled.complete();
	}

	//#endregion ANGULAR LIFECYCLE

	//#region SUBSCRIBERS

	public OnPointerEnter(): void {
		// El puntero ha llegado a la información: no se oculta
		this.cancelHide();
	}

	public OnPointerLeave(): void {
		this.scheduleHide();
	}

	//#endregion SUBSCRIBERS

	//#region PRIVATE METHODS

	/** Cancela la ocultación pendiente. */
	private cancelHide(): void {
		if (CheckUtils.IsNull(this._HideTimer)) {
			// No hay ninguna ocultación pendiente
		} else {
			window.clearTimeout(this._HideTimer);
			this._HideTimer = null;
		}
	}

	/**
	 * Devuelve la dirección de un enlace si es una dirección web (http o https) válida; si no, una cadena vacía.
	 * @param link Enlace escrito por el usuario.
	 */
	private getSafeUrl(link: string): string {
		let result: string = STRING_UNDEFINED;

		if (!CheckUtils.IsEmptyString(link)) {
			try {
				const url: URL = new URL(link);

				if (url.protocol === this._PROTOCOL_HTTP || url.protocol === this._PROTOCOL_HTTPS) {
					result = url.href;
				} else {
					// Otro tipo de enlace (por ejemplo, de script): no se ofrece
				}
			} catch {
				// No es una dirección válida: no se ofrece enlace
			}
		} else {
			// El marcador no tiene enlace
		}

		return result;
	}

	/** Oculta la información pasado un momento, para que dé tiempo a llevar el puntero hasta ella. */
	private scheduleHide(): void {
		this.cancelHide();
		this._HideTimer = window.setTimeout((): void => {
			this._HideTimer = null;
			this.IsVisible = false;
		}, this._HIDE_DELAY_MS);
	}

	/**
	 * Muestra la información de un marcador junto al puntero.
	 * @param marker Marcador bajo el puntero.
	 * @param x Posición horizontal del puntero, relativa a la zona.
	 * @param y Posición vertical del puntero, relativa a la zona.
	 */
	private show(marker: BimViewerMarker, x: number, y: number): void {
		const rect: DOMRect = this._Host.nativeElement.getBoundingClientRect();
		const linkUrl: string = this.getSafeUrl(marker.Link);

		this.cancelHide();
		this.Title = marker.Label;
		this.Description = marker.Description;
		this.LinkUrl = linkUrl;
		this.LinkTarget =
			marker.LinkTarget === BimViewerMarkerLinkTarget.CURRENT_TAB ? this._TARGET_CURRENT_TAB : this._TARGET_NEW_WINDOW;
		this.HasDescription = !CheckUtils.IsEmptyString(marker.Description);
		this.HasLink = !CheckUtils.IsEmptyString(linkUrl);
		this.HasTitle = !CheckUtils.IsEmptyString(marker.Label);

		// Se coloca desde el borde más cercano al puntero hacia dentro, para que no se salga de la zona
		const isRightHalf: boolean = x > rect.width / 2;
		const isBottomHalf: boolean = y > rect.height / 2;
		// El ancho y el alto se limitan al espacio que queda entre el puntero y el borde hacia el que se extiende
		const availableWidth: number = isRightHalf ? x - this._OFFSET_PX : rect.width - x - this._OFFSET_PX;
		const availableHeight: number = isBottomHalf ? y - this._OFFSET_PX : rect.height - y - this._OFFSET_PX;

		this.MaxHeight = Math.max(0, availableHeight);
		this.MaxWidth = Math.max(0, Math.min(this._MAX_WIDTH_PX, availableWidth));
		this.Left = isRightHalf ? null : x + this._OFFSET_PX;
		this.Right = isRightHalf ? rect.width - x + this._OFFSET_PX : null;
		this.Top = isBottomHalf ? null : y + this._OFFSET_PX;
		this.Bottom = isBottomHalf ? rect.height - y + this._OFFSET_PX : null;
		// Un marcador sin nada que contar (título, descripción ni enlace) no abre información
		this.IsVisible = this.HasTitle || this.HasDescription || this.HasLink;
	}

	//#endregion PRIVATE METHODS
}
