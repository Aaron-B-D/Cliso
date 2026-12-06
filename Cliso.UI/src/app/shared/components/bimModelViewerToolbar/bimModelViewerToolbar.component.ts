import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatSliderModule } from '@angular/material/slider';
import { MatTooltipModule } from '@angular/material/tooltip';

import {
	BimModelViewerToolbarItem,
	BimModelViewerToolbarItemId,
	BimModelViewerToolbarStyle
} from 'src/app/shared/definitions/bimModelViewer.definitions';
import { STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { IconName } from 'src/app/shared/definitions/icons.definitions';
import { IconsUtils } from 'src/app/shared/utils/icons.utils';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';

/**
 * Barra de herramientas del visor de modelos: pinta los botones que recibe y el menú de estilos, y avisa de cuál se pulsa y de
 * los estilos que se eligen. No aplica nada: quien la usa decide qué hacer con lo que avisa.
 */
@Component({
	selector: 'app-bim-model-viewer-toolbar',
	imports: [FormsModule, MatButtonModule, MatMenuModule, MatSliderModule, MatTooltipModule],
	templateUrl: './bimModelViewerToolbar.component.html',
	styleUrl: './bimModelViewerToolbar.component.scss'
})
export class BimModelViewerToolbarComponent implements OnChanges, OnDestroy {
	//#region DECORATORS

	/** Se emite con el identificador del botón que se pulsa. */
	@Output() public itemClicked: EventEmitter<BimModelViewerToolbarItemId> = new EventEmitter<BimModelViewerToolbarItemId>();

	/** Botones de la barra, en el orden en que se pintan. */
	@Input() public Items: BimModelViewerToolbarItem[] = [];

	/** Se emite con todos los valores del menú de estilos cada vez que se cambia uno. */
	@Output() public styleChanged: EventEmitter<BimModelViewerToolbarStyle> = new EventEmitter<BimModelViewerToolbarStyle>();

	/** Valores con los que se abre el menú de estilos. */
	@Input() public StyleValues: BimModelViewerToolbarStyle = {
		BackgroundColor: STRING_UNDEFINED,
		GridColor: STRING_UNDEFINED,
		GridPrimarySize: 0,
		GridSecondarySize: 0,
		HighlightColor: STRING_UNDEFINED
	};

	//#endregion DECORATORS

	//#region PUBLIC CONSTANTS

	/** Mayor tamaño de las cuadrículas de la rejilla primaria que se puede elegir. */
	public readonly GRID_PRIMARY_SIZE_MAX: number = 10;

	/** Menor tamaño de las cuadrículas de la rejilla primaria que se puede elegir. */
	public readonly GRID_PRIMARY_SIZE_MIN: number = 0.1;

	/** Salto entre un tamaño de la rejilla primaria y el siguiente. */
	public readonly GRID_PRIMARY_SIZE_STEP: number = 0.1;

	/** Mayor tamaño de las cuadrículas de la rejilla secundaria que se puede elegir. */
	public readonly GRID_SECONDARY_SIZE_MAX: number = 100;

	/** Menor tamaño de las cuadrículas de la rejilla secundaria que se puede elegir. */
	public readonly GRID_SECONDARY_SIZE_MIN: number = 1;

	/** Salto entre un tamaño de la rejilla secundaria y el siguiente. */
	public readonly GRID_SECONDARY_SIZE_STEP: number = 1;

	//#region LANGUAGE TEXTS

	/** Color de fondo del visor. */
	public readonly BACKGROUND_COLOR_TEXT: string = LanguageManager.GetText('BMVT_BACKGROUND_COLOR');

	/** Color de la rejilla. */
	public readonly GRID_COLOR_TEXT: string = LanguageManager.GetText('BMVT_GRID_COLOR');

	/** Tamaño de las cuadrículas de la rejilla primaria. */
	public readonly GRID_PRIMARY_SIZE_TEXT: string = LanguageManager.GetText('BMVT_GRID_SIZE');

	/** Tamaño de las cuadrículas de la rejilla secundaria. */
	public readonly GRID_SECONDARY_SIZE_TEXT: string = LanguageManager.GetText('BMVT_GRID_SECONDARY_SIZE');

	/** Color con el que se resalta un elemento. */
	public readonly HIGHLIGHT_COLOR_TEXT: string = LanguageManager.GetText('BMVT_HIGHLIGHT_COLOR');

	/** Abrir el menú de estilos. */
	public readonly STYLES_TEXT: string = LanguageManager.GetText('BMVT_STYLES');

	/** Nombre accesible de la barra de herramientas. */
	public readonly TOOLBAR_TEXT: string = LanguageManager.GetText('BMVT_TOOLBAR');

	//#endregion LANGUAGE TEXTS

	//#endregion PUBLIC CONSTANTS

	//#region PUBLIC PROPERTIES

	/** Color de fondo del visor en hexadecimal, tal y como lo pinta el selector de color. */
	public BackgroundColor: string = STRING_UNDEFINED;

	/** Color de la rejilla en hexadecimal. */
	public GridColor: string = STRING_UNDEFINED;

	/** Tamaño de las cuadrículas de la rejilla primaria. */
	public GridPrimarySize: number = 0;

	/** Tamaño de las cuadrículas de la rejilla secundaria. */
	public GridSecondarySize: number = 0;

	/** Color con el que se resalta un elemento, en hexadecimal. */
	public HighlightColor: string = STRING_UNDEFINED;

	/** Icono del menú de estilos. */
	public PaletteIcon: string = IconsUtils.GetUrl(IconName.PALETTE);

	//#endregion PUBLIC PROPERTIES

	//#region EMITTERS

	private emitItemClicked(id: BimModelViewerToolbarItemId): void {
		this.itemClicked.emit(id);
	}

	private emitStyleChanged(): void {
		this.styleChanged.emit({
			BackgroundColor: this.BackgroundColor,
			GridColor: this.GridColor,
			GridPrimarySize: this.GridPrimarySize,
			GridSecondarySize: this.GridSecondarySize,
			HighlightColor: this.HighlightColor
		});
	}

	//#endregion EMITTERS

	//#region ANGULAR LIFECYCLE

	public ngOnChanges(): void {
		this.BackgroundColor = this.StyleValues.BackgroundColor;
		this.GridColor = this.StyleValues.GridColor;
		this.GridPrimarySize = this.StyleValues.GridPrimarySize;
		this.GridSecondarySize = this.StyleValues.GridSecondarySize;
		this.HighlightColor = this.StyleValues.HighlightColor;
	}

	public ngOnDestroy(): void {
		this.itemClicked.complete();
		this.styleChanged.complete();
	}

	//#endregion ANGULAR LIFECYCLE

	//#region SUBSCRIBERS

	public OnBackgroundColorChanged(color: string): void {
		this.BackgroundColor = color;
		this.emitStyleChanged();
	}

	public OnGridColorChanged(color: string): void {
		this.GridColor = color;
		this.emitStyleChanged();
	}

	public OnGridPrimarySizeChanged(size: number): void {
		this.GridPrimarySize = size;
		this.emitStyleChanged();
	}

	public OnGridSecondarySizeChanged(size: number): void {
		this.GridSecondarySize = size;
		this.emitStyleChanged();
	}

	public OnHighlightColorChanged(color: string): void {
		this.HighlightColor = color;
		this.emitStyleChanged();
	}

	public OnItemClicked(item: BimModelViewerToolbarItem): void {
		this.emitItemClicked(item.Id);
	}

	/** Evita que un clic dentro del menú de estilos lo cierre: se cierra al hacer clic fuera o con Escape. */
	public OnMenuClicked(event: Event): void {
		event.stopPropagation();
	}

	//#endregion SUBSCRIBERS
}
