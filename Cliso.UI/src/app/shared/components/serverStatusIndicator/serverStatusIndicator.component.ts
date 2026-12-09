import { CdkConnectedOverlay, CdkOverlayOrigin, ConnectedPosition } from '@angular/cdk/overlay';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Temporal } from 'temporal-polyfill';

import { STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { ServerHealthCode, ServerHealthStatus } from 'src/app/shared/definitions/serverHealth.definitions';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';
import { ServerHealthMonitor } from 'src/app/shared/utils/serverHealth/serverHealthMonitor.utils';
import { StringUtils } from 'src/app/shared/utils/string.utils';

/**
 * Punto de color con el estado del servidor (verde, rojo o gris) y, al pulsarlo, un panel flotante que explica el estado
 * y dice cuándo se comprobó por última vez.
 */
@Component({
	selector: 'app-server-status-indicator',
	imports: [CdkConnectedOverlay, CdkOverlayOrigin, MatTooltipModule],
	templateUrl: './serverStatusIndicator.component.html',
	styleUrl: './serverStatusIndicator.component.scss'
})
export class ServerStatusIndicatorComponent implements OnDestroy, OnInit {
	//#region PUBLIC CONSTANTS

	//#region LANGUAGE TEXTS

	/** Tooltip del punto. */
	public readonly TOOLTIP_TEXT: string = LanguageManager.GetText('SSI_TOOLTIP');

	//#endregion LANGUAGE TEXTS

	//#endregion PUBLIC CONSTANTS

	//#region PRIVATE CONSTANTS

	/** Separación, en píxeles, entre el punto y su panel. */
	private readonly _PANEL_GAP: number = 8;

	//#region LANGUAGE TEXTS

	/** Nombre accesible del punto, con el estado en `{0}`. */
	private readonly _BUTTON_LABEL_TEXT: string = LanguageManager.GetText('SSI_BUTTON_LABEL');

	/** Explicación de que la base de datos responde con lentitud. */
	private readonly _DATABASE_SLOW_TEXT: string = LanguageManager.GetText('SSI_DATABASE_SLOW');

	/** Explicación de que no se puede contactar con la base de datos. */
	private readonly _DATABASE_UNREACHABLE_TEXT: string = LanguageManager.GetText('SSI_DATABASE_UNREACHABLE');

	/** Explicación de que no se puede contactar con el servidor. */
	private readonly _DISCONNECTED_DETAIL_TEXT: string = LanguageManager.GetText('SSI_DISCONNECTED_DETAIL');

	/** Título del estado sin conexión. */
	private readonly _DISCONNECTED_TITLE_TEXT: string = LanguageManager.GetText('SSI_DISCONNECTED_TITLE');

	/** Explicación del estado operativo. */
	private readonly _HEALTHY_DETAIL_TEXT: string = LanguageManager.GetText('SSI_HEALTHY_DETAIL');

	/** Título del estado operativo. */
	private readonly _HEALTHY_TITLE_TEXT: string = LanguageManager.GetText('SSI_HEALTHY_TITLE');

	/** Hora de la última comprobación, con la hora en `{0}`. */
	private readonly _LAST_CHECK_TEXT: string = LanguageManager.GetText('SSI_LAST_CHECK');

	/** Explicación de que queda poco espacio en disco. */
	private readonly _LOW_DISK_SPACE_TEXT: string = LanguageManager.GetText('SSI_LOW_DISK_SPACE');

	/** Título del estado con problemas. */
	private readonly _UNHEALTHY_TITLE_TEXT: string = LanguageManager.GetText('SSI_UNHEALTHY_TITLE');

	//#endregion LANGUAGE TEXTS

	//#endregion PRIVATE CONSTANTS

	//#region PUBLIC PROPERTIES

	/** Nombre accesible del punto, con el estado. */
	public ButtonLabel: string = STRING_UNDEFINED;

	/** Explicación del estado, en el panel. */
	public Detail: string = STRING_UNDEFINED;

	/** Clase CSS del punto según el estado. */
	public DotClass: string = 'ssi_dot-disconnected';

	/** `true` si el panel está abierto. */
	public IsPanelOpen: boolean = false;

	/** Hora de la última comprobación, en el panel. Vacía si todavía no hay ninguna. */
	public LastCheckText: string = STRING_UNDEFINED;

	/**
	 * Dónde se coloca el panel, por orden de preferencia: encima del punto hacia la derecha (barra lateral), encima hacia la
	 * izquierda, y debajo hacia la izquierda y hacia la derecha (barra superior, donde encima no cabe).
	 */
	public PanelPositions: ConnectedPosition[] = [
		{ originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -this._PANEL_GAP },
		{ originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -this._PANEL_GAP },
		{ originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: this._PANEL_GAP },
		{ originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: this._PANEL_GAP }
	];

	/** Título del estado, en el panel. */
	public Title: string = STRING_UNDEFINED;

	//#endregion PUBLIC PROPERTIES

	//#region PRIVATE PROPERTIES

	/** Función a la que avisa el monitor cuando cambia el estado. Es la misma al apuntarse y al darse de baja. */
	private readonly _Listener: () => void = (): void => {
		this.refresh();
	};

	//#endregion PRIVATE PROPERTIES

	//#region ANGULAR LIFECYCLE

	public ngOnDestroy(): void {
		ServerHealthMonitor.RemoveListener(this._Listener);
	}

	public ngOnInit(): void {
		ServerHealthMonitor.AddListener(this._Listener);
		this.refresh();
	}

	//#endregion ANGULAR LIFECYCLE

	//#region SUBSCRIBERS

	public OnPanelClosed(): void {
		this.IsPanelOpen = false;
	}

	public OnPanelKeyDown(event: KeyboardEvent): void {
		if (event.key === 'Escape') {
			this.IsPanelOpen = false;
		} else {
			// Otra tecla: el panel sigue abierto
		}
	}

	public OnPanelToggled(): void {
		this.IsPanelOpen = !this.IsPanelOpen;
	}

	//#endregion SUBSCRIBERS

	//#region PRIVATE METHODS

	/**
	 * Devuelve la explicación de un código de salud.
	 * @param code Código que devolvió el servidor.
	 */
	private getDetail(code: ServerHealthCode | null): string {
		let result: string = this._DISCONNECTED_DETAIL_TEXT;

		switch (code) {
			case ServerHealthCode.DATABASE_SLOW:
				result = this._DATABASE_SLOW_TEXT;
				break;
			case ServerHealthCode.DATABASE_UNREACHABLE:
				result = this._DATABASE_UNREACHABLE_TEXT;
				break;
			case ServerHealthCode.LOW_DISK_SPACE:
				result = this._LOW_DISK_SPACE_TEXT;
				break;
			case ServerHealthCode.OK:
				result = this._HEALTHY_DETAIL_TEXT;
				break;
			case null:
				// Sin respuesta del servidor: se explica que no se puede contactar con él
				break;
			default:
				console.warn(`ServerStatusIndicatorComponent.getDetail() => código desconocido: ${String(code)}`);
				break;
		}

		return result;
	}

	/** Vuelve a leer el estado del monitor y recalcula los textos y la clase del punto. */
	private refresh(): void {
		const status: ServerHealthStatus = ServerHealthMonitor.GetStatus();
		const lastCheck: Temporal.ZonedDateTime | null = ServerHealthMonitor.GetLastCheck();

		switch (status) {
			case ServerHealthStatus.HEALTHY:
				this.DotClass = 'ssi_dot-healthy';
				this.Title = this._HEALTHY_TITLE_TEXT;
				break;
			case ServerHealthStatus.UNHEALTHY:
				this.DotClass = 'ssi_dot-unhealthy';
				this.Title = this._UNHEALTHY_TITLE_TEXT;
				break;
			case ServerHealthStatus.DISCONNECTED:
				this.DotClass = 'ssi_dot-disconnected';
				this.Title = this._DISCONNECTED_TITLE_TEXT;
				break;
			default:
				console.warn(`ServerStatusIndicatorComponent.refresh() => estado desconocido: ${String(status)}`);
				break;
		}

		this.ButtonLabel = StringUtils.Format(this._BUTTON_LABEL_TEXT, [this.Title]);
		this.Detail = this.getDetail(ServerHealthMonitor.GetCode());

		if (!CheckUtils.IsNull(lastCheck)) {
			const time: string = lastCheck.toLocaleString(LanguageManager.GetCode(), {
				hour: '2-digit',
				minute: '2-digit',
				second: '2-digit'
			});

			this.LastCheckText = StringUtils.Format(this._LAST_CHECK_TEXT, [time]);
		} else {
			this.LastCheckText = STRING_UNDEFINED;
		}
	}

	//#endregion PRIVATE METHODS
}
