import { NgTemplateOutlet } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';

import { BimModelVisualizationsListComponent } from 'src/app/shared/components/bimModelVisualizationsList/bimModelVisualizationsList.component';
import { VisualizationPieceDetailComponent } from 'src/app/shared/components/pieceDetail/pieceDetail.component';
import { VisualizationPieceListComponent } from 'src/app/shared/components/pieceList/pieceList.component';
import { VisualizationPiecePickerComponent } from 'src/app/shared/components/piecePicker/piecePicker.component';
import { ID_NUMERIC_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import {
	IVisualizationPieceEditorAccess,
	VisualizationListItem,
	VisualizationPieceListItem,
	VisualizationPieceType
} from 'src/app/shared/definitions/visualization.definitions';
import { Visualization } from 'src/app/shared/models/visualization/visualization.models';
import { VisualizationPiece } from 'src/app/shared/models/visualization/visualizationPiece.models';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';

/** Pestañas del panel. */
enum BimModelVisualizationsPanelTab {
	PIECES = 'PIECES',
	VISUALIZATIONS = 'VISUALIZATIONS'
}

/** Pestaña del panel con lo que la plantilla necesita ya calculado. */
type BimModelVisualizationsPanelTabItem = {
	Id: BimModelVisualizationsPanelTab;
	IsDisabled: boolean;
	IsSelected: boolean;
	Text: string;
};

/**
 * Panel de las visualizaciones de un modelo: una pestaña con la lista de visualizaciones, para elegir una, y otra con las piezas de
 * la elegida (lista, selector de tipo y detalle). Con `CanEdit` las piezas se pueden añadir, cambiar y quitar; sin él, solo se ven. No
 * sabe de dónde salen los datos ni qué se hace con ellos: pinta lo que recibe y avisa de lo que el usuario pide.
 */
@Component({
	selector: 'app-bim-model-visualizations-panel',
	imports: [
		BimModelVisualizationsListComponent,
		MatTabsModule,
		NgTemplateOutlet,
		VisualizationPieceDetailComponent,
		VisualizationPieceListComponent,
		VisualizationPiecePickerComponent
	],
	templateUrl: './bimModelVisualizationsPanel.component.html',
	styleUrl: './bimModelVisualizationsPanel.component.scss'
})
export class BimModelVisualizationsPanelComponent implements OnChanges, OnDestroy {
	//#region DECORATORS

	/** Se emite al pulsar el botón de añadir una pieza. */
	@Output() public addClicked: EventEmitter<void> = new EventEmitter<void>();

	/** Se emite al pedir que se cierre el selector del tipo de pieza que se añade. */
	@Output() public addPanelClosed: EventEmitter<void> = new EventEmitter<void>();

	/** `true` si el usuario puede añadir, quitar y cambiar piezas. */
	@Input() public CanEdit: boolean = false;

	/** Se emite cuando se ha cambiado algún dato de la pieza seleccionada. */
	@Output() public changed: EventEmitter<void> = new EventEmitter<void>();

	/** Se emite al pulsar el botón de quitar la pieza seleccionada. */
	@Output() public deleted: EventEmitter<void> = new EventEmitter<void>();

	/** `true` si hay piezas con las que trabajar: mientras no las hay, la pestaña de piezas no se puede abrir. */
	@Input() public HasPieces: boolean = false;

	/** `true` mientras se cargan las visualizaciones. */
	@Input() public IsLoadingVisualizations: boolean = false;

	/** `true` si está abierto el selector del tipo de pieza que se añade. */
	@Input() public IsPickerOpen: boolean = false;

	/** Piezas, para su lista. */
	@Input() public Items: VisualizationPieceListItem[] = [];

	/** Identificador de la visualización cuyas piezas se están cargando. Sin definir si no se carga ninguna. */
	@Input() public LoadingVisualizationId: number = ID_NUMERIC_UNDEFINED;

	/** Se emite al pedir que se lleve la vista a la pieza seleccionada. */
	@Output() public locateRequested: EventEmitter<void> = new EventEmitter<void>();

	/** Fichas de las visualizaciones del usuario conectado. */
	@Input() public MineVisualizations: VisualizationListItem[] = [];

	/** Lo que los paneles de detalle de las piezas pueden hacer con el modelo y con la pieza seleccionada. Es `null` si no hay. */
	@Input() public PieceEditorAccess: IVisualizationPieceEditorAccess | null = null;

	/** Se emite con el identificador local de la pieza que se pulsa en la lista. */
	@Output() public pieceSelected: EventEmitter<string> = new EventEmitter<string>();

	/** Pieza seleccionada, para su detalle. Es `null` si no hay ninguna. */
	@Input() public SelectedPiece: VisualizationPiece | null = null;

	/** Fichas de las visualizaciones que otros usuarios han compartido. */
	@Input() public SharedVisualizations: VisualizationListItem[] = [];

	/** `true` si el panel lleva la pestaña con la lista de visualizaciones. */
	@Input() public ShowVisualizations: boolean = false;

	/** Se emite con el tipo de pieza elegido en el selector. */
	@Output() public typeChosen: EventEmitter<VisualizationPieceType> = new EventEmitter<VisualizationPieceType>();

	/** Se emite con la visualización elegida en la lista. */
	@Output() public visualizationSelected: EventEmitter<Visualization> = new EventEmitter<Visualization>();

	//#endregion DECORATORS

	//#region PUBLIC CONSTANTS

	/** Pestaña de las piezas, para que la plantilla sepa cuál mostrar. */
	public readonly PIECES_TAB: BimModelVisualizationsPanelTab = BimModelVisualizationsPanelTab.PIECES;

	/** Pestaña de la lista de visualizaciones, para que la plantilla sepa cuál mostrar. */
	public readonly VISUALIZATIONS_TAB: BimModelVisualizationsPanelTab = BimModelVisualizationsPanelTab.VISUALIZATIONS;

	//#region LANGUAGE TEXTS

	/** Título de la pestaña de las piezas. */
	public readonly PIECES_TEXT: string = LanguageManager.GetText('WEB_PIECES');

	/** Título de la pestaña de las visualizaciones. */
	public readonly VISUALIZATIONS_TEXT: string = LanguageManager.GetText('WEB_VISUALIZATIONS');

	//#endregion LANGUAGE TEXTS

	//#endregion PUBLIC CONSTANTS

	//#region PUBLIC PROPERTIES

	/** Pestaña abierta cuando el panel lleva la de visualizaciones. */
	public SelectedTab: BimModelVisualizationsPanelTab = BimModelVisualizationsPanelTab.VISUALIZATIONS;

	/** Pestañas del panel, con cuál está abierta y si se puede abrir. */
	public Tabs: BimModelVisualizationsPanelTabItem[] = [];

	//#endregion PUBLIC PROPERTIES

	//#region EMITTERS

	private emitAddClicked(): void {
		this.addClicked.emit();
	}

	private emitAddPanelClosed(): void {
		this.addPanelClosed.emit();
	}

	private emitChanged(): void {
		this.changed.emit();
	}

	private emitDeleted(): void {
		this.deleted.emit();
	}

	private emitLocateRequested(): void {
		this.locateRequested.emit();
	}

	private emitPieceSelected(pieceId: string): void {
		this.pieceSelected.emit(pieceId);
	}

	private emitTypeChosen(type: VisualizationPieceType): void {
		this.typeChosen.emit(type);
	}

	private emitVisualizationSelected(visualization: Visualization): void {
		this.visualizationSelected.emit(visualization);
	}

	//#endregion EMITTERS

	//#region ANGULAR LIFECYCLE

	public ngOnChanges(): void {
		// Sin lista de visualizaciones solo hay piezas; sin piezas que ver, se vuelve a la lista
		if (!this.ShowVisualizations) {
			this.SelectedTab = BimModelVisualizationsPanelTab.PIECES;
		} else if (!this.HasPieces) {
			this.SelectedTab = BimModelVisualizationsPanelTab.VISUALIZATIONS;
		} else {
			// El panel se queda en la pestaña que dejó el usuario
		}

		this.refreshTabs();
	}

	public ngOnDestroy(): void {
		this.addClicked.complete();
		this.addPanelClosed.complete();
		this.changed.complete();
		this.deleted.complete();
		this.locateRequested.complete();
		this.pieceSelected.complete();
		this.typeChosen.complete();
		this.visualizationSelected.complete();
	}

	//#endregion ANGULAR LIFECYCLE

	//#region SUBSCRIBERS

	public OnAddClicked(): void {
		this.emitAddClicked();
	}

	public OnAddPanelClosed(): void {
		this.emitAddPanelClosed();
	}

	public OnChanged(): void {
		this.emitChanged();
	}

	public OnDeleted(): void {
		this.emitDeleted();
	}

	public OnLocateRequested(): void {
		this.emitLocateRequested();
	}

	public OnPieceSelected(pieceId: string): void {
		this.emitPieceSelected(pieceId);
	}

	public OnTabSelected(tab: BimModelVisualizationsPanelTab): void {
		if (tab !== BimModelVisualizationsPanelTab.PIECES || this.HasPieces) {
			this.SelectedTab = tab;
			this.refreshTabs();
		} else {
			// Aún no hay piezas que ver: la pestaña de piezas no se abre
		}
	}

	public OnTypeChosen(type: VisualizationPieceType): void {
		this.emitTypeChosen(type);
	}

	public OnVisualizationSelected(visualization: Visualization): void {
		this.emitVisualizationSelected(visualization);
	}

	//#endregion SUBSCRIBERS

	//#region PRIVATE METHODS

	/** Deja calculadas las pestañas del panel: cuál está abierta y si se puede abrir. */
	private refreshTabs(): void {
		this.Tabs = [
			{
				Id: BimModelVisualizationsPanelTab.VISUALIZATIONS,
				IsDisabled: false,
				IsSelected: this.SelectedTab === BimModelVisualizationsPanelTab.VISUALIZATIONS,
				Text: this.VISUALIZATIONS_TEXT
			},
			{
				Id: BimModelVisualizationsPanelTab.PIECES,
				IsDisabled: !this.HasPieces,
				IsSelected: this.SelectedTab === BimModelVisualizationsPanelTab.PIECES,
				Text: this.PIECES_TEXT
			}
		];
	}

	//#endregion PRIVATE METHODS
}
