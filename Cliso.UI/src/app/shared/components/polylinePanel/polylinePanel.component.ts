import { ChangeDetectorRef, Component, EventEmitter, Input, OnChanges, OnDestroy, Output } from '@angular/core';
import { AbstractControlOptions, FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';

import { BimViewerHit } from 'src/app/shared/components/bimViewer/models/bimViewerHit.models';
import { IconName } from 'src/app/shared/definitions/icons.definitions';
import { NotificationLevel } from 'src/app/shared/definitions/notifications.definitions';
import { IVisualizationPieceEditorAccess, VisualizationPieceType } from 'src/app/shared/definitions/visualization.definitions';
import { CheckboxReadOnlyDirective } from 'src/app/shared/directives/checkboxReadOnly.directive';
import { ColorReadOnlyDirective } from 'src/app/shared/directives/colorReadOnly.directive';
import { ReadOnlyDirective } from 'src/app/shared/directives/readOnly.directive';
import { Color } from 'src/app/shared/models/color/color.models';
import { BimModelVisualizationPolylinePiece } from 'src/app/shared/models/visualization/bimModelVisualizationPolylinePiece.models';
import { BimModelNamedPoint } from 'src/app/shared/models/visualization/bimModelNamedPoint.models';
import { NotificationService } from 'src/app/shared/services/notification.service';
import { VisualizationPiece } from 'src/app/shared/models/visualization/visualizationPiece.models';
import { VisualizationPieceAppearance } from 'src/app/shared/models/visualization/visualizationPieceAppearance.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { IconsUtils } from 'src/app/shared/utils/icons.utils';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';
import { StringUtils } from 'src/app/shared/utils/string.utils';
import { PolylinePieceValidator } from 'src/app/validators/visualization/polylinePiece.validator';

/** Punto de la lista de la multilínea, con lo que la plantilla necesita ya calculado. */
type PolylinePointItem = {
	Index: number;
	IsMoveDownDisabled: boolean;
	IsMoveUpDisabled: boolean;
	IsSelected: boolean;
	Name: string;
};

/** Panel de detalle de una pieza de tipo multilínea: contenido, aspecto y sus puntos (añadir, ordenar, quitar y editar). */
@Component({
	selector: 'app-visualization-polyline-panel',
	imports: [
		FormsModule,
		MatButtonModule,
		MatFormFieldModule,
		MatInputModule,
		MatSlideToggleModule,
		MatTooltipModule,
		CheckboxReadOnlyDirective,
		ColorReadOnlyDirective,
		ReadOnlyDirective
	],
	templateUrl: './polylinePanel.component.html',
	styleUrl: './polylinePanel.component.scss'
})
export class VisualizationPolylinePanelComponent implements OnChanges, OnDestroy {
	//#region DECORATORS

	/** `true` si el usuario puede cambiar la multilínea. */
	@Input() public CanEdit: boolean = false;

	/** Se emite cuando se ha cambiado algún dato de la multilínea. */
	@Output() public changed: EventEmitter<void> = new EventEmitter<void>();

	/** Pieza seleccionada, de cualquier tipo. Este panel solo la muestra si es una multilínea. */
	@Input() public Piece: VisualizationPiece | null = null;

	/** Lo que este panel puede hacer con el modelo: pedir que los clics se entreguen para añadir puntos. */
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

	/** Longitud máxima de la descripción de la multilínea. */
	public readonly MAX_DESCRIPTION_LENGTH: number = 1000;

	/** Opacidad máxima en porcentaje. */
	public readonly MAX_OPACITY_PERCENT: number = VisualizationPieceAppearance.MAX_OPACITY_PERCENT;

	/** Longitud máxima del nombre de un punto. */
	public readonly MAX_POINT_NAME_LENGTH: number = BimModelNamedPoint.MAX_NAME_LENGTH;

	/** Longitud máxima del título. */
	public readonly MAX_TITLE_LENGTH: number = VisualizationPiece.MAX_TITLE_LENGTH;

	/** Grosor máximo de la línea, en píxeles. */
	public readonly MAX_WIDTH: number = 10;

	/** Opacidad mínima en porcentaje. */
	public readonly MIN_OPACITY_PERCENT: number = VisualizationPieceAppearance.MIN_OPACITY_PERCENT;

	/** Grosor mínimo de la línea, en píxeles. */
	public readonly MIN_WIDTH: number = 0.5;

	/** Cuánto cambia la opacidad (en porcentaje) con las flechas de la casilla. */
	public readonly OPACITY_STEP: number = 5;

	/** Cuánto cambia una coordenada con las flechas de su casilla. */
	public readonly POSITION_STEP: number = 0.1;

	/** Cuánto cambia el grosor con las flechas de la casilla. */
	public readonly WIDTH_STEP: number = 0.5;

	//#region LANGUAGE TEXTS

	/** Interruptor del modo de añadir puntos. */
	public readonly ADD_POINTS_TEXT: string = LanguageManager.GetText('VLP_ADD_POINTS');

	/** Explicación del modo de añadir puntos. */
	public readonly ADD_POINTS_TIP_TEXT: string = LanguageManager.GetText('VLP_ADD_POINTS_TIP');

	/** Etiqueta del color. */
	public readonly COLOR_TEXT: string = LanguageManager.GetText('VLP_COLOR');

	/** Botón que quita un punto. */
	public readonly DELETE_POINT_TEXT: string = LanguageManager.GetText('VLP_DELETE_POINT');

	/** Etiqueta de la descripción de la multilínea. */
	public readonly DESCRIPTION_TEXT: string = LanguageManager.GetText('VLP_DESCRIPTION');

	/** Botón que baja un punto. */
	public readonly MOVE_DOWN_TEXT: string = LanguageManager.GetText('VLP_MOVE_DOWN');

	/** Botón que sube un punto. */
	public readonly MOVE_UP_TEXT: string = LanguageManager.GetText('VLP_MOVE_UP');

	/** Texto cuando aún no hay puntos. */
	public readonly NO_POINTS_TEXT: string = LanguageManager.GetText('VLP_NO_POINTS');

	/** Etiqueta de la opacidad. */
	public readonly OPACITY_TEXT: string = LanguageManager.GetText('VLP_OPACITY');

	/** Etiqueta de la descripción de un punto. */
	public readonly POINT_DESCRIPTION_TEXT: string = LanguageManager.GetText('VLP_POINT_DESCRIPTION');

	/** Etiqueta del nombre de un punto. */
	public readonly POINT_NAME_TEXT: string = LanguageManager.GetText('VLP_POINT_NAME');

	/** Título de la sección de aspecto. */
	public readonly SECTION_APPEARANCE_TEXT: string = LanguageManager.GetText('VLP_SECTION_APPEARANCE');

	/** Título de la sección de contenido. */
	public readonly SECTION_CONTENT_TEXT: string = LanguageManager.GetText('VLP_SECTION_CONTENT');

	/** Título de la sección de puntos. */
	public readonly SECTION_POINTS_TEXT: string = LanguageManager.GetText('WEB_POINTS');

	/** Título del detalle del punto seleccionado. */
	public readonly SELECTED_POINT_TEXT: string = LanguageManager.GetText('VLP_SELECTED_POINT');

	/** Etiqueta del título. */
	public readonly TITLE_TEXT: string = LanguageManager.GetText('VLP_TITLE');

	/** Interruptor de ver la línea a través del modelo. */
	public readonly VISIBLE_THROUGH_MODEL_TEXT: string = LanguageManager.GetText('VLP_VISIBLE_THROUGH_MODEL');

	/** Etiqueta del grosor. */
	public readonly WIDTH_TEXT: string = LanguageManager.GetText('VLP_WIDTH');

	//#endregion LANGUAGE TEXTS

	//#endregion PUBLIC CONSTANTS

	//#region PRIVATE CONSTANTS

	/** Aviso de que se ha llegado al máximo de puntos, con el máximo en `{0}`. */
	private readonly _MAX_POINTS_TEXT: string = LanguageManager.GetText('VLP_MAX_POINTS');

	/** Nombre por defecto de un punto sin nombre propio, con su número en `{0}`. */
	private readonly _POINT_DEFAULT_NAME_TEXT: string = LanguageManager.GetText('VLP_POINT_DEFAULT_NAME');

	//#endregion PRIVATE CONSTANTS

	//#region PUBLIC PROPERTIES

	/** Icono del botón de quitar un punto. */
	public readonly DeleteIcon: string = IconsUtils.GetUrl(IconName.DELETE);

	/** Icono del botón de bajar un punto. */
	public readonly DownIcon: string = IconsUtils.GetUrl(IconName.ARROW_DOWNWARD);

	/** `true` si no hay ningún punto. */
	public HasNoPoints: boolean = true;

	/** `true` si el modo de añadir puntos está activado. */
	public IsPicking: boolean = false;

	/** `true` si los campos solo se pueden leer: el usuario no puede cambiar la pieza. */
	public IsReadOnly: boolean = true;

	/** Opacidad de la línea en porcentaje, de 0 a 100. */
	public OpacityPercent: number = this.MAX_OPACITY_PERCENT;

	/** Puntos para la lista. */
	public PointItems: PolylinePointItem[] = [];

	/** La pieza recibida como multilínea. Mientras no llegue una, es una vacía. */
	public Polyline: BimModelVisualizationPolylinePiece = BimModelVisualizationPolylinePiece.CreateEmpty('');

	/** Punto seleccionado en la lista. Es `null` si no hay ninguno. */
	public SelectedPoint: BimModelNamedPoint | null = null;

	/** Icono del botón de subir un punto. */
	public readonly UpIcon: string = IconsUtils.GetUrl(IconName.ARROW_UPWARD);

	/** Grosor que muestra la casilla. Se corrige al salir de ella si estaba fuera de rango. */
	public WidthValue: number = 0;

	//#endregion PUBLIC PROPERTIES

	//#region PRIVATE PROPERTIES

	/** Detector de cambios, para que una casilla enseñe el valor corregido aunque coincida con el que ya tenía el modelo. */
	private readonly _ChangeDetector: ChangeDetectorRef;

	/** Identificador local de la pieza con la que se trabaja, para saber si ha llegado otra. Es `null` si aún no hay ninguna. */
	private _CurrentPieceId: string | null = null;

	/** Avisa al usuario. */
	private readonly _Notification: NotificationService;

	/** Posición en la lista del punto seleccionado. Es -1 si no hay ninguno. */
	private _SelectedIndex: number = -1;

	//#endregion PRIVATE PROPERTIES

	//#region EMITTERS

	private emitChanged(): void {
		this.changed.emit();
	}

	//#endregion EMITTERS

	//#region CONSTRUCTOR

	/**
	 * @param changeDetector Detector de cambios del panel.
	 * @param notification Avisa al usuario.
	 */
	constructor(changeDetector: ChangeDetectorRef, notification: NotificationService) {
		this._ChangeDetector = changeDetector;
		this._Notification = notification;
	}

	//#endregion CONSTRUCTOR

	//#region ANGULAR LIFECYCLE

	public ngOnChanges(): void {
		if (CheckUtils.IsNull(this.Piece)) {
			// Aún no hay pieza: se queda la multilínea vacía
		} else if (this.Piece.Type === VisualizationPieceType.POLYLINE) {
			this.Polyline = this.Piece as BimModelVisualizationPolylinePiece;
		} else {
			console.warn(`VisualizationPolylinePanelComponent.ngOnChanges() => la pieza no es una multilínea: ${this.Piece.Type}`);
		}

		if (this._CurrentPieceId !== this.Polyline.LocalId) {
			// Es otra pieza: el modo de añadir puntos era de la anterior y no hay punto seleccionado
			this._CurrentPieceId = this.Polyline.LocalId;
			this._SelectedIndex = -1;
			this.setPicking(false);
		} else {
			// Sigue la misma pieza: se conserva lo que el usuario estaba haciendo
		}

		this.IsReadOnly = !this.CanEdit;

		if (!this.CanEdit) {
			this.setPicking(false);
		} else {
			// Con permiso de edición se puede seguir añadiendo puntos
		}

		this.OpacityPercent = Math.round(this.Polyline.Appearance.Opacity * this.MAX_OPACITY_PERCENT);
		this.WidthValue = this.Polyline.Width;
		this.refreshPoints();
	}

	public ngOnDestroy(): void {
		this.setPicking(false);
		this.changed.complete();
		this.PieceEditorAccess = null;
	}

	//#endregion ANGULAR LIFECYCLE

	//#region SUBSCRIBERS

	public OnAddPointsChanged(isOn: boolean): void {
		this.setPicking(isOn);
	}

	public OnColorChanged(color: string): void {
		this.Polyline.Appearance.Color = new Color(color);
		this.emitChanged();
	}

	public OnDeletePointClicked(index: number): void {
		this.Polyline.Points.splice(index, 1);
		this._SelectedIndex = -1;
		this.refreshPoints();
		this.emitChanged();
	}

	public OnDescriptionChanged(description: string): void {
		this.Polyline.Description = description;
		this.emitChanged();
	}

	public OnMovePointClicked(index: number, offset: number): void {
		const target: number = index + offset;

		if (target >= 0 && target < this.Polyline.Points.length) {
			const moved: BimModelNamedPoint = this.Polyline.Points[index];

			this.Polyline.Points[index] = this.Polyline.Points[target];
			this.Polyline.Points[target] = moved;

			// La selección acompaña al punto que se mueve
			if (this._SelectedIndex === index) {
				this._SelectedIndex = target;
			} else if (this._SelectedIndex === target) {
				this._SelectedIndex = index;
			} else {
				// El punto seleccionado no se ve afectado
			}

			this.refreshPoints();
			this.emitChanged();
		} else {
			// Está en un extremo de la lista: no hay hacia dónde moverlo
		}
	}

	public OnOpacityChanged(percent: number | null): void {
		if (!CheckUtils.IsNull(percent)) {
			// Una opacidad fuera de rango se deja en el límite más cercano. Primero se enseña lo escrito y luego lo corregido: si el
			// límite ya era el valor de antes, la casilla no se enteraría de que debe cambiar lo que muestra.
			this.OpacityPercent = percent;
			this._ChangeDetector.detectChanges();
			this.OpacityPercent = Math.min(this.MAX_OPACITY_PERCENT, Math.max(this.MIN_OPACITY_PERCENT, percent));
			this.Polyline.Appearance.Opacity = this.OpacityPercent / this.MAX_OPACITY_PERCENT;
			this.emitChanged();
		} else {
			// Casilla vacía: la línea conserva su opacidad
		}
	}

	public OnPointClicked(index: number): void {
		this._SelectedIndex = index;
		this.refreshPoints();
	}

	public OnPointDescriptionChanged(description: string): void {
		if (!CheckUtils.IsNull(this.SelectedPoint)) {
			this.SelectedPoint.Description = description;
			this.emitChanged();
		} else {
			// No hay punto seleccionado
		}
	}

	public OnPointNameChanged(name: string): void {
		if (!CheckUtils.IsNull(this.SelectedPoint)) {
			this.SelectedPoint.Name = name;
			this.refreshPoints();
			this.emitChanged();
		} else {
			// No hay punto seleccionado
		}
	}

	public OnTitleChanged(title: string): void {
		this.Polyline.Title = title;
		this.emitChanged();
	}

	public OnVisibleThroughModelChanged(isOn: boolean): void {
		this.Polyline.Appearance.VisibleThroughModel = isOn;
		this.emitChanged();
	}

	public OnWidthChanged(width: number | null): void {
		if (!CheckUtils.IsNull(width)) {
			// Un grosor fuera de rango se deja en el límite más cercano (primero se enseña lo escrito y luego lo corregido, como con
			// la opacidad)
			this.WidthValue = width;
			this._ChangeDetector.detectChanges();
			this.WidthValue = Math.min(this.MAX_WIDTH, Math.max(this.MIN_WIDTH, width));
			this.Polyline.Width = this.WidthValue;
			this.emitChanged();
		} else {
			// Casilla vacía: la línea conserva su grosor
		}
	}

	public OnXChanged(x: number | null): void {
		if (!CheckUtils.IsNull(x) && !CheckUtils.IsNull(this.SelectedPoint)) {
			this.SelectedPoint.X = x;
			this.emitChanged();
		} else {
			// Casilla vacía o sin punto seleccionado: no cambia nada
		}
	}

	public OnYChanged(y: number | null): void {
		if (!CheckUtils.IsNull(y) && !CheckUtils.IsNull(this.SelectedPoint)) {
			this.SelectedPoint.Y = y;
			this.emitChanged();
		} else {
			// Casilla vacía o sin punto seleccionado: no cambia nada
		}
	}

	public OnZChanged(z: number | null): void {
		if (!CheckUtils.IsNull(z) && !CheckUtils.IsNull(this.SelectedPoint)) {
			this.SelectedPoint.Z = z;
			this.emitChanged();
		} else {
			// Casilla vacía o sin punto seleccionado: no cambia nada
		}
	}

	//#endregion SUBSCRIBERS

	//#region PRIVATE METHODS

	/**
	 * Añade un punto al final de la línea, donde se ha hecho clic en el modelo, y lo deja seleccionado.
	 * @param hit Lo alcanzado en el modelo con el clic.
	 */
	private addPoint(hit: BimViewerHit): void {
		if (this.Polyline.Points.length < PolylinePieceValidator.MAX_POINTS) {
			this.Polyline.Points.push(new BimModelNamedPoint(hit.Point.X, hit.Point.Y, hit.Point.Z));
			this._SelectedIndex = this.Polyline.Points.length - 1;
			this.refreshPoints();
			this.emitChanged();
		} else {
			// Ya no caben más: se sale del modo de añadir puntos y se avisa
			this.setPicking(false);
			this._Notification.Send(
				StringUtils.Format(this._MAX_POINTS_TEXT, [String(PolylinePieceValidator.MAX_POINTS)]),
				NotificationLevel.WARNING
			);
		}
	}

	/**
	 * Devuelve el nombre con el que se muestra un punto: el suyo o, sin él, «Punto N».
	 * @param point Punto.
	 * @param index Posición del punto en la línea.
	 */
	private getPointName(point: BimModelNamedPoint, index: number): string {
		return CheckUtils.IsEmptyString(point.Name)
			? StringUtils.Format(this._POINT_DEFAULT_NAME_TEXT, [String(index + 1)])
			: point.Name;
	}

	/** Deja calculado lo que la plantilla necesita de los puntos: la lista y el punto seleccionado. */
	private refreshPoints(): void {
		const points: BimModelNamedPoint[] = this.Polyline.Points;

		if (this._SelectedIndex >= points.length) {
			this._SelectedIndex = -1;
		} else {
			// El punto seleccionado sigue existiendo
		}

		this.HasNoPoints = points.length === 0;
		this.SelectedPoint = this._SelectedIndex >= 0 ? points[this._SelectedIndex] : null;
		this.PointItems = points.map((point: BimModelNamedPoint, index: number): PolylinePointItem => ({
			Index: index,
			IsMoveDownDisabled: index >= points.length - 1,
			IsMoveUpDisabled: index <= 0,
			IsSelected: index === this._SelectedIndex,
			Name: this.getPointName(point, index)
		}));
	}

	/**
	 * Activa o desactiva el modo de añadir puntos, pidiéndoselo al espacio de trabajo.
	 * @param isOn `true` para activarlo.
	 */
	private setPicking(isOn: boolean): void {
		this.IsPicking = isOn && this.CanEdit;
		this.PieceEditorAccess?.SetPointPicking(this.IsPicking ? (hit: BimViewerHit): void => this.addPoint(hit) : null);
	}

	//#endregion PRIVATE METHODS
}
