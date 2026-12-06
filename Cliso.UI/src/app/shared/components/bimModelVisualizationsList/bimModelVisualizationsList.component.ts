import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output } from '@angular/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { EditorCardComponent } from 'src/app/shared/components/editorCard/editorCard.component';
import { ID_NUMERIC_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { VisualizationListItem } from 'src/app/shared/definitions/visualization.definitions';
import { Visualization } from 'src/app/shared/models/visualization/visualization.models';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';

/** Fila de la lista: la ficha de una visualización y si se están cargando sus piezas. */
type BimModelVisualizationsListRow = {
	IsLoading: boolean;
	Item: VisualizationListItem;
};

/** Grupo de la lista: su título y sus filas. */
type BimModelVisualizationsListGroup = {
	Rows: BimModelVisualizationsListRow[];
	Title: string;
};

/** Lista de las visualizaciones de un modelo en dos grupos, las propias y las que otros usuarios han compartido. Avisa de la que se pulsa. */
@Component({
	selector: 'app-bim-model-visualizations-list',
	imports: [EditorCardComponent, MatProgressBarModule],
	templateUrl: './bimModelVisualizationsList.component.html',
	styleUrl: './bimModelVisualizationsList.component.scss'
})
export class BimModelVisualizationsListComponent implements OnChanges, OnDestroy {
	//#region DECORATORS

	/** `true` mientras se cargan las visualizaciones. */
	@Input() public IsLoading: boolean = false;

	/** Identificador de la visualización cuyas piezas se están cargando. Sin definir si no se carga ninguna. */
	@Input() public LoadingId: number = ID_NUMERIC_UNDEFINED;

	/** Fichas de las visualizaciones del usuario conectado. */
	@Input() public Mine: VisualizationListItem[] = [];

	/** Se emite con la visualización cuya ficha se pulsa. */
	@Output() public selected: EventEmitter<Visualization> = new EventEmitter<Visualization>();

	/** Fichas de las visualizaciones que otros usuarios han compartido. */
	@Input() public Shared: VisualizationListItem[] = [];

	//#endregion DECORATORS

	//#region PUBLIC CONSTANTS

	//#region LANGUAGE TEXTS

	/** Texto mientras se cargan las visualizaciones. */
	public readonly LOADING_TEXT: string = LanguageManager.GetText('WEB_LOADING');

	/** Título del grupo de visualizaciones propias. */
	public readonly MINE_TEXT: string = LanguageManager.GetText('BMVL_MINE');

	/** Texto cuando no hay ninguna visualización. */
	public readonly NO_ITEMS_TEXT: string = LanguageManager.GetText('BMVL_NO_VISUALIZATIONS');

	/** Título del grupo de visualizaciones compartidas por otros usuarios. */
	public readonly SHARED_TEXT: string = LanguageManager.GetText('BMVL_SHARED');

	//#endregion LANGUAGE TEXTS

	//#endregion PUBLIC CONSTANTS

	//#region PUBLIC PROPERTIES

	/** Grupos con visualizaciones que mostrar: los vacíos no aparecen. */
	public Groups: BimModelVisualizationsListGroup[] = [];

	/** `true` si hay alguna visualización que mostrar. */
	public HasItems: boolean = false;

	//#endregion PUBLIC PROPERTIES

	//#region EMITTERS

	private emitSelected(visualization: Visualization): void {
		this.selected.emit(visualization);
	}

	//#endregion EMITTERS

	//#region ANGULAR LIFECYCLE

	public ngOnChanges(): void {
		const groups: BimModelVisualizationsListGroup[] = [
			{ Rows: this.createRows(this.Mine), Title: this.MINE_TEXT },
			{ Rows: this.createRows(this.Shared), Title: this.SHARED_TEXT }
		];

		this.Groups = groups.filter((group: BimModelVisualizationsListGroup): boolean => group.Rows.length > 0);
		this.HasItems = this.Groups.length > 0;
	}

	public ngOnDestroy(): void {
		this.selected.complete();
	}

	//#endregion ANGULAR LIFECYCLE

	//#region SUBSCRIBERS

	public OnVisualizationClicked(visualization: Visualization): void {
		this.emitSelected(visualization);
	}

	//#endregion SUBSCRIBERS

	//#region PRIVATE METHODS

	/**
	 * Crea las filas de un grupo, marcando la de la visualización cuyas piezas se están cargando.
	 * @param items Fichas del grupo.
	 */
	private createRows(items: VisualizationListItem[]): BimModelVisualizationsListRow[] {
		return items.map((item: VisualizationListItem): BimModelVisualizationsListRow => ({
			IsLoading: item.Visualization.Id === this.LoadingId,
			Item: item
		}));
	}

	//#endregion PRIVATE METHODS
}
