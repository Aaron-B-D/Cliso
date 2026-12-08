import { ChangeDetectorRef, Component, EventEmitter, Input, OnChanges, OnDestroy, Output } from '@angular/core';
import { AbstractControlOptions, FormsModule } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';

import { BimViewerElement } from 'src/app/shared/components/bimViewer/models/bimViewerElement.models';
import { STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import {
	IVisualizationPieceEditorAccess,
	VisualizationMarkerIcon,
	VisualizationMarkerLinkTarget,
	VisualizationMarkerTitlePosition,
	VisualizationPieceType
} from 'src/app/shared/definitions/visualization.definitions';
import { CheckboxReadOnlyDirective } from 'src/app/shared/directives/checkboxReadOnly.directive';
import { ColorReadOnlyDirective } from 'src/app/shared/directives/colorReadOnly.directive';
import { ReadOnlyDirective } from 'src/app/shared/directives/readOnly.directive';
import { SelectReadOnlyDirective } from 'src/app/shared/directives/selectReadOnly.directive';
import { Color } from 'src/app/shared/models/color/color.models';
import { BimModelPoint } from 'src/app/shared/models/visualization/bimModelPoint.models';
import { BimModelVisualizationMarkerPiece } from 'src/app/shared/models/visualization/bimModelVisualizationMarkerPiece.models';
import { VisualizationPiece } from 'src/app/shared/models/visualization/visualizationPiece.models';
import { VisualizationPieceAppearance } from 'src/app/shared/models/visualization/visualizationPieceAppearance.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';

/** Opción del desplegable de anclaje: un elemento del modelo con su texto ya preparado. */
type MarkerAnchorOption = {
	Id: number;
	Text: string;
};

/** Opción del desplegable de iconos. */
type MarkerIconOption = {
	Text: string;
	Value: VisualizationMarkerIcon;
};

/** Opción del desplegable de destino del enlace. */
type MarkerLinkTargetOption = {
	Text: string;
	Value: VisualizationMarkerLinkTarget;
};

/** Opción del desplegable de posición del título. */
type MarkerTitlePositionOption = {
	Text: string;
	Value: VisualizationMarkerTitlePosition;
};

/** Panel de detalle de una pieza de tipo marcador: contenido, aspecto, comportamiento, coordenadas y anclaje a un elemento del modelo. */
@Component({
	selector: 'app-visualization-marker-panel',
	imports: [
		FormsModule,
		MatAutocompleteModule,
		MatButtonModule,
		MatFormFieldModule,
		MatInputModule,
		MatSelectModule,
		MatSlideToggleModule,
		MatTooltipModule,
		CheckboxReadOnlyDirective,
		ColorReadOnlyDirective,
		ReadOnlyDirective,
		SelectReadOnlyDirective
	],
	templateUrl: './markerPanel.component.html',
	styleUrl: './markerPanel.component.scss'
})
export class VisualizationMarkerPanelComponent implements OnChanges, OnDestroy {
	//#region DECORATORS

	/** `true` si el usuario puede cambiar el marcador. */
	@Input() public CanEdit: boolean = false;

	/** Se emite cuando se ha cambiado algún dato del marcador. */
	@Output() public changed: EventEmitter<void> = new EventEmitter<void>();

	/** Pieza seleccionada, de cualquier tipo. Este panel solo la muestra si es un marcador. */
	@Input() public Piece: VisualizationPiece | null = null;

	/** Lo que este panel puede hacer con el modelo y con la pieza seleccionada: pedir sus elementos y anclarla a uno. */
	@Input() public PieceEditorAccess: IVisualizationPieceEditorAccess | null = null;

	//#endregion DECORATORS

	//#region PUBLIC CONSTANTS

	/** Etiqueta de la coordenada X. */
	public readonly AXIS_X: string = 'X';

	/** Etiqueta de la coordenada Y. */
	public readonly AXIS_Y: string = 'Y';

	/** Etiqueta de la coordenada Z. */
	public readonly AXIS_Z: string = 'Z';

	/** Opciones de los campos cuyo valor se toma al salir del campo, no a cada tecla, para no cambiarlo mientras se escribe. */
	public readonly BLUR_OPTIONS: AbstractControlOptions = { updateOn: 'blur' };

	/** Longitud máxima de la descripción. */
	public readonly MAX_DESCRIPTION_LENGTH: number = 1000;

	/** Longitud máxima del enlace. */
	public readonly MAX_LINK_LENGTH: number = 2000;

	/** Opacidad máxima en porcentaje. */
	public readonly MAX_OPACITY_PERCENT: number = VisualizationPieceAppearance.MAX_OPACITY_PERCENT;

	/** Tamaño máximo de un marcador. */
	public readonly MAX_SIZE: number = 10;

	/** Longitud máxima del título. */
	public readonly MAX_TITLE_LENGTH: number = VisualizationPiece.MAX_TITLE_LENGTH;

	/** Opacidad mínima en porcentaje. */
	public readonly MIN_OPACITY_PERCENT: number = VisualizationPieceAppearance.MIN_OPACITY_PERCENT;

	/** Tamaño mínimo de un marcador. */
	public readonly MIN_SIZE: number = 0.1;

	/** Cuánto cambia la opacidad (en porcentaje) con las flechas de la casilla. */
	public readonly OPACITY_STEP: number = 5;

	/** Cuánto cambia una coordenada con las flechas de su casilla. */
	public readonly POSITION_STEP: number = 0.1;

	/** Cuánto cambia el tamaño con las flechas de la casilla. */
	public readonly SIZE_STEP: number = 0.1;

	//#region LANGUAGE TEXTS

	/** Etiqueta del elemento del modelo al que se ancla el marcador. */
	public readonly ANCHOR_TEXT: string = LanguageManager.GetText('VMP_ANCHOR');

	/** Etiqueta del color. */
	public readonly COLOR_TEXT: string = LanguageManager.GetText('VMP_COLOR');

	/** Etiqueta de la descripción. */
	public readonly DESCRIPTION_TEXT: string = LanguageManager.GetText('VMP_DESCRIPTION');

	/** Interruptor de atenuar el marcador en reposo. */
	public readonly DIM_WHEN_IDLE_TEXT: string = LanguageManager.GetText('VMP_DIM_WHEN_IDLE');

	/** Interruptor de resaltar el elemento anclado. */
	public readonly HIGHLIGHT_ON_SELECT_TEXT: string = LanguageManager.GetText('VMP_HIGHLIGHT_ON_SELECT');

	/** Etiqueta del icono. */
	public readonly ICON_TEXT: string = LanguageManager.GetText('VMP_ICON');

	/** Etiqueta del destino del enlace. */
	public readonly LINK_TARGET_TEXT: string = LanguageManager.GetText('VMP_LINK_TARGET');

	/** Etiqueta del enlace. */
	public readonly LINK_TEXT: string = LanguageManager.GetText('VMP_LINK');

	/** Texto del desplegable de anclaje mientras se cargan los elementos. */
	public readonly LOADING_TEXT: string = LanguageManager.GetText('WEB_LOADING');

	/** Texto del desplegable de anclaje cuando ningún elemento coincide con lo escrito. */
	public readonly NO_RESULTS_TEXT: string = LanguageManager.GetText('VMP_NO_RESULTS');

	/** Etiqueta de la opacidad. */
	public readonly OPACITY_TEXT: string = LanguageManager.GetText('VMP_OPACITY');

	/** Botón que quita el anclaje. */
	public readonly RELEASE_TEXT: string = LanguageManager.GetText('VMP_RELEASE');

	/** Título de la sección de aspecto. */
	public readonly SECTION_APPEARANCE_TEXT: string = LanguageManager.GetText('VMP_SECTION_APPEARANCE');

	/** Título de la sección de comportamiento. */
	public readonly SECTION_BEHAVIOR_TEXT: string = LanguageManager.GetText('VMP_SECTION_BEHAVIOR');

	/** Título de la sección de contenido. */
	public readonly SECTION_CONTENT_TEXT: string = LanguageManager.GetText('VMP_SECTION_CONTENT');

	/** Título de la sección de posición y anclaje. */
	public readonly SECTION_POSITION_TEXT: string = LanguageManager.GetText('VMP_SECTION_POSITION');

	/** Etiqueta del tamaño. */
	public readonly SIZE_TEXT: string = LanguageManager.GetText('VMP_SIZE');

	/** Etiqueta del color del título. */
	public readonly TEXT_COLOR_TEXT: string = LanguageManager.GetText('VMP_TEXT_COLOR');

	/** Etiqueta de la posición del título. */
	public readonly TITLE_POSITION_TEXT: string = LanguageManager.GetText('VMP_TITLE_POSITION');

	/** Etiqueta del título. */
	public readonly TITLE_TEXT: string = LanguageManager.GetText('VMP_TITLE');

	/** Interruptor de ver el marcador a través del modelo. */
	public readonly VISIBLE_THROUGH_MODEL_TEXT: string = LanguageManager.GetText('VMP_VISIBLE_THROUGH_MODEL');

	//#endregion LANGUAGE TEXTS

	//#endregion PUBLIC CONSTANTS

	//#region PRIVATE CONSTANTS

	/** Máximo de elementos que se ofrecen a la vez en el desplegable de anclaje. */
	private readonly _MAX_ANCHOR_OPTIONS: number = 50;

	//#region LANGUAGE TEXTS

	/** Nombre del icono de comprobación. */
	private readonly _ICON_CHECK_TEXT: string = LanguageManager.GetText('VMP_ICON_CHECK');

	/** Nombre del icono de bandera. */
	private readonly _ICON_FLAG_TEXT: string = LanguageManager.GetText('VMP_ICON_FLAG');

	/** Nombre del icono de información. */
	private readonly _ICON_INFO_TEXT: string = LanguageManager.GetText('VMP_ICON_INFO');

	/** Nombre del icono de chincheta. */
	private readonly _ICON_PIN_TEXT: string = LanguageManager.GetText('VMP_ICON_PIN');

	/** Nombre del icono de aviso. */
	private readonly _ICON_WARNING_TEXT: string = LanguageManager.GetText('VMP_ICON_WARNING');

	/** Opción de abrir el enlace en la pestaña actual. */
	private readonly _LINK_TARGET_CURRENT_TAB_TEXT: string = LanguageManager.GetText('VMP_LINK_TARGET_CURRENT_TAB');

	/** Opción de abrir el enlace en una ventana nueva. */
	private readonly _LINK_TARGET_NEW_WINDOW_TEXT: string = LanguageManager.GetText('VMP_LINK_TARGET_NEW_WINDOW');

	/** Opción de poner el título encima del icono. */
	private readonly _TITLE_POSITION_ABOVE_TEXT: string = LanguageManager.GetText('VMP_TITLE_POSITION_ABOVE');

	/** Opción de poner el título debajo del icono. */
	private readonly _TITLE_POSITION_BELOW_TEXT: string = LanguageManager.GetText('VMP_TITLE_POSITION_BELOW');

	/** Opción de no poner título. */
	private readonly _TITLE_POSITION_HIDDEN_TEXT: string = LanguageManager.GetText('VMP_TITLE_POSITION_HIDDEN');

	/** Opción de poner el título a la derecha del icono. */
	private readonly _TITLE_POSITION_RIGHT_TEXT: string = LanguageManager.GetText('VMP_TITLE_POSITION_RIGHT');

	//#endregion LANGUAGE TEXTS

	//#endregion PRIVATE CONSTANTS

	//#region PUBLIC PROPERTIES

	/** Elementos que se ofrecen en el desplegable de anclaje, filtrados por lo escrito. */
	public AnchorOptions: MarkerAnchorOption[] = [];

	/** Elemento al que está anclado el marcador, escrito como `nombre · id`. Vacío si está libre. */
	public AnchorText: string = STRING_UNDEFINED;

	/** `true` si se puede soltar el marcador del elemento: se puede editar y está anclado. */
	public CanRelease: boolean = false;

	/** Iconos entre los que se elige. */
	public IconOptions: MarkerIconOption[] = [];

	/** `true` si no se puede cambiar el resaltado del elemento porque el marcador está libre (no hay elemento que resaltar). */
	public IsHighlightDisabled: boolean = true;

	/** `true` si no se puede cambiar el destino del enlace: no se puede editar o el marcador no tiene enlace. */
	public IsLinkTargetDisabled: boolean = true;

	/** `true` mientras se piden los elementos del modelo para el desplegable de anclaje. */
	public IsLoadingElements: boolean = false;

	/** `true` si los campos solo se pueden leer: el usuario no puede cambiar la pieza. */
	public IsReadOnly: boolean = true;

	/** Destinos del enlace entre los que se elige. */
	public LinkTargetOptions: MarkerLinkTargetOption[] = [];

	/** La pieza recibida como marcador. Mientras no llegue un marcador, es uno vacío. */
	public Marker: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateDefault();

	/** Opacidad del marcador en porcentaje, de 0 a 100. */
	public OpacityPercent: number = this.MAX_OPACITY_PERCENT;

	/** Posiciones del título entre las que se elige. */
	public TitlePositionOptions: MarkerTitlePositionOption[] = [];

	//#endregion PUBLIC PROPERTIES

	//#region PRIVATE PROPERTIES

	/** Detector de cambios, para que una casilla enseñe el valor corregido aunque coincida con el que ya tenía el modelo. */
	private readonly _ChangeDetector: ChangeDetectorRef;

	/** Texto escrito en el desplegable de anclaje para filtrar los elementos, en minúsculas. */
	private _AnchorFilter: string = STRING_UNDEFINED;

	/** Elementos del modelo entre los que se puede anclar el marcador. Vacío hasta que se piden. */
	private _Elements: BimViewerElement[] = [];

	//#endregion PRIVATE PROPERTIES

	//#region CONSTRUCTOR

	constructor(changeDetector: ChangeDetectorRef) {
		this._ChangeDetector = changeDetector;
		this.IconOptions = [
			{ Text: this._ICON_CHECK_TEXT, Value: VisualizationMarkerIcon.CHECK },
			{ Text: this._ICON_FLAG_TEXT, Value: VisualizationMarkerIcon.FLAG },
			{ Text: this._ICON_INFO_TEXT, Value: VisualizationMarkerIcon.INFO },
			{ Text: this._ICON_PIN_TEXT, Value: VisualizationMarkerIcon.PIN },
			{ Text: this._ICON_WARNING_TEXT, Value: VisualizationMarkerIcon.WARNING }
		];
		this.LinkTargetOptions = [
			{ Text: this._LINK_TARGET_CURRENT_TAB_TEXT, Value: VisualizationMarkerLinkTarget.CURRENT_TAB },
			{ Text: this._LINK_TARGET_NEW_WINDOW_TEXT, Value: VisualizationMarkerLinkTarget.NEW_WINDOW }
		];
		this.TitlePositionOptions = [
			{ Text: this._TITLE_POSITION_ABOVE_TEXT, Value: VisualizationMarkerTitlePosition.ABOVE },
			{ Text: this._TITLE_POSITION_BELOW_TEXT, Value: VisualizationMarkerTitlePosition.BELOW },
			{ Text: this._TITLE_POSITION_RIGHT_TEXT, Value: VisualizationMarkerTitlePosition.RIGHT },
			{ Text: this._TITLE_POSITION_HIDDEN_TEXT, Value: VisualizationMarkerTitlePosition.HIDDEN }
		];
	}

	//#endregion CONSTRUCTOR

	//#region EMITTERS

	private emitChanged(): void {
		this.changed.emit();
	}

	//#endregion EMITTERS

	//#region ANGULAR LIFECYCLE

	public ngOnChanges(): void {
		if (CheckUtils.IsNull(this.Piece)) {
			// Aún no hay pieza: se queda el marcador vacío
		} else if (this.Piece.Type === VisualizationPieceType.MARKER) {
			this.Marker = this.Piece as BimModelVisualizationMarkerPiece;
		} else {
			console.warn(`VisualizationMarkerPanelComponent.ngOnChanges() => la pieza no es un marcador: ${this.Piece.Type}`);
		}

		if (!CheckUtils.IsNull(this.PieceEditorAccess)) {
			this._Elements = this.PieceEditorAccess.GetLoadedModelElements();
		} else {
			this._Elements = [];
		}

		this._AnchorFilter = STRING_UNDEFINED;
		this.IsReadOnly = !this.CanEdit;
		this.refreshLinkTarget();
		this.OpacityPercent = Math.round(this.Marker.Appearance.Opacity * this.MAX_OPACITY_PERCENT);
		this.refreshAnchor();
	}

	public ngOnDestroy(): void {
		this.changed.complete();
		this.PieceEditorAccess = null;
	}

	//#endregion ANGULAR LIFECYCLE

	//#region SUBSCRIBERS

	public async OnAnchorFocused(): Promise<void> {
		const access: IVisualizationPieceEditorAccess | null = this.PieceEditorAccess;

		// Los elementos del modelo solo se piden cuando el usuario va a elegir uno
		if (!CheckUtils.IsNull(access) && this._Elements.length === 0 && !this.IsLoadingElements) {
			this.IsLoadingElements = true;

			try {
				this._Elements = await access.GetModelElements();
				this.refreshAnchor();
			} finally {
				this.IsLoadingElements = false;
			}
		} else {
			// Ya están cargados, se están cargando o no hay modelo
		}
	}

	public async OnAnchorSelected(text: string): Promise<void> {
		const option: MarkerAnchorOption | undefined = this.AnchorOptions.find(
			(item: MarkerAnchorOption): boolean => item.Text === text
		);

		if (!CheckUtils.IsUndefined(option)) {
			this.Marker.AnchorId = option.Id;
			this._AnchorFilter = STRING_UNDEFINED;
			this.refreshAnchor();
			this.emitChanged();

			if (!CheckUtils.IsNull(this.PieceEditorAccess)) {
				// El visor recoloca el marcador en el elemento
				await this.PieceEditorAccess.AnchorSelectedPiece(option.Id);
			} else {
				// Sin acceso al visor no hay nada que recolocar
			}
		} else {
			// La opción ya no está en la lista: no hay elemento al que anclar
		}
	}

	public OnAnchorTextChanged(text: string): void {
		// Al elegir un elemento, el desplegable escribe su texto: no es un filtro
		this._AnchorFilter = text === this.AnchorText ? STRING_UNDEFINED : text.trim().toLowerCase();
		this.refreshAnchorOptions();
	}

	public OnColorChanged(color: string): void {
		this.Marker.Appearance.Color = new Color(color);
		this.emitChanged();
	}

	public OnDescriptionChanged(description: string): void {
		this.Marker.Description = description;
		this.emitChanged();
	}

	public OnDimWhenIdleChanged(isOn: boolean): void {
		this.Marker.DimWhenIdle = isOn;
		this.emitChanged();
	}

	public OnHighlightOnSelectChanged(isOn: boolean): void {
		this.Marker.HighlightOnSelect = isOn;
		this.emitChanged();
	}

	public OnIconChanged(icon: VisualizationMarkerIcon): void {
		this.Marker.Icon = icon;
		this.emitChanged();
	}

	public OnLinkChanged(link: string): void {
		// El API solo admite enlaces que empiecen por `http://` o `https://` y sin espacios: se completa lo que falte
		let normalized: string = link.trim().replace(/\s+/g, '%20');

		if (!CheckUtils.IsEmptyString(normalized) && !normalized.startsWith('http://') && !normalized.startsWith('https://')) {
			normalized = `https://${normalized}`;
		} else {
			// Está vacío o ya empieza por un esquema admitido
		}

		if (normalized === 'http://' || normalized === 'https://') {
			// Solo se ha escrito el esquema: sin dirección no hay enlace
			normalized = STRING_UNDEFINED;
		} else {
			// Hay una dirección tras el esquema, o está vacío
		}

		this.Marker.Link = normalized;
		this.refreshLinkTarget();
		this.emitChanged();
	}

	public OnLinkTargetChanged(target: VisualizationMarkerLinkTarget): void {
		this.Marker.LinkTarget = target;
		this.emitChanged();
	}

	public OnOpacityChanged(percent: number | null): void {
		if (!CheckUtils.IsNull(percent)) {
			// Una opacidad fuera de rango se deja en el límite más cercano. Primero se enseña lo escrito y luego lo corregido: si el
			// límite ya era el valor de antes, la casilla no se enteraría de que debe cambiar lo que muestra.
			this.OpacityPercent = percent;
			this._ChangeDetector.detectChanges();
			this.OpacityPercent = Math.min(this.MAX_OPACITY_PERCENT, Math.max(this.MIN_OPACITY_PERCENT, percent));
			this.Marker.Appearance.Opacity = this.OpacityPercent / this.MAX_OPACITY_PERCENT;
			this.emitChanged();
		} else {
			// Casilla vacía: el marcador conserva su opacidad
		}
	}

	public OnReleaseClicked(): void {
		this.Marker.AnchorId = null;
		this._AnchorFilter = STRING_UNDEFINED;
		this.refreshAnchor();
		this.emitChanged();
	}

	public OnSizeChanged(size: number | null): void {
		if (!CheckUtils.IsNull(size)) {
			// Un tamaño fuera de rango se deja en el límite más cercano
			this.Marker.Size = Math.min(this.MAX_SIZE, Math.max(this.MIN_SIZE, size));
			this.emitChanged();
		} else {
			// Casilla vacía: el marcador conserva su tamaño
		}
	}

	public OnTextColorChanged(color: string): void {
		this.Marker.TextColor = new Color(color);
		this.emitChanged();
	}

	public OnTitleChanged(title: string): void {
		this.Marker.Title = title;
		this.emitChanged();
	}

	public OnTitlePositionChanged(position: VisualizationMarkerTitlePosition): void {
		this.Marker.TitlePosition = position;
		this.emitChanged();
	}

	public OnVisibleThroughModelChanged(isOn: boolean): void {
		this.Marker.Appearance.VisibleThroughModel = isOn;
		this.emitChanged();
	}

	public OnXChanged(x: number | null): void {
		if (!CheckUtils.IsNull(x)) {
			this.setPosition(x, this.Marker.Position.Y, this.Marker.Position.Z);
		} else {
			// Casilla vacía: el marcador conserva su coordenada
		}
	}

	public OnYChanged(y: number | null): void {
		if (!CheckUtils.IsNull(y)) {
			this.setPosition(this.Marker.Position.X, y, this.Marker.Position.Z);
		} else {
			// Casilla vacía: el marcador conserva su coordenada
		}
	}

	public OnZChanged(z: number | null): void {
		if (!CheckUtils.IsNull(z)) {
			this.setPosition(this.Marker.Position.X, this.Marker.Position.Y, z);
		} else {
			// Casilla vacía: el marcador conserva su coordenada
		}
	}

	//#endregion SUBSCRIBERS

	//#region PRIVATE METHODS

	/**
	 * Escribe un elemento del modelo como `nombre · id`; sin nombre, usa su categoría.
	 * @param element Elemento del modelo.
	 */
	private getElementText(element: BimViewerElement): string {
		const name: string = CheckUtils.IsEmptyString(element.Name) ? element.Category : element.Name;

		return CheckUtils.IsEmptyString(name) ? `#${element.LocalId}` : `${name} · ${element.LocalId}`;
	}

	/** Deja calculado el texto del elemento al que está anclado el marcador y los elementos que se ofrecen para anclarlo. */
	private refreshAnchor(): void {
		const anchorId: number | null = this.Marker.AnchorId;

		const isAnchored: boolean = !CheckUtils.IsNull(anchorId);

		this.CanRelease = this.CanEdit && isAnchored;
		this.IsHighlightDisabled = !isAnchored;

		if (CheckUtils.IsNull(anchorId)) {
			this.AnchorText = STRING_UNDEFINED;
		} else {
			const anchor: BimViewerElement | undefined = this._Elements.find(
				(item: BimViewerElement): boolean => item.LocalId === anchorId
			);

			this.AnchorText = CheckUtils.IsUndefined(anchor) ? `#${anchorId}` : this.getElementText(anchor);
		}

		this.refreshAnchorOptions();
	}

	/** Filtra los elementos del modelo por lo escrito en el desplegable de anclaje y se queda con las primeras. */
	private refreshAnchorOptions(): void {
		const filter: string = this._AnchorFilter;

		this.AnchorOptions = this._Elements
			.filter(
				(item: BimViewerElement): boolean =>
					CheckUtils.IsEmptyString(filter) || this.getElementText(item).toLowerCase().includes(filter)
			)
			.slice(0, this._MAX_ANCHOR_OPTIONS)
			.map((item: BimViewerElement): MarkerAnchorOption => ({ Id: item.LocalId, Text: this.getElementText(item) }));
	}

	/** Deja calculado si se puede elegir el destino del enlace: solo si se puede editar y hay enlace. */
	private refreshLinkTarget(): void {
		this.IsLinkTargetDisabled = !this.CanEdit || CheckUtils.IsEmptyString(this.Marker.Link);
	}

	/**
	 * Cambia la posición del marcador.
	 * @param x Nueva coordenada X.
	 * @param y Nueva coordenada Y.
	 * @param z Nueva coordenada Z.
	 */
	private setPosition(x: number, y: number, z: number): void {
		this.Marker.Position = new BimModelPoint(x, y, z);
		this.emitChanged();
	}

	//#endregion PRIVATE METHODS
}
