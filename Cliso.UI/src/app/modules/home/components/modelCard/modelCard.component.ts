import { CdkConnectedOverlay, CdkOverlayOrigin, ConnectedPosition } from '@angular/cdk/overlay';
import { Component, EventEmitter, Input, OnDestroy, Output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatTooltipModule } from '@angular/material/tooltip';

import { STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { IconName } from 'src/app/shared/definitions/icons.definitions';
import { BimModel } from 'src/app/shared/models/bimModel/bimModel.models';
import { Visualization } from 'src/app/shared/models/visualization/visualization.models';
import { BimModelUtils } from 'src/app/shared/utils/bimModel/bimModelUtils.utils';
import { IconsUtils } from 'src/app/shared/utils/icons.utils';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';

/** Modelo BIM en el catálogo, con sus visualizaciones y lo que la ficha necesita ya calculado. */
export type HomeModelItem = {
	HasVisualizations: boolean;
	Model: BimModel;
	Tooltip: string;
	Visualizations: Visualization[];
	VisualizationsText: string;
};

/**
 * Ficha de un modelo BIM: su imagen, su nombre y su descripción. Avisa cuando se pulsa. Si el modelo tiene visualizaciones, lleva
 * un botón que abre un panel flotante con ellas, para ir directamente a una.
 */
@Component({
	selector: 'app-home-model-card',
	imports: [CdkConnectedOverlay, CdkOverlayOrigin, MatButtonModule, MatCardModule, MatTooltipModule],
	templateUrl: './modelCard.component.html',
	styleUrl: './modelCard.component.scss'
})
export class HomeModelCardComponent implements OnDestroy {
	//#region DECORATORS

	/** Modelo BIM que representa la ficha, con sus visualizaciones. */
	@Input() public Item: HomeModelItem = {
		HasVisualizations: false,
		Model: BimModelUtils.CreateEmpty(),
		Tooltip: STRING_UNDEFINED,
		Visualizations: [],
		VisualizationsText: STRING_UNDEFINED
	};

	/** Se emite con el modelo cuando se pulsa la ficha. */
	@Output() public selected: EventEmitter<BimModel> = new EventEmitter<BimModel>();

	/** Se emite con la visualización que se elige en el panel flotante. */
	@Output() public visualizationSelected: EventEmitter<Visualization> = new EventEmitter<Visualization>();

	//#endregion DECORATORS

	//#region PUBLIC CONSTANTS

	//#region LANGUAGE TEXTS

	/** Tooltip del botón que abre las visualizaciones del modelo. */
	public readonly VISUALIZATIONS_TOOLTIP: string = LanguageManager.GetText('HMC_VISUALIZATIONS_TOOLTIP');

	//#endregion LANGUAGE TEXTS

	//#endregion PUBLIC CONSTANTS

	//#region PRIVATE CONSTANTS

	/** Separación, en píxeles, entre el botón y el panel flotante. */
	private readonly _PANEL_GAP: number = 4;

	//#endregion PRIVATE CONSTANTS

	//#region PUBLIC PROPERTIES

	/** `true` mientras está abierto el panel flotante con las visualizaciones. */
	public IsPanelOpen: boolean = false;

	/** Imagen de la ficha mientras el modelo no tenga portada. */
	public ModelIcon: string = IconsUtils.GetUrl(IconName.DEPLOYED_CODE);

	/** Sitios donde se abre el panel flotante, por orden de preferencia: debajo del botón y, si no cabe, encima. */
	public PanelPositions: ConnectedPosition[] = [
		{ originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: this._PANEL_GAP },
		{ originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -this._PANEL_GAP }
	];

	//#endregion PUBLIC PROPERTIES

	//#region EMITTERS

	private emitSelected(): void {
		this.selected.emit(this.Item.Model);
	}

	private emitVisualizationSelected(visualization: Visualization): void {
		this.visualizationSelected.emit(visualization);
	}

	//#endregion EMITTERS

	//#region ANGULAR LIFECYCLE

	public ngOnDestroy(): void {
		this.selected.complete();
		this.visualizationSelected.complete();
	}

	//#endregion ANGULAR LIFECYCLE

	//#region SUBSCRIBERS

	public OnCardClicked(): void {
		this.emitSelected();
	}

	public OnPanelBackdropClicked(): void {
		this.IsPanelOpen = false;
	}

	public OnPanelToggled(): void {
		this.IsPanelOpen = !this.IsPanelOpen;
	}

	public OnVisualizationClicked(visualization: Visualization): void {
		this.IsPanelOpen = false;
		this.emitVisualizationSelected(visualization);
	}

	//#endregion SUBSCRIBERS
}
