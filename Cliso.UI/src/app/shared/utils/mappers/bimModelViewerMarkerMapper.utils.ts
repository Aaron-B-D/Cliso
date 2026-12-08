import {
	BimViewerMarkerIcon,
	BimViewerMarkerLabelPosition,
	BimViewerMarkerLinkTarget
} from 'src/app/shared/components/bimViewer/bimViewer.definitions';
import { BimViewerMarker } from 'src/app/shared/components/bimViewer/models/bimViewerMarker.models';
import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import {
	VisualizationMarkerIcon,
	VisualizationMarkerLinkTarget,
	VisualizationMarkerTitlePosition
} from 'src/app/shared/definitions/visualization.definitions';
import { BimModelVisualizationMarkerPiece } from 'src/app/shared/models/visualization/bimModelVisualizationMarkerPiece.models';
import { BimModelViewerMapper } from 'src/app/shared/utils/mappers/bimModelViewerMapper.utils';

/** Traduce una pieza de marcador de una visualización al marcador que pinta el visor 3D, con sus enumerados y colores. */
export class BimModelViewerMarkerMapper {
	//#region PUBLIC STATIC METHODS

	/**
	 * Traduce el icono de una pieza de marcador al del visor.
	 * @param icon Icono de la pieza.
	 * @returns El icono del visor. Uno desconocido se pinta como chincheta.
	 */
	public static ToViewerIcon(icon: VisualizationMarkerIcon): BimViewerMarkerIcon {
		let result: BimViewerMarkerIcon = BimViewerMarkerIcon.PIN;

		switch (icon) {
			case VisualizationMarkerIcon.CHECK:
				result = BimViewerMarkerIcon.CHECK;
				break;
			case VisualizationMarkerIcon.FLAG:
				result = BimViewerMarkerIcon.FLAG;
				break;
			case VisualizationMarkerIcon.INFO:
				result = BimViewerMarkerIcon.INFO;
				break;
			case VisualizationMarkerIcon.PIN:
				result = BimViewerMarkerIcon.PIN;
				break;
			case VisualizationMarkerIcon.WARNING:
				result = BimViewerMarkerIcon.WARNING;
				break;
			default:
				console.warn(`BimModelViewerMarkerMapper.ToViewerIcon() => icono desconocido: ${icon}`);
				break;
		}

		return result;
	}

	/**
	 * Traduce la posición del título de una pieza de marcador a la del visor.
	 * @param position Posición del título de la pieza.
	 * @returns La posición del visor. Una desconocida se pinta debajo del icono.
	 */
	public static ToViewerLabelPosition(position: VisualizationMarkerTitlePosition): BimViewerMarkerLabelPosition {
		let result: BimViewerMarkerLabelPosition = BimViewerMarkerLabelPosition.BELOW;

		switch (position) {
			case VisualizationMarkerTitlePosition.ABOVE:
				result = BimViewerMarkerLabelPosition.ABOVE;
				break;
			case VisualizationMarkerTitlePosition.BELOW:
				result = BimViewerMarkerLabelPosition.BELOW;
				break;
			case VisualizationMarkerTitlePosition.HIDDEN:
				result = BimViewerMarkerLabelPosition.HIDDEN;
				break;
			case VisualizationMarkerTitlePosition.RIGHT:
				result = BimViewerMarkerLabelPosition.RIGHT;
				break;
			default:
				console.warn(`BimModelViewerMarkerMapper.ToViewerLabelPosition() => posición desconocida: ${position}`);
				break;
		}

		return result;
	}

	/**
	 * Traduce el destino del enlace de una pieza de marcador al del visor.
	 * @param target Destino del enlace de la pieza.
	 * @returns El destino del visor. Uno desconocido abre una ventana nueva.
	 */
	public static ToViewerLinkTarget(target: VisualizationMarkerLinkTarget): BimViewerMarkerLinkTarget {
		let result: BimViewerMarkerLinkTarget = BimViewerMarkerLinkTarget.NEW_WINDOW;

		switch (target) {
			case VisualizationMarkerLinkTarget.CURRENT_TAB:
				result = BimViewerMarkerLinkTarget.CURRENT_TAB;
				break;
			case VisualizationMarkerLinkTarget.NEW_WINDOW:
				result = BimViewerMarkerLinkTarget.NEW_WINDOW;
				break;
			default:
				console.warn(`BimModelViewerMarkerMapper.ToViewerLinkTarget() => destino desconocido: ${target}`);
				break;
		}

		return result;
	}

	/**
	 * Traduce una pieza de marcador al marcador del visor, campo a campo.
	 * @param piece Pieza de marcador.
	 * @param id Identificador con el que el visor avisa de este marcador.
	 * @returns El marcador del visor.
	 */
	public static ToViewerMarker(piece: BimModelVisualizationMarkerPiece, id: string): BimViewerMarker {
		const marker: BimViewerMarker = new BimViewerMarker(
			id,
			new BimViewerPoint(piece.Position.X, piece.Position.Y, piece.Position.Z),
			BimModelViewerMapper.ToViewerColor(piece.Appearance.Color),
			BimModelViewerMarkerMapper.ToViewerIcon(piece.Icon),
			piece.Size,
			piece.Title
		);

		marker.AnchorLocalId = piece.AnchorId;
		marker.Description = piece.Description;
		marker.DimWhenIdle = piece.DimWhenIdle;
		marker.HighlightAnchorWhenSelected = piece.HighlightOnSelect;
		marker.LabelPosition = BimModelViewerMarkerMapper.ToViewerLabelPosition(piece.TitlePosition);
		marker.Link = piece.Link;
		marker.LinkTarget = BimModelViewerMarkerMapper.ToViewerLinkTarget(piece.LinkTarget);
		marker.Opacity = piece.Appearance.Opacity;
		marker.TextColor = BimModelViewerMapper.ToViewerColor(piece.TextColor);
		marker.VisibleThroughModel = piece.Appearance.VisibleThroughModel;

		return marker;
	}

	//#endregion PUBLIC STATIC METHODS
}
