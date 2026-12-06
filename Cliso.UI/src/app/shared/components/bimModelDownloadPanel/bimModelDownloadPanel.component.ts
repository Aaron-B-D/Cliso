import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { BIM_MODEL_VIEWER_MAX_PROGRESS, BimModelDownloadState } from 'src/app/shared/definitions/bimModelViewer.definitions';
import { STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';
import { StringUtils } from 'src/app/shared/utils/string.utils';

/**
 * Panel que se muestra mientras se descarga un modelo: sus datos, el avance de la descarga y, según esté en curso o no, el botón de
 * cancelar o el de reintentar. Solo muestra lo que recibe y avisa de los botones: no sabe qué se descarga ni cómo.
 */
@Component({
	selector: 'app-bim-model-download-panel',
	imports: [MatButtonModule, MatProgressBarModule],
	templateUrl: './bimModelDownloadPanel.component.html',
	styleUrl: './bimModelDownloadPanel.component.scss'
})
export class BimModelDownloadPanelComponent implements OnChanges, OnDestroy {
	//#region DECORATORS

	/** Se emite cuando se pulsa el botón de cancelar la descarga. */
	@Output() public cancelClicked: EventEmitter<void> = new EventEmitter<void>();

	/** Descripción del modelo. */
	@Input() public Description: string = STRING_UNDEFINED;

	/** Bytes descargados hasta ahora. */
	@Input() public Downloaded: number = 0;

	/** Nombre del modelo. */
	@Input() public Name: string = STRING_UNDEFINED;

	/** Observaciones del modelo. */
	@Input() public Observations: string = STRING_UNDEFINED;

	/** Se emite cuando se pulsa el botón de reintentar la descarga. */
	@Output() public retryClicked: EventEmitter<void> = new EventEmitter<void>();

	/** Tamaño del modelo en bytes. */
	@Input() public Size: number = 0;

	/** Estado de la descarga: determina qué se muestra (avance, aviso de detenida o de fallo) y qué botón. */
	@Input() public State: BimModelDownloadState = BimModelDownloadState.LOADING;

	//#endregion DECORATORS

	//#region PUBLIC CONSTANTS

	//#region LANGUAGE TEXTS

	/** Botón de cancelar la descarga. */
	public readonly CANCEL_TEXT: string = LanguageManager.GetText('WEB_CANCEL');

	/** Etiqueta de la descripción del modelo. */
	public readonly DESCRIPTION_TEXT: string = LanguageManager.GetText('WEB_DESCRIPTION');

	/** Aviso de que la descarga ha fallado. */
	public readonly ERROR_TEXT: string = LanguageManager.GetText('BMDP_ERROR');

	/** Título del bloque con los datos del modelo. */
	public readonly GENERAL_INFO_TEXT: string = LanguageManager.GetText('BMDP_GENERAL_INFO');

	/** Etiqueta del nombre del modelo. */
	public readonly NAME_TEXT: string = LanguageManager.GetText('WEB_NAME');

	/** Etiqueta de las observaciones del modelo. */
	public readonly OBSERVATIONS_TEXT: string = LanguageManager.GetText('WEB_OBSERVATIONS');

	/** Botón de reintentar la descarga. */
	public readonly RETRY_TEXT: string = LanguageManager.GetText('BMDP_RETRY');

	/** Etiqueta del tamaño del modelo. */
	public readonly SIZE_LABEL_TEXT: string = LanguageManager.GetText('BMDP_SIZE');

	/** Aviso de que la descarga se ha detenido (cancelada). */
	public readonly STOPPED_TEXT: string = LanguageManager.GetText('BMDP_STOPPED');

	//#endregion LANGUAGE TEXTS

	//#endregion PUBLIC CONSTANTS

	//#region PRIVATE CONSTANTS

	/** Bytes que tiene un megabyte. */
	private readonly _BYTES_PER_MEGABYTE: number = 1048576;

	/** Mensaje de la descarga cuando aún no se conoce el avance. */
	private readonly _DOWNLOADING_NO_PROGRESS_TEXT: string = LanguageManager.GetText('BMDP_DOWNLOADING_NO_PROGRESS');

	/** Mensaje de la descarga, con el porcentaje en `{0}`. */
	private readonly _DOWNLOADING_TEXT: string = LanguageManager.GetText('WEB_BIM_MODEL_DOWNLOADING');

	//#endregion PRIVATE CONSTANTS

	//#region PUBLIC PROPERTIES

	/** `true` si ya se conoce el avance: se muestra la barra de progreso en lugar del indicador de espera. */
	public HasProgress: boolean = false;

	/** Mensaje de la descarga ya con el avance aplicado. */
	public ProgressText: string = STRING_UNDEFINED;

	/** Porcentaje de la descarga, listo para la barra de progreso. */
	public ProgressValue: number = 0;

	/** `true` si la descarga ha fallado. */
	public ShowError: boolean = false;

	/** `true` mientras la descarga está en curso. */
	public ShowLoading: boolean = true;

	/** `true` si la descarga se ha detenido. */
	public ShowStopped: boolean = false;

	/** Tamaño del modelo, listo para mostrarlo. Con la descarga en curso lleva también lo descargado. */
	public SizeText: string = STRING_UNDEFINED;

	//#endregion PUBLIC PROPERTIES

	//#region EMITTERS

	private emitCancelClicked(): void {
		this.cancelClicked.emit();
	}

	private emitRetryClicked(): void {
		this.retryClicked.emit();
	}

	//#endregion EMITTERS

	//#region ANGULAR LIFECYCLE

	public ngOnChanges(): void {
		this.refreshProgress();
	}

	public ngOnDestroy(): void {
		this.cancelClicked.complete();
		this.retryClicked.complete();
	}

	//#endregion ANGULAR LIFECYCLE

	//#region SUBSCRIBERS

	public OnCancelClicked(): void {
		this.emitCancelClicked();
	}

	public OnRetryClicked(): void {
		this.emitRetryClicked();
	}

	//#endregion SUBSCRIBERS

	//#region PRIVATE METHODS

	/**
	 * Da formato a un tamaño en bytes, en megabytes.
	 * @param bytes Tamaño en bytes.
	 * @returns El tamaño con un decimal.
	 */
	private formatSize(bytes: number): string {
		return `${(bytes / this._BYTES_PER_MEGABYTE).toFixed(1)} MB`;
	}

	/** Deja calculado lo que la plantilla necesita: el avance, su mensaje y el tamaño. */
	private refreshProgress(): void {
		this.HasProgress = this.Size > 0;
		this.ShowError = this.State === BimModelDownloadState.ERROR;
		this.ShowLoading = this.State === BimModelDownloadState.LOADING;
		this.ShowStopped = this.State === BimModelDownloadState.STOPPED;

		if (this.HasProgress) {
			this.ProgressValue = Math.min(
				BIM_MODEL_VIEWER_MAX_PROGRESS,
				Math.max(0, (this.Downloaded / this.Size) * BIM_MODEL_VIEWER_MAX_PROGRESS)
			);
			this.ProgressText = StringUtils.Format(this._DOWNLOADING_TEXT, [String(Math.round(this.ProgressValue))]);
			this.SizeText = this.ShowLoading
				? `${this.formatSize(this.Downloaded)} / ${this.formatSize(this.Size)}`
				: this.formatSize(this.Size);
		} else {
			this.ProgressValue = 0;
			this.ProgressText = this._DOWNLOADING_NO_PROGRESS_TEXT;
			this.SizeText = STRING_UNDEFINED;
		}
	}

	//#endregion PRIVATE METHODS
}
