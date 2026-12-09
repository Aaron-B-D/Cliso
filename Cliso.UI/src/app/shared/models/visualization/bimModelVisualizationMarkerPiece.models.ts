import { BimViewerHit } from 'src/app/shared/components/bimViewer/models/bimViewerHit.models';
import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { ID_NUMERIC_UNDEFINED, STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import {
	VisualizationMarkerIcon,
	VisualizationMarkerLinkTarget,
	VisualizationMarkerTitlePosition,
	VisualizationPieceTooltip,
	VisualizationPieceType
} from 'src/app/shared/definitions/visualization.definitions';
import { Color } from 'src/app/shared/models/color/color.models';
import { BimModelPoint } from 'src/app/shared/models/visualization/bimModelPoint.models';
import { VisualizationPiece } from 'src/app/shared/models/visualization/visualizationPiece.models';
import { VisualizationPieceAppearance } from 'src/app/shared/models/visualization/visualizationPieceAppearance.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';

/** Pieza de marcador de una visualización: un icono de un color, con un título, en una coordenada del modelo BIM. */
export class BimModelVisualizationMarkerPiece extends VisualizationPiece {
	//#region PUBLIC CONSTANTS

	/** Longitud máxima de la descripción de un marcador. */
	public static readonly MAX_DESCRIPTION_LENGTH: number = 1000;

	/** Longitud máxima del enlace de un marcador. */
	public static readonly MAX_LINK_LENGTH: number = 2000;

	/** Tamaño máximo de un marcador. */
	public static readonly MAX_SIZE: number = 10;

	/** Tamaño mínimo de un marcador. */
	public static readonly MIN_SIZE: number = 0.1;

	//#endregion PUBLIC CONSTANTS

	//#region PRIVATE CONSTANTS

	/** Tamaño con el que se crea un marcador nuevo: el normal. */
	private static readonly _DEFAULT_SIZE: number = 1;

	//#endregion PRIVATE CONSTANTS

	//#region PUBLIC PROPERTIES

	/** Identificador local, dentro del modelo BIM, del elemento al que está anclado el marcador. Es `null` si está libre. */
	public AnchorId: number | null;

	/** Apariencia del marcador: el color del icono, su opacidad y si se ve a través del modelo. */
	public Appearance: VisualizationPieceAppearance;

	/** Descripción del marcador, que se muestra en su información emergente. */
	public Description: string = STRING_UNDEFINED;

	/** Indica si el marcador se atenúa mientras el ratón no está encima de él. */
	public DimWhenIdle: boolean = false;

	/** Indica si al pulsar el marcador se resalta el elemento al que está anclado. */
	public HighlightOnSelect: boolean = false;

	/** Icono del marcador. */
	public Icon: VisualizationMarkerIcon;

	/** Enlace asociado al marcador. Vacío si no tiene. */
	public Link: string = STRING_UNDEFINED;

	/** Dónde se abre el enlace. */
	public LinkTarget: VisualizationMarkerLinkTarget = VisualizationMarkerLinkTarget.NEW_WINDOW;

	/** Coordenada del modelo BIM donde está el marcador. */
	public Position: BimModelPoint;

	/** Tamaño del marcador, como factor del tamaño normal (1 es el normal). */
	public Size: number;

	/** Color del título. */
	public TextColor: Color = new Color('#FFFFFF');

	/** Dónde se escribe el título respecto al icono. */
	public TitlePosition: VisualizationMarkerTitlePosition = VisualizationMarkerTitlePosition.BELOW;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param id Identificador de la pieza.
	 * @param title Título del marcador.
	 * @param position Coordenada del modelo BIM donde está el marcador.
	 * @param appearance Apariencia del marcador: el color del icono, su opacidad y su visibilidad a través del modelo.
	 * @param icon Icono del marcador.
	 * @param size Tamaño del marcador, como factor del tamaño normal.
	 * @param anchorId Identificador local del elemento al que está anclado. Con `null` está libre.
	 */
	constructor(
		id: number,
		title: string,
		position: BimModelPoint,
		appearance: VisualizationPieceAppearance,
		icon: VisualizationMarkerIcon,
		size: number,
		anchorId: number | null
	) {
		super(id, VisualizationPieceType.MARKER, title);

		this.AnchorId = anchorId;
		this.Appearance = appearance;
		this.Icon = icon;
		this.Position = position;
		this.Size = size;
	}

	//#endregion CONSTRUCTOR

	//#region PUBLIC METHODS

	public GetFocusPoint(): BimViewerPoint | null {
		return new BimViewerPoint(this.Position.X, this.Position.Y, this.Position.Z);
	}

	public GetLabel(): string {
		return this.Title;
	}

	public GetTooltip(): VisualizationPieceTooltip | null {
		return { Description: this.Description, Link: this.Link, LinkTarget: this.LinkTarget, Title: this.Title };
	}

	public Move(point: BimViewerPoint, elementId: number): void {
		this.Position = new BimModelPoint(point.X, point.Y, point.Z);
		// Un marcador libre sigue libre; uno anclado se ancla al elemento donde se suelta
		this.AnchorId = CheckUtils.IsNull(this.AnchorId) ? null : elementId;
	}

	//#endregion PUBLIC METHODS

	//#region PUBLIC STATIC METHODS

	/**
	 * Crea un marcador nuevo colocado donde se ha hecho clic en el modelo, anclado al elemento que hay en ese punto.
	 * @param hit Lo alcanzado en el modelo con el clic.
	 * @param title Título del marcador.
	 * @returns El marcador.
	 */
	public static CreateAt(hit: BimViewerHit, title: string): BimModelVisualizationMarkerPiece {
		return new BimModelVisualizationMarkerPiece(
			ID_NUMERIC_UNDEFINED,
			title,
			new BimModelPoint(hit.Point.X, hit.Point.Y, hit.Point.Z),
			new VisualizationPieceAppearance(new Color(VisualizationPieceAppearance.DEFAULT_COLOR)),
			VisualizationMarkerIcon.PIN,
			BimModelVisualizationMarkerPiece._DEFAULT_SIZE,
			hit.LocalId
		);
	}

	/**
	 * Crea un marcador con los valores por defecto: sin guardar, en el origen, rojo, con el icono de chincheta, de tamaño normal,
	 * sin título y libre.
	 * @returns El marcador.
	 */
	public static CreateDefault(): BimModelVisualizationMarkerPiece {
		return new BimModelVisualizationMarkerPiece(
			ID_NUMERIC_UNDEFINED,
			STRING_UNDEFINED,
			new BimModelPoint(0, 0, 0),
			new VisualizationPieceAppearance(new Color(VisualizationPieceAppearance.DEFAULT_COLOR)),
			VisualizationMarkerIcon.PIN,
			BimModelVisualizationMarkerPiece._DEFAULT_SIZE,
			null
		);
	}

	//#endregion PUBLIC STATIC METHODS

	//#region PROTECTED METHODS

	protected createCopy(): BimModelVisualizationMarkerPiece {
		const copy: BimModelVisualizationMarkerPiece = new BimModelVisualizationMarkerPiece(
			this.Id,
			this.Title,
			this.Position.Clone(),
			this.Appearance.Clone(),
			this.Icon,
			this.Size,
			this.AnchorId
		);

		copy.Description = this.Description;
		copy.DimWhenIdle = this.DimWhenIdle;
		copy.HighlightOnSelect = this.HighlightOnSelect;
		copy.Link = this.Link;
		copy.LinkTarget = this.LinkTarget;
		copy.TextColor = new Color(this.TextColor.HexColor);
		copy.TitlePosition = this.TitlePosition;

		return copy;
	}

	//#endregion PROTECTED METHODS
}
