import { Component, EventEmitter, Input, OnDestroy, Output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatTooltipModule } from '@angular/material/tooltip';

import { ID_NUMERIC_UNDEFINED, STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { IconName } from 'src/app/shared/definitions/icons.definitions';
import { Visualization } from 'src/app/shared/models/visualization/visualization.models';
import { IconsUtils } from 'src/app/shared/utils/icons.utils';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';

/** Visualización en el catálogo, con lo que la ficha necesita ya calculado. */
export type HomeVisualizationItem = {
	IconText: string;
	IconUrl: string;
	ModelText: string;
	Visualization: Visualization;
};

/** Ficha de una visualización: su nombre, su descripción, el modelo al que pertenece y si es pública o privada. Avisa cuando se pulsa. */
@Component({
	selector: 'app-home-visualization-card',
	imports: [MatButtonModule, MatCardModule, MatTooltipModule],
	templateUrl: './visualizationCard.component.html',
	styleUrl: './visualizationCard.component.scss'
})
export class HomeVisualizationCardComponent implements OnDestroy {
	//#region DECORATORS

	/** Visualización que representa la ficha. */
	@Input() public Item: HomeVisualizationItem = {
		IconText: STRING_UNDEFINED,
		IconUrl: STRING_UNDEFINED,
		ModelText: STRING_UNDEFINED,
		Visualization: new Visualization(
			ID_NUMERIC_UNDEFINED,
			ID_NUMERIC_UNDEFINED,
			ID_NUMERIC_UNDEFINED,
			STRING_UNDEFINED,
			STRING_UNDEFINED,
			STRING_UNDEFINED,
			false,
			null
		)
	};

	/** Se emite con la visualización cuando se pide ver su modelo con todas sus visualizaciones. */
	@Output() public modelRequested: EventEmitter<Visualization> = new EventEmitter<Visualization>();

	/** Se emite con la visualización cuando se pulsa la ficha. */
	@Output() public selected: EventEmitter<Visualization> = new EventEmitter<Visualization>();

	//#endregion DECORATORS

	//#region PUBLIC CONSTANTS

	//#region LANGUAGE TEXTS

	/** Tooltip de la ficha: qué abre al pulsarla. */
	public readonly OPEN_TOOLTIP: string = LanguageManager.GetText('HVC_OPEN_TOOLTIP');

	/** Botón que abre el modelo de la visualización con todas sus visualizaciones. */
	public readonly VIEW_MODEL_TEXT: string = LanguageManager.GetText('HVC_VIEW_MODEL');

	/** Tooltip del botón que abre el modelo de la visualización. */
	public readonly VIEW_MODEL_TOOLTIP: string = LanguageManager.GetText('HVC_VIEW_MODEL_TOOLTIP');

	//#endregion LANGUAGE TEXTS

	//#endregion PUBLIC CONSTANTS

	//#region PUBLIC PROPERTIES

	/** Imagen de la ficha. */
	public CoverIcon: string = IconsUtils.GetUrl(IconName.VISIBILITY);

	//#endregion PUBLIC PROPERTIES

	//#region EMITTERS

	private emitModelRequested(): void {
		this.modelRequested.emit(this.Item.Visualization);
	}

	private emitSelected(): void {
		this.selected.emit(this.Item.Visualization);
	}

	//#endregion EMITTERS

	//#region ANGULAR LIFECYCLE

	public ngOnDestroy(): void {
		this.modelRequested.complete();
		this.selected.complete();
	}

	//#endregion ANGULAR LIFECYCLE

	//#region SUBSCRIBERS

	public OnCardClicked(): void {
		this.emitSelected();
	}

	public OnModelClicked(): void {
		this.emitModelRequested();
	}

	//#endregion SUBSCRIBERS
}
